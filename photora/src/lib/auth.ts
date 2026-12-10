import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { pool } from "./db";

const COOKIE = "photora_session";
const SESSION_DAYS = 30;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export const DUMMY_HASH = bcrypt.hashSync("photora-dummy-password", 12);

export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  // Só o hash do token vai para o banco; o token em si fica apenas no cookie.
  await pool.query(
    "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
    [userId, sha256(token), expiresAt],
  );

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function getCurrentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;

  const { rows } = await pool.query<{ id: string; name: string; email: string; verified: boolean; theme: "system" | "light" | "dark" }>(
    `SELECT u.id, u.name, u.email, u.theme, (u.email_verified_at IS NOT NULL) AS verified
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] ?? null;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await pool.query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
  }
  jar.delete(COOKIE);
}

export async function revokeAllSessions(userId: string) {
  await pool.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
}
