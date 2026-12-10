import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail, UUID } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

// Adiciona uma foto ao álbum. Confere que álbum e foto pertencem ao usuário.
export async function POST(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const photoId = typeof body?.photoId === "string" ? body.photoId : "";
  if (!UUID.test(id) || !UUID.test(photoId)) return fail(404, "Não encontrado.");

  const check = await pool.query(
    `SELECT (SELECT 1 FROM albums WHERE id = $1 AND user_id = $3) AS album_ok,
            (SELECT 1 FROM photos WHERE id = $2 AND user_id = $3) AS photo_ok`,
    [id, photoId, user.id],
  );
  if (!check.rows[0].album_ok || !check.rows[0].photo_ok) return fail(404, "Não encontrado.");

  await pool.query(
    "INSERT INTO album_photos (album_id, photo_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [id, photoId],
  );
  return NextResponse.json({ ok: true });
}

// Remove uma foto do álbum (?photoId=...).
export async function DELETE(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { id } = await params;
  const photoId = new URL(req.url).searchParams.get("photoId") ?? "";
  if (!UUID.test(id) || !UUID.test(photoId)) return fail(404, "Não encontrado.");

  const { rowCount } = await pool.query(
    `DELETE FROM album_photos ap USING albums a
      WHERE ap.album_id = a.id AND a.id = $1 AND a.user_id = $3 AND ap.photo_id = $2`,
    [id, photoId, user.id],
  );
  if (!rowCount) return fail(404, "Não encontrado.");
  return NextResponse.json({ ok: true });
}
