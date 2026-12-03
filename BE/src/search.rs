use crate::{AppState, auth::User, error::Result};
use axum::{
    Json,
    extract::{Query, State},
};
use serde::Deserialize;
use serde_json::{Value, json};

#[derive(Deserialize)]
pub struct SearchQuery {
    pub q: String,
}

pub async fn search(
    State(s): State<AppState>,
    _user: Option<User>,
    Query(q): Query<SearchQuery>,
) -> Result<Json<Value>> {
    let term = q.q.trim().chars().take(100).collect::<String>();
    // An empty term intentionally returns everything so the search screen can
    // show the full catalogue and filter client-side as the user types.
    let pattern = format!("%{term}%");
    let mut courses: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT c.id,c.title,c.description,c.category,c.level,c.price_tokens,c.cover_key,c.cover_url,
                 u.name AS instructor_name,
                 (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count,
                 (SELECT round(avg(rating)::numeric,1) FROM course_reviews r WHERE r.course_id=c.id) AS rating_average,
                 (SELECT count(*) FROM course_reviews r WHERE r.course_id=c.id) AS rating_count,
                 (SELECT count(*) FROM enrollments e WHERE e.course_id=c.id) AS student_count
          FROM courses c JOIN users u ON u.id=c.instructor_id
          WHERE c.published AND (c.title ILIKE $1 OR c.description ILIKE $1 OR c.category ILIKE $1)
          ORDER BY c.created_at DESC LIMIT 100
        ) t",
    )
    .bind(&pattern)
    .fetch_all(&s.db)
    .await?;
    for course in &mut courses {
        if course["cover_url"].is_null() {
            if let Some(key) = course["cover_key"].as_str() {
                if !key.is_empty() {
                    if let Ok(url) = s.storage.presign_get(key, 3600).await {
                        course["cover_url"] = json!(url);
                    }
                }
            }
        }
    }
    let lessons: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT l.id,l.title,c.id AS course_id,c.title AS course_title
          FROM lessons l JOIN courses c ON c.id=l.course_id
          WHERE c.published AND (l.title ILIKE $1 OR l.content ILIKE $1)
          ORDER BY c.created_at DESC,l.position LIMIT 100
        ) t",
    )
    .bind(&pattern)
    .fetch_all(&s.db)
    .await?;
    let instructors: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT u.id,u.name,u.headline,u.bio,u.avatar_key,u.avatar_url,u.public_slug,
                 (SELECT count(*) FROM courses c WHERE c.instructor_id=u.id AND c.published) AS course_count
          FROM users u
          WHERE u.role='instructor' AND u.active AND (u.name ILIKE $1 OR u.headline ILIKE $1 OR u.bio ILIKE $1)
          ORDER BY course_count DESC LIMIT 100
        ) t",
    )
    .bind(&pattern)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!({
        "courses": courses,
        "lessons": lessons,
        "instructors": instructors
    })))
}
