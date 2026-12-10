import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail } from "@/lib/api";
import { mimeFromKey, sniffImage } from "@/lib/images";
import { rateLimit } from "@/lib/rateLimit";
import { readStored, removeStored, saveFile } from "@/lib/storage";

const AVATAR_MAX = 2 * 1024 * 1024;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { rows } = await pool.query("SELECT avatar_key FROM users WHERE id = $1", [user.id]);
  const key = rows[0]?.avatar_key;
  if (!key) return fail(404, "Sem foto de perfil.");
  const bytes = await readStored(key).catch(() => null);
  if (!bytes) return fail(404, "Arquivo não encontrado.");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": mimeFromKey(key),
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");

  const rl = rateLimit(`avatar:${user.id}`, 20, 60 * 60_000);
  if (!rl.ok) return fail(429, "Muitos envios em pouco tempo. Aguarde um pouco.");
  if (Number(req.headers.get("content-length") ?? 0) > AVATAR_MAX + 64 * 1024) return fail(413, "A foto de perfil pode ter até 2 MB.");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail(400, "Envio inválido.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "Nenhum arquivo enviado.");
  if (file.size > AVATAR_MAX) return fail(413, "A foto de perfil pode ter até 2 MB.");

  const buf = Buffer.from(await file.arrayBuffer());
  const sig = sniffImage(buf);
  if (!sig) return fail(415, "Use apenas JPEG, PNG ou WebP.");

  const key = `${user.id}/avatar-${randomUUID()}.${sig.ext}`;
  const { rows: old } = await pool.query("SELECT avatar_key FROM users WHERE id = $1", [user.id]);
  await saveFile(key, buf);
  await pool.query("UPDATE users SET avatar_key = $2, updated_at = now() WHERE id = $1", [user.id, key]);
  if (old[0]?.avatar_key) await removeStored(old[0].avatar_key).catch(() => {});
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { rows } = await pool.query("SELECT avatar_key FROM users WHERE id = $1", [user.id]);
  await pool.query("UPDATE users SET avatar_key = NULL, updated_at = now() WHERE id = $1", [user.id]);
  if (rows[0]?.avatar_key) await removeStored(rows[0].avatar_key).catch(() => {});
  return NextResponse.json({ ok: true });
}
