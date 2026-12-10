import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail, UUID } from "@/lib/api";
import { MAX_BYTES, sniffImage } from "@/lib/images";
import { removeStored, saveFile } from "@/lib/storage";
import { rateLimit } from "@/lib/rateLimit";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");

  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 100).replace(/[%_\\]/g, "\\$&");
  const album = sp.get("album");
  if (album && !UUID.test(album)) return fail(400, "Álbum inválido.");
  const favorites = sp.get("favorite") === "1";
  const days = Math.min(Math.max(Number(sp.get("days")) || 0, 0), 3650);
  const limit = Math.min(Number(sp.get("limit")) || 60, 200);
  const offset = Math.max(Number(sp.get("offset")) || 0, 0);

  const { rows } = await pool.query(
    `SELECT p.id, p.title, p.description, p.mime, p.size_bytes, p.favorite, p.created_at,
            ARRAY(SELECT ap.album_id FROM album_photos ap WHERE ap.photo_id = p.id) AS album_ids
       FROM photos p
      WHERE p.user_id = $1
        AND ($2::text = '' OR p.title ILIKE '%' || $2::text || '%' OR p.description ILIKE '%' || $2::text || '%')
        AND ($3::uuid IS NULL OR EXISTS (SELECT 1 FROM album_photos ap WHERE ap.photo_id = p.id AND ap.album_id = $3::uuid))
        AND ($4::boolean = false OR p.favorite)
        AND ($5::int = 0 OR p.created_at >= now() - make_interval(days => $5::int))
      ORDER BY p.created_at DESC
      LIMIT $6 OFFSET $7`,
    [user.id, q, album, favorites, days, limit, offset],
  );
  return NextResponse.json({ photos: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");

  const rl = rateLimit(`upload:${user.id}`, 200, 60 * 60_000);
  if (!rl.ok) return fail(429, "Muitos envios em pouco tempo. Aguarde um pouco.");

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) {
    return fail(413, "Arquivo maior que 15 MB.");
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail(400, "Envio inválido.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "Nenhum arquivo enviado.");
  if (file.size > MAX_BYTES) return fail(413, "Arquivo maior que 15 MB.");

  const buf = Buffer.from(await file.arrayBuffer());
  const sig = sniffImage(buf);
  if (!sig) return fail(415, "Use apenas JPEG, PNG ou WebP.");

  const title = (String(form.get("title") ?? "").trim() || file.name.replace(/\.[^.]+$/, "") || "Sem título").slice(0, 120);
  const storageKey = `${user.id}/${randomUUID()}.${sig.ext}`;
  const thumbKey = `${user.id}/${randomUUID()}_t.webp`;
  const thumb = await makeThumb(buf);

  await saveFile(storageKey, buf);
  if (thumb) await saveFile(thumbKey, thumb);

  try {
    const { rows } = await pool.query(
      `INSERT INTO photos (user_id, title, storage_key, thumb_key, mime, size_bytes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, title, description, mime, size_bytes, favorite, created_at`,
      [user.id, title, storageKey, thumb ? thumbKey : null, sig.mime, buf.length],
    );
    return NextResponse.json({ photo: rows[0] }, { status: 201 });
  } catch (err) {
    await removeStored(storageKey).catch(() => {});
    if (thumb) await removeStored(thumbKey).catch(() => {});
    throw err;
  }
}

// Se a miniatura falhar, o envio continua: a galeria usa o original.
async function makeThumb(buf: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(buf)
      .rotate()
      .resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    return null;
  }
}
