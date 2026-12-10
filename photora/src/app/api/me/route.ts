import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { destroySession, getCurrentUser, verifyPassword } from "@/lib/auth";
import { fail } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { removeStored } from "@/lib/storage";
import { ME_SQL, confirmSchema, profileSchema } from "@/lib/profile";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { rows } = await pool.query(ME_SQL, [user.id]);
  return NextResponse.json({ me: rows[0] });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");

  const parsed = profileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "Confira os dados informados.");
  const d = parsed.data;

  await pool.query(
    `UPDATE users
        SET name = COALESCE($2::text, name),
            bio = COALESCE($3::text, bio),
            theme = COALESCE($4::text, theme),
            updated_at = now()
      WHERE id = $1`,
    [user.id, d.name ?? null, d.bio ?? null, d.theme ?? null],
  );
  const { rows } = await pool.query(ME_SQL, [user.id]);
  return NextResponse.json({ me: rows[0] });
}

// Exclui a conta e todos os dados do Photora. Exige a senha atual.
export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");

  const rl = rateLimit(`pwd:${user.id}`, 5, 15 * 60_000);
  if (!rl.ok) return fail(429, "Muitas tentativas. Aguarde alguns minutos.");

  const parsed = confirmSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "Informe sua senha para confirmar.");

  const { rows: u } = await pool.query("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (!u[0] || !(await verifyPassword(parsed.data.password, u[0].password_hash))) return fail(403, "Senha incorreta.");

  // Coleta os arquivos antes: depois do DELETE, as linhas somem.
  const { rows: files } = await pool.query("SELECT storage_key, thumb_key FROM photos WHERE user_id = $1", [user.id]);
  const { rows: av } = await pool.query("SELECT avatar_key FROM users WHERE id = $1", [user.id]);

  // A exclusão em cascata remove fotos, álbuns, links, sessões e tokens.
  await pool.query("DELETE FROM users WHERE id = $1", [user.id]);

  for (const f of files) {
    await removeStored(f.storage_key).catch(() => {});
    if (f.thumb_key) await removeStored(f.thumb_key).catch(() => {});
  }
  if (av[0]?.avatar_key) await removeStored(av[0].avatar_key).catch(() => {});
  await destroySession();
  return NextResponse.json({ ok: true });
}
