-- Course discussions, announcements and platform-wide announcements.
CREATE TABLE course_discussions (
  id uuid PRIMARY KEY,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX course_discussions_course ON course_discussions(course_id, created_at DESC);

CREATE TABLE discussion_answers (
  id uuid PRIMARY KEY,
  discussion_id uuid NOT NULL REFERENCES course_discussions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body text NOT NULL,
  is_instructor boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX discussion_answers_discussion ON discussion_answers(discussion_id, created_at);

CREATE TABLE course_announcements (
  id uuid PRIMARY KEY,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES users(id),
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX course_announcements_course ON course_announcements(course_id, created_at DESC);

CREATE TABLE system_announcements (
  id uuid PRIMARY KEY,
  author_id uuid NOT NULL REFERENCES users(id),
  title text NOT NULL,
  body text NOT NULL,
  audience text NOT NULL DEFAULT 'all' CHECK(audience IN ('all','student','instructor')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE course_reviews ADD COLUMN instructor_reply text;
ALTER TABLE course_reviews ADD COLUMN replied_at timestamptz;
