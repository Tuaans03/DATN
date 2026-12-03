use crate::{
    AppState,
    auth::{self, User},
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Path, State},
};
use serde_json::{Value, json};
use uuid::Uuid;

pub async fn mine(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
            SELECT c.id,c.title,c.description,c.category,c.level,c.published,c.pass_score,c.price_tokens,
                   u.name AS instructor_name,
                   (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count,
                   (SELECT count(*) FROM enrollments e WHERE e.course_id=c.id) AS student_count,
                   (SELECT round(avg(rating)::numeric,1) FROM course_reviews cr WHERE cr.course_id=c.id) AS rating_average,
                   (SELECT count(*) FROM course_reviews cr WHERE cr.course_id=c.id) AS rating_count,
                   w.created_at AS saved_at
            FROM course_wishlist w
            JOIN courses c ON c.id=w.course_id
            JOIN users u ON u.id=c.instructor_id
            WHERE w.user_id=$1 AND c.published
            ORDER BY w.created_at DESC
        ) t",
    )
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn add(State(s): State<AppState>, u: User, Path(id): Path<Uuid>) -> Result<Json<Value>> {
    auth::student(&u)?;
    let published: bool = sqlx::query_scalar("SELECT published FROM courses WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    if !published {
        return Err(ApiError::bad("Khóa học chưa được xuất bản."));
    }
    sqlx::query(
        "INSERT INTO course_wishlist(user_id,course_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
    )
    .bind(u.id)
    .bind(id)
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn remove(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    sqlx::query("DELETE FROM course_wishlist WHERE user_id=$1 AND course_id=$2")
        .bind(u.id)
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}
