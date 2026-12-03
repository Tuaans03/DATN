-- Learning expansion: chapters, lesson resources, personal notes and bookmarks.
CREATE TABLE course_sections (
  id uuid PRIMARY KEY,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  position integer NOT NULL CHECK(position > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(course_id, position)
);
CREATE INDEX course_sections_course ON course_sections(course_id, position);

ALTER TABLE lessons ADD COLUMN section_id uuid REFERENCES course_sections(id) ON DELETE SET NULL;
CREATE INDEX lessons_section ON lessons(section_id);

-- Every existing course gets one default chapter so old data stays usable.
INSERT INTO course_sections(id, course_id, title, position)
SELECT gen_random_uuid(), c.id, 'Nội dung khóa học', 1 FROM courses c;
UPDATE lessons l
SET section_id = s.id
FROM course_sections s
WHERE s.course_id = l.course_id AND s.position = 1;

CREATE TABLE lesson_resources (
  id uuid PRIMARY KEY,
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  title text NOT NULL,
  url text,
  object_key text,
  kind text NOT NULL DEFAULT 'link' CHECK(kind IN ('link','pdf','slide','repo','video','other')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(url IS NOT NULL OR object_key IS NOT NULL)
);
CREATE INDEX lesson_resources_lesson ON lesson_resources(lesson_id, created_at);

CREATE TABLE lesson_notes (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, lesson_id)
);

CREATE TABLE lesson_bookmarks (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id, lesson_id)
);
CREATE INDEX lesson_bookmarks_user ON lesson_bookmarks(user_id, created_at DESC);
