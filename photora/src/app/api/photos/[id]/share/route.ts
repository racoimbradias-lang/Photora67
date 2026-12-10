import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail, UUID } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

// Lista os links ativos da foto.
export async function GET(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { id } = await params;
  if (!UUID.test(id)) return fail(404, "Foto não encontrada.");

  const { rows } = await pool.query(
    `SELECT s.id, s.created_at, s.expires_at
       FROM share_links s
      WHERE s.photo_id = $1 AND s.user_id = $2 AND s.revoked_at IS NULL
        AND (s.expires_at IS NULL OR s.expires_at > now())
      ORDER BY s.created_at DESC`,
    [id, user.id],
  );
  return NextResponse.json({ links: rows });
}

// Cria um link. O token aparece só nesta resposta; no banco fica apenas o hash.
export async function POST(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { id } = await params;
  if (!UUID.test(id)) return fail(404, "Foto não encontrada.");

  const body = await req.json().catch(() => ({}));
  const days = Number.isInteger(body?.days) && body.days > 0 && body.days <= 365 ? body.days : null;

  const owned = await pool.query("SELECT 1 FROM photos WHERE id = $1 AND user_id = $2", [id, user.id]);
  if (!owned.rows[0]) return fail(404, "Foto não encontrada.");

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { rows } = await pool.query(
    `INSERT INTO share_links (photo_id, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, CASE WHEN $4::int IS NULL THEN NULL ELSE now() + make_interval(days => $4::int) END)
     RETURNING id, created_at, expires_at`,
    [id, user.id, tokenHash, days],
  );
  const base = process.env.APP_URL ?? new URL(req.url).origin;
  return NextResponse.json({ link: { ...rows[0], url: `${base}/s/${token}` } }, { status: 201 });
}
