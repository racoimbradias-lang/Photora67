import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail, UUID } from "@/lib/api";

// Revoga um link: ele deixa de funcionar imediatamente.
export async function DELETE(_req: Request, { params }: { params: Promise<{ linkId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { linkId } = await params;
  if (!UUID.test(linkId)) return fail(404, "Link não encontrado.");

  const { rows } = await pool.query(
    "UPDATE share_links SET revoked_at = now() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL RETURNING id",
    [linkId, user.id],
  );
  if (!rows[0]) return fail(404, "Link não encontrado.");
  return NextResponse.json({ ok: true });
}
