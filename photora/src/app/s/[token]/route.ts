import { createHash } from "crypto";
import { pool } from "@/lib/db";
import { readStored } from "@/lib/storage";

// Acesso público por link: não exige login e não expõe dados do dono.
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const notFound = (msg: string) => new Response(msg, { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return notFound("Link não encontrado.");

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { rows } = await pool.query(
    `SELECT p.storage_key, p.mime
       FROM share_links s JOIN photos p ON p.id = s.photo_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL
        AND (s.expires_at IS NULL OR s.expires_at > now())`,
    [tokenHash],
  );
  if (!rows[0]) return notFound("Este link não está mais disponível.");
  const bytes = await readStored(rows[0].storage_key).catch(() => null);
  if (!bytes) return notFound("Arquivo não encontrado.");

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": rows[0].mime,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
