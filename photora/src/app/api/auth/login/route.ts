import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { createSession, DUMMY_HASH, verifyPassword } from "@/lib/auth";
import { isJsonRequest, loginSchema } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rateLimit";

const INVALID = "E-mail ou senha incorretos.";

export async function POST(req: Request) {
  if (!isJsonRequest(req)) {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 415 });
  }

  const parsed = loginSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID }, { status: 401 });
  }

  const { email, password } = parsed.data;
  const rl = rateLimit(`login:${clientIp(req.headers)}:${email}`, 10, 15 * 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde alguns minutos e tente de novo." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
    );
  }
  const { rows } = await pool.query<{
    id: string;
    name: string;
    email: string;
    password_hash: string;
  }>("SELECT id, name, email, password_hash FROM users WHERE email = $1", [email]);

  const user = rows[0];
  // Sempre compara a senha, para não revelar pelo tempo de resposta se o e-mail existe.
  const valid = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !valid) {
    return NextResponse.json({ error: INVALID }, { status: 401 });
  }

  await createSession(user.id);
  return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } });
}
