import { z } from "zod";

// Dados do próprio usuário para a tela de ajustes. Nunca inclui o hash da senha.
export const ME_SQL = `
  SELECT u.id, u.name, u.email, u.bio, u.theme, u.created_at,
         (u.email_verified_at IS NOT NULL) AS verified,
         (u.avatar_key IS NOT NULL) AS has_avatar,
         (SELECT COUNT(*)::int FROM photos p WHERE p.user_id = u.id) AS photo_count,
         (SELECT COUNT(*)::int FROM albums a WHERE a.user_id = u.id) AS album_count
    FROM users u
   WHERE u.id = $1`;

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(300).optional(),
  theme: z.enum(["system", "light", "dark"]).optional(),
});

export const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export const confirmSchema = z.object({ password: z.string().min(1).max(128) });
