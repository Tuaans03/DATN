-- Optional external media URLs for demo data or CDN-hosted covers.
-- S3 cover_key/avatar_key still take precedence when present.
ALTER TABLE courses ADD COLUMN cover_url text;
ALTER TABLE users ADD COLUMN avatar_url text;
