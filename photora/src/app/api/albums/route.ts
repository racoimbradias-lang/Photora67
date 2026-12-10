import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail } from "@/lib/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { rows } = await pool.query(
    `SELECT a.id, a.name, a.created_at, COUNT(ap.photo_id)::int AS photo_count
       FROM albums a LEFT JOIN album_photos ap ON ap.album_id = a.id
      WHERE a.user_id = $1
      GROUP BY a.id
      ORDER BY a.created_at DESC`,
    [user.id],
  );
  return NextResponse.json({ albums: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 60) return fail(400, "Dê um nome ao álbum (até 60 caracteres).");

  const { rows } = await pool.query(
    "INSERT INTO albums (user_id, name) VALUES ($1, $2) RETURNING id, name, created_at",
    [user.id, name],
  );
  return NextResponse.json({ album: { ...rows[0], photo_count: 0 } }, { status: 201 });
}
