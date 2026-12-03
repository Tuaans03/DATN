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
    if term.len() < 2 {
        return Ok(Json(json!({"courses":[],"lessons":[],"instructors":[]})));
    }
    let pattern = format!("%{term}%");
    let courses: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT c.id,c.title,c.description,c.category,c.level,c.price_tokens,
                 u.name AS instructor_name,
                 (SELECT round(avg(rating)::numeric,1) FROM course_reviews r WHERE r.course_id=c.id) AS rating_average,
                 (SELECT count(*) FROM enrollments e WHERE e.course_id=c.id) AS student_count
          FROM courses c JOIN users u ON u.id=c.instructor_id
          WHERE c.published AND (c.title ILIKE $1 OR c.description ILIKE $1 OR c.category ILIKE $1)
          ORDER BY c.created_at DESC LIMIT 10
        ) t",
    )
    .bind(&pattern)
    .fetch_all(&s.db)
    .await?;
    let lessons: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT l.id,l.title,c.id AS course_id,c.title AS course_title
          FROM lessons l JOIN courses c ON c.id=l.course_id
          WHERE c.published AND (l.title ILIKE $1 OR l.content ILIKE $1)
          ORDER BY l.position LIMIT 10
        ) t",
    )
    .bind(&pattern)
    .fetch_all(&s.db)
    .await?;
    let instructors: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT u.id,u.name,u.headline,u.bio,u.avatar_key,u.public_slug,
                 (SELECT count(*) FROM courses c WHERE c.instructor_id=u.id AND c.published) AS course_count
          FROM users u
          WHERE u.role='instructor' AND u.active AND (u.name ILIKE $1 OR u.headline ILIKE $1 OR u.bio ILIKE $1)
          ORDER BY course_count DESC LIMIT 10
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
