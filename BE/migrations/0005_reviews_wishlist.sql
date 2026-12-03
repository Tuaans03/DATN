CREATE TABLE course_reviews (
 id uuid PRIMARY KEY,
 course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 rating integer NOT NULL CHECK(rating BETWEEN 1 AND 5),
 comment text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(course_id, user_id)
);
CREATE INDEX course_reviews_course ON course_reviews(course_id, created_at DESC);

CREATE TABLE course_wishlist (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id, course_id)
);
CREATE INDEX course_wishlist_user ON course_wishlist(user_id, created_at DESC);
