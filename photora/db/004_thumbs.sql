-- Miniatura (WebP, até 480 px) gerada no envio. Fotos antigas ficam com NULL e usam o original.
ALTER TABLE photos ADD COLUMN IF NOT EXISTS thumb_key text;
