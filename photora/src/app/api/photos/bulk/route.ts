import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail, UUID } from "@/lib/api";
import { removeStored } from "@/lib/storage";

const ids = z.array(z.string()).min(1).max(200);

const bulkSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("favorite"), ids, favorite: z.boolean() }),
  z.object({ action: z.literal("album"), ids, albumId: z.string(), add: z.boolean() }),
  z.object({ action: z.literal("delete"), ids }),
]);

// Ações em lote sobre fotos selecionadas. Todas as consultas filtram pelo dono.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");

  const parsed = bulkSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "Seleção inválida.");
  const d = parsed.data;
  if (!d.ids.every(id => UUID.test(id))) return fail(400, "Seleção inválida.");

  if (d.action === "favorite") {
    const { rowCount } = await pool.query(
      "UPDATE photos SET favorite = $3, updated_at = now() WHERE user_id = $1 AND id = ANY($2::uuid[])",
      [user.id, d.ids, d.favorite],
    );
    return NextResponse.json({ ok: true, count: rowCount });
  }

  if (d.action === "album") {
    if (!UUID.test(d.albumId)) return fail(400, "Álbum inválido.");
    if (d.add) {
      await pool.query(
        `INSERT INTO album_photos (album_id, photo_id)
         SELECT a.id, p.id FROM albums a JOIN photos p ON p.user_id = a.user_id
          WHERE a.id = $1 AND a.user_id = $2 AND p.id = ANY($3::uuid[])
         ON CONFLICT DO NOTHING`,
        [d.albumId, user.id, d.ids],
      );
    } else {
      await pool.query(
        `DELETE FROM album_photos ap USING albums a
          WHERE ap.album_id = a.id AND a.id = $1 AND a.user_id = $2 AND ap.photo_id = ANY($3::uuid[])`,
        [d.albumId, user.id, d.ids],
      );
    }
    return NextResponse.json({ ok: true });
  }

  // Exclusão: as linhas somem do banco, depois os arquivos são removidos do disco.
  const { rows } = await pool.query(
    "DELETE FROM photos WHERE user_id = $1 AND id = ANY($2::uuid[]) RETURNING storage_key, thumb_key",
    [user.id, d.ids],
  );
  for (const f of rows) {
    await removeStored(f.storage_key).catch(() => {});
    if (f.thumb_key) await removeStored(f.thumb_key).catch(() => {});
  }
  return NextResponse.json({ ok: true, count: rows.length });
}
