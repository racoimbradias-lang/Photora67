import { createHash, randomBytes } from "crypto";
import { pool } from "./db";

export type Purpose = "verify" | "reset";
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

// Cria um token novo e invalida os anteriores do mesmo tipo.
export async function createToken(userId: string, purpose: Purpose, minutes: number) {
  const token = randomBytes(32).toString("base64url");
  await pool.query("DELETE FROM auth_tokens WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL", [userId, purpose]);
  await pool.query(
    `INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(mins => $4::int))`,
    [userId, purpose, sha256(token), minutes],
  );
  return token;
}

// Usa o token uma única vez. Devolve o id do usuário, ou null se for inválido, expirado ou já usado.
export async function consumeToken(purpose: Purpose, token: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const { rows } = await pool.query(
    `UPDATE auth_tokens SET used_at = now()
      WHERE token_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > now()
      RETURNING user_id`,
    [sha256(token), purpose],
  );
  return rows[0]?.user_id ?? null;
}
