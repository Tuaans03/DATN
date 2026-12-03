CREATE TABLE users (
 id uuid PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL,
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'student' CHECK(role IN ('student','instructor','admin')),
 active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE courses (
 id uuid PRIMARY KEY, instructor_id uuid NOT NULL REFERENCES users(id), title text NOT NULL,
 description text NOT NULL, category text NOT NULL DEFAULT 'Công nghệ', level text NOT NULL DEFAULT 'Cơ bản',
 published boolean NOT NULL DEFAULT false, pass_score integer NOT NULL DEFAULT 70 CHECK(pass_score BETWEEN 1 AND 100),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE lessons (
 id uuid PRIMARY KEY, course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 title text NOT NULL, content text NOT NULL, video_url text,
 position integer NOT NULL CHECK(position>0), UNIQUE(course_id,position)
);
CREATE TABLE questions (
 id uuid PRIMARY KEY, course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 prompt text NOT NULL, options jsonb NOT NULL CHECK(jsonb_typeof(options)='array' AND jsonb_array_length(options) BETWEEN 2 AND 6),
 correct_index integer NOT NULL CHECK(correct_index>=0 AND correct_index<jsonb_array_length(options))
);
CREATE TABLE enrollments (
 user_id uuid NOT NULL REFERENCES users(id), course_id uuid NOT NULL REFERENCES courses(id),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,course_id)
);
CREATE TABLE lesson_progress (
 user_id uuid NOT NULL REFERENCES users(id), lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
 completed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,lesson_id)
);
CREATE TABLE quiz_attempts (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), course_id uuid NOT NULL REFERENCES courses(id),
 score integer NOT NULL CHECK(score BETWEEN 0 AND 100), passed boolean NOT NULL,
 snapshot jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attempts_user_course ON quiz_attempts(user_id,course_id);
CREATE TABLE certificates (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), course_id uuid NOT NULL REFERENCES courses(id),
 course_title text NOT NULL, score integer NOT NULL, issued_at timestamptz NOT NULL,
 payload text NOT NULL, digest text NOT NULL, chain_key text NOT NULL UNIQUE,
 status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','submitted','confirmed','revocation_pending','revoked','failed')),
 tx_hash text, revoke_tx_hash text, block_number bigint,
 chain_id bigint NOT NULL, contract_address text NOT NULL, revoke_reason text,
 UNIQUE(user_id,course_id)
);
CREATE TABLE blockchain_jobs (
 id uuid PRIMARY KEY, certificate_id uuid NOT NULL REFERENCES certificates(id),
 kind text NOT NULL CHECK(kind IN ('issue','revoke')),
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','submitted','done','failed')),
 raw_tx text, tx_hash text, attempts integer NOT NULL DEFAULT 0,
 last_error text, available_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(certificate_id,kind)
);
CREATE TABLE audit_logs (
 id bigserial PRIMARY KEY, actor_id uuid REFERENCES users(id), action text NOT NULL,
 entity_id uuid, details jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
