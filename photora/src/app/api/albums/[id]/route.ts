import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail, UUID } from "@/lib/api";

// Exclui só o álbum. As fotos continuam no acervo.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { id } = await params;
  if (!UUID.test(id)) return fail(404, "Álbum não encontrado.");

  const { rows } = await pool.query("DELETE FROM albums WHERE id = $1 AND user_id = $2 RETURNING id", [id, user.id]);
  if (!rows[0]) return fail(404, "Álbum não encontrado.");
  return NextResponse.json({ ok: true });
}
