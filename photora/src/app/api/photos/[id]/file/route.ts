import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fail, UUID } from "@/lib/api";
import { extFromMime } from "@/lib/images";
import { readStored } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Não autenticado.");
  const { id } = await params;
  if (!UUID.test(id)) return fail(404, "Foto não encontrada.");

  const { rows } = await pool.query(
    "SELECT storage_key, thumb_key, mime, title FROM photos WHERE id = $1 AND user_id = $2",
    [id, user.id],
  );
  if (!rows[0]) return fail(404, "Foto não encontrada.");

  const sp = new URL(req.url).searchParams;
  const thumb = sp.get("size") === "thumb" && rows[0].thumb_key;
  const key = thumb ? rows[0].thumb_key : rows[0].storage_key;
  const mime = thumb ? "image/webp" : rows[0].mime;
  const bytes = await readStored(key).catch(() => null);
  if (!bytes) return fail(404, "Arquivo não encontrado.");

  const download = !thumb && sp.get("download") === "1";
  const name = rows[0].title.replace(/[^\w .-]/g, "_").slice(0, 80) + "." + extFromMime(mime);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name}"`,
      // Miniaturas podem ficar no cache do navegador do próprio dono; originais não.
      "Cache-Control": thumb ? "private, max-age=3600" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
