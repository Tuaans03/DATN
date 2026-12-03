-- TOTP two-factor columns were split into their own migration to keep 0010 focused.
ALTER TABLE users ADD COLUMN totp_secret_enc text;
ALTER TABLE users ADD COLUMN totp_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN totp_recovery_hashes jsonb NOT NULL DEFAULT '[]';
