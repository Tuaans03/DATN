CREATE TABLE user_wallets (
 user_id uuid PRIMARY KEY REFERENCES users(id),
 address text NOT NULL UNIQUE CHECK(address ~ '^0x[0-9a-f]{40}$'),
 verified_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE wallet_challenges (
 id uuid PRIMARY KEY, user_id uuid NOT NULL UNIQUE REFERENCES users(id),
 address text NOT NULL, message text NOT NULL,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE certificates ADD COLUMN recipient_address text
 CHECK(recipient_address IS NULL OR recipient_address ~ '^0x[0-9a-f]{40}$');
