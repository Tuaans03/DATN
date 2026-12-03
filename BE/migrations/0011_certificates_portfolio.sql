-- Certificate templates, revocation approvals and batch issuance.
CREATE TABLE certificate_templates (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  primary_color text NOT NULL DEFAULT '#6C4CF1',
  secondary_color text NOT NULL DEFAULT '#00529C',
  logo_key text,
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX certificate_templates_one_active ON certificate_templates(active) WHERE active;

CREATE TABLE certificate_revocation_requests (
  id uuid PRIMARY KEY,
  certificate_id uuid NOT NULL REFERENCES certificates(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  reviewed_by uuid REFERENCES users(id),
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX certificate_revocation_requests_status ON certificate_revocation_requests(status, created_at DESC);

CREATE TABLE certificate_batches (
  id uuid PRIMARY KEY,
  created_by uuid NOT NULL REFERENCES users(id),
  filename text NOT NULL,
  total integer NOT NULL DEFAULT 0,
  success integer NOT NULL DEFAULT 0,
  failed integer NOT NULL DEFAULT 0,
  result jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now()
);
