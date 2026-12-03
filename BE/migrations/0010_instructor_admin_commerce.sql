-- Instructor profiles, course approval, categories and coupons.
ALTER TABLE users ADD COLUMN bio text;
ALTER TABLE users ADD COLUMN headline text;
ALTER TABLE users ADD COLUMN avatar_key text;
ALTER TABLE users ADD COLUMN public_slug text UNIQUE;
ALTER TABLE users ADD COLUMN portfolio_public boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN email_verified boolean NOT NULL DEFAULT true;

ALTER TABLE courses ADD COLUMN approval_status text NOT NULL DEFAULT 'draft'
  CHECK(approval_status IN ('draft','pending','approved','rejected'));
ALTER TABLE courses ADD COLUMN review_note text;
ALTER TABLE courses ADD COLUMN reviewed_by uuid REFERENCES users(id);
ALTER TABLE courses ADD COLUMN reviewed_at timestamptz;
ALTER TABLE courses ADD COLUMN cover_key text;
UPDATE courses SET approval_status = CASE WHEN published THEN 'approved' ELSE 'draft' END;

CREATE TABLE categories (
  name text PRIMARY KEY,
  description text NOT NULL DEFAULT '',
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO categories(name)
SELECT DISTINCT category FROM courses WHERE trim(category) <> ''
ON CONFLICT DO NOTHING;

CREATE TABLE coupons (
  id uuid PRIMARY KEY,
  code text NOT NULL UNIQUE,
  course_id uuid REFERENCES courses(id) ON DELETE CASCADE,
  discount_type text NOT NULL CHECK(discount_type IN ('percent','fixed')),
  discount_value integer NOT NULL CHECK(discount_value > 0),
  max_uses integer NOT NULL DEFAULT 0 CHECK(max_uses >= 0),
  used_count integer NOT NULL DEFAULT 0 CHECK(used_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX coupons_course ON coupons(course_id);

CREATE TABLE coupon_redemptions (
  id uuid PRIMARY KEY,
  coupon_id uuid NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  payment_tx_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(coupon_id, user_id)
);

ALTER TABLE course_payments ADD COLUMN original_price_tokens bigint;
ALTER TABLE course_payments ADD COLUMN discount_tokens bigint NOT NULL DEFAULT 0;
ALTER TABLE course_payments ADD COLUMN coupon_id uuid REFERENCES coupons(id);
