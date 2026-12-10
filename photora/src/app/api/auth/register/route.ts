import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { sendVerification } from "@/lib/accountMail";
import { isJsonRequest, registerSchema } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export async function POST(req: Request) {
  if (!isJsonRequest(req)) {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 415 });
  }

  const rl = rateLimit(`register:${clientIp(req.headers)}`, 10, 60 * 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Muitos cadastros deste endereço. Tente mais tarde." }, { status: 429 });

  const parsed = registerSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Confira o nome, o e-mail e a senha (mínimo de 8 caracteres)." },
      { status: 400 },
    );
  }

  const { name, email, password } = parsed.data;
  const passwordHash = await hashPassword(password);

  try {
    const { rows } = await pool.query<{ id: string; name: string; email: string }>(
      "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email",
      [name, email, passwordHash],
    );
    const user = rows[0];
    await createSession(user.id);
    sendVerification(user.id, user.email, user.name).catch(err => console.error("e-mail de verificação:", err));
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      return NextResponse.json(
        { error: "Não foi possível criar a conta com esses dados." },
        { status: 409 },
      );
    }
    throw err;
  }
}
