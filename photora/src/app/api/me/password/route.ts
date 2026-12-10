import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { createSession, getCurrentUser, hashPassword, revokeAllSessions, verifyPassword } from "@/lib/auth";
import { fail } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { passwordSchema } from "@/lib/profile";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");

  const rl = rateLimit(`pwd:${user.id}`, 5, 15 * 60_000);
  if (!rl.ok) return fail(429, "Muitas tentativas. Aguarde alguns minutos.");

  const parsed = passwordSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "A nova senha precisa ter entre 8 e 128 caracteres.");

  const { rows } = await pool.query("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (!rows[0] || !(await verifyPassword(parsed.data.currentPassword, rows[0].password_hash))) {
    return fail(403, "Senha atual incorreta.");
  }

  await pool.query(
    "UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1",
    [user.id, await hashPassword(parsed.data.newPassword)],
  );
  // Encerra as outras sessões e abre uma nova para quem trocou a senha.
  await revokeAllSessions(user.id);
  await createSession(user.id);
  return NextResponse.json({ ok: true });
}
