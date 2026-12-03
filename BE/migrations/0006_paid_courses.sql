ALTER TABLE courses ADD COLUMN price_tokens bigint NOT NULL DEFAULT 0
 CHECK(price_tokens BETWEEN 0 AND 1000000);

CREATE TABLE course_payments (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id),
 course_id uuid NOT NULL REFERENCES courses(id),
 tx_hash text NOT NULL UNIQUE,
 amount_tokens bigint NOT NULL,
 token_address text NOT NULL,
 payer_address text NOT NULL,
 block_number bigint,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id, course_id)
);
CREATE INDEX course_payments_course ON course_payments(course_id);
