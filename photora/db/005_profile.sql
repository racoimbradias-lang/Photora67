-- Perfil e preferências. O nome de exibição é a própria coluna users.name.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 300),
  ADD COLUMN IF NOT EXISTS avatar_key text,
  ADD COLUMN IF NOT EXISTS theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark'));
