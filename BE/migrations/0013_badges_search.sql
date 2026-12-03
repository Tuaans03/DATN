-- Achievements and search indexes.
CREATE TABLE user_badges (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_slug text NOT NULL,
  awarded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id, badge_slug)
);
CREATE INDEX user_badges_user ON user_badges(user_id, awarded_at DESC);

CREATE INDEX courses_title_lower ON courses (lower(title));
CREATE INDEX lessons_title_lower ON lessons (lower(title));
CREATE INDEX users_name_lower ON users (lower(name));
