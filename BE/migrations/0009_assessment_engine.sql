-- Assessment engine: question types, randomised/timed quizzes and assignments.
ALTER TABLE questions ADD COLUMN type text NOT NULL DEFAULT 'single'
  CHECK(type IN ('single','multiple','true_false'));
ALTER TABLE questions ADD COLUMN difficulty text NOT NULL DEFAULT 'medium'
  CHECK(difficulty IN ('easy','medium','hard'));
ALTER TABLE questions ADD COLUMN topic text NOT NULL DEFAULT 'Chung';
ALTER TABLE questions ADD COLUMN explanation text;
ALTER TABLE questions ADD COLUMN correct_indices jsonb;
UPDATE questions SET correct_indices = jsonb_build_array(correct_index) WHERE correct_indices IS NULL;
ALTER TABLE questions ALTER COLUMN correct_indices SET NOT NULL;
ALTER TABLE questions ADD CONSTRAINT questions_correct_indices_array
  CHECK(jsonb_typeof(correct_indices) = 'array' AND jsonb_array_length(correct_indices) >= 1);
ALTER TABLE questions ALTER COLUMN correct_index DROP NOT NULL;

ALTER TABLE courses ADD COLUMN quiz_question_count integer NOT NULL DEFAULT 0
  CHECK(quiz_question_count BETWEEN 0 AND 100);
ALTER TABLE courses ADD COLUMN quiz_time_limit_minutes integer NOT NULL DEFAULT 0
  CHECK(quiz_time_limit_minutes BETWEEN 0 AND 600);
ALTER TABLE courses ADD COLUMN randomize_questions boolean NOT NULL DEFAULT false;
ALTER TABLE courses ADD COLUMN randomize_options boolean NOT NULL DEFAULT false;
ALTER TABLE courses ADD COLUMN require_assignments boolean NOT NULL DEFAULT false;

CREATE TABLE quiz_attempt_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  question_ids jsonb NOT NULL,
  option_orders jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','submitted','expired')),
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  submitted_at timestamptz,
  attempt_id uuid REFERENCES quiz_attempts(id)
);
CREATE UNIQUE INDEX quiz_attempt_sessions_one_active
  ON quiz_attempt_sessions(user_id, course_id) WHERE status = 'active';
CREATE INDEX quiz_attempt_sessions_user ON quiz_attempt_sessions(user_id, course_id, started_at DESC);

ALTER TABLE quiz_attempts ADD COLUMN session_id uuid;
ALTER TABLE quiz_attempts ADD COLUMN started_at timestamptz;
ALTER TABLE quiz_attempts ADD COLUMN submitted_at timestamptz;
ALTER TABLE quiz_attempts ADD COLUMN time_spent_seconds integer;

CREATE TABLE assignments (
  id uuid PRIMARY KEY,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  due_at timestamptz,
  max_score integer NOT NULL DEFAULT 100 CHECK(max_score BETWEEN 1 AND 1000),
  allow_file boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assignments_course ON assignments(course_id, created_at);

CREATE TABLE assignment_submissions (
  id uuid PRIMARY KEY,
  assignment_id uuid NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content text,
  file_key text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  score integer,
  feedback text,
  graded_by uuid REFERENCES users(id),
  graded_at timestamptz,
  status text NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','graded')),
  UNIQUE(assignment_id, user_id)
);
CREATE INDEX assignment_submissions_assignment ON assignment_submissions(assignment_id, submitted_at DESC);
