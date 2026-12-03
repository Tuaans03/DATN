use crate::{
    AppState,
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Path, State},
};
use serde_json::{Value, json};
use uuid::Uuid;

pub async fn instructor(State(s): State<AppState>, Path(id): Path<Uuid>) -> Result<Json<Value>> {
    let user: Option<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT id,name,headline,bio,avatar_key,avatar_url,public_slug,created_at
          FROM users WHERE id=$1 AND role='instructor' AND active
        ) t",
    )
    .bind(id)
    .fetch_optional(&s.db)
    .await?;
    let mut user = user.ok_or_else(ApiError::not_found)?;
    if user["avatar_url"].is_null() {
        if let Some(key) = user.get("avatar_key").and_then(|v| v.as_str()) {
            if !key.is_empty() {
                if let Ok(url) = s.storage.presign_get(key, 3600).await {
                    user["avatar_url"] = json!(url);
                }
            }
        }
    }
    let courses: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT c.id,c.title,c.description,c.category,c.level,c.price_tokens,c.cover_key,c.cover_url,
                 (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count,
                 (SELECT count(*) FROM enrollments e WHERE e.course_id=c.id) AS student_count,
                 (SELECT round(avg(rating)::numeric,1) FROM course_reviews r WHERE r.course_id=c.id) AS rating_average,
                 (SELECT count(*) FROM course_reviews r WHERE r.course_id=c.id) AS rating_count
          FROM courses c WHERE c.instructor_id=$1 AND c.published ORDER BY c.created_at DESC
        ) t",
    )
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    let stats: Value = sqlx::query_scalar(
        "SELECT json_build_object(
          'courses',(SELECT count(*) FROM courses WHERE instructor_id=$1 AND published),
          'students',(SELECT count(DISTINCT e.user_id) FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE c.instructor_id=$1),
          'certificates',(SELECT count(*) FROM certificates ce JOIN courses c ON c.id=ce.course_id WHERE c.instructor_id=$1 AND ce.status IN ('confirmed','revoked'))
        )",
    )
    .bind(id)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(
        json!({"instructor":user,"courses":courses,"stats":stats}),
    ))
}

pub async fn portfolio(State(s): State<AppState>, Path(slug): Path<String>) -> Result<Json<Value>> {
    let user: Option<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT id,name,headline,bio,avatar_key,avatar_url,public_slug,created_at
          FROM users WHERE public_slug=$1 AND portfolio_public AND active
        ) t",
    )
    .bind(&slug)
    .fetch_optional(&s.db)
    .await?;
    let user = user.ok_or_else(ApiError::not_found)?;
    let user_id: Uuid = user["id"]
        .as_str()
        .and_then(|v| v.parse().ok())
        .ok_or_else(ApiError::not_found)?;
    let mut user = user;
    if user["avatar_url"].is_null() {
        if let Some(key) = user.get("avatar_key").and_then(|v| v.as_str()) {
            if !key.is_empty() {
                if let Ok(url) = s.storage.presign_get(key, 3600).await {
                    user["avatar_url"] = json!(url);
                }
            }
        }
    }
    let certificates: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT ce.id,ce.course_title,ce.issued_at,ce.status,ce.chain_key AS token_id_hex,
                 ce.recipient_address,c.level,c.category
          FROM certificates ce JOIN courses c ON c.id=ce.course_id
          WHERE ce.user_id=$1 AND ce.status IN ('confirmed','revoked')
          ORDER BY ce.issued_at DESC
        ) t",
    )
    .bind(user_id)
    .fetch_all(&s.db)
    .await?;
    let badges: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT badge_slug,awarded_at FROM user_badges WHERE user_id=$1 ORDER BY awarded_at DESC
        ) t",
    )
    .bind(user_id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!({
        "user":user,
        "certificates":certificates,
        "badges":badges
    })))
}
