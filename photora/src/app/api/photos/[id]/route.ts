import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail, UUID } from "@/lib/api";
import { removeStored } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  favorite: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { id } = await params;
  if (!UUID.test(id)) return fail(404, "Foto não encontrada.");

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "Dados inválidos.");
  const d = parsed.data;

  const { rows } = await pool.query(
    `UPDATE photos
        SET title = COALESCE($3::text, title),
            description = COALESCE($4::text, description),
            favorite = COALESCE($5::boolean, favorite),
            updated_at = now()
      WHERE id = $1 AND user_id = $2
      RETURNING id, title, description, favorite`,
    [id, user.id, d.title ?? null, d.description ?? null, d.favorite ?? null],
  );
  if (!rows[0]) return fail(404, "Foto não encontrada.");
  return NextResponse.json({ photo: rows[0] });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { id } = await params;
  if (!UUID.test(id)) return fail(404, "Foto não encontrada.");

  const { rows } = await pool.query(
    "DELETE FROM photos WHERE id = $1 AND user_id = $2 RETURNING storage_key, thumb_key",
    [id, user.id],
  );
  if (!rows[0]) return fail(404, "Foto não encontrada.");
  await removeStored(rows[0].storage_key).catch(() => {});
  if (rows[0].thumb_key) await removeStored(rows[0].thumb_key).catch(() => {});
  return NextResponse.json({ ok: true });
}
