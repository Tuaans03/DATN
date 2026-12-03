use crate::{
    AppState,
    auth::{self, PageQuery, User},
    error::{ApiError, Result},
    learning,
};
use axum::{
    Json,
    extract::{Path, Query, State},
};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

#[derive(Deserialize)]
pub struct ReviewInput {
    pub rating: i32,
    pub comment: String,
}

pub async fn list(
    State(s): State<AppState>,
    Path(id): Path<Uuid>,
    Query(q): Query<PageQuery>,
) -> Result<Json<Value>> {
    let (page, limit, offset) = q.bounds();
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
            SELECT r.id,r.rating,r.comment,r.created_at,r.updated_at,u.name AS reviewer_name
            FROM course_reviews r JOIN users u ON u.id=r.user_id
            WHERE r.course_id=$1
            ORDER BY r.created_at DESC LIMIT $2 OFFSET $3
        ) t",
    )
    .bind(id)
    .bind(limit)
    .bind(offset)
    .fetch_all(&s.db)
    .await?;
    let summary: Value = sqlx::query_scalar(
        "SELECT json_build_object(
            'average', coalesce(round(avg(rating)::numeric,1),0),
            'count', count(*),
            'distribution', json_build_object(
                '5', count(*) FILTER (WHERE rating=5),
                '4', count(*) FILTER (WHERE rating=4),
                '3', count(*) FILTER (WHERE rating=3),
                '2', count(*) FILTER (WHERE rating=2),
                '1', count(*) FILTER (WHERE rating=1)
            )
        ) FROM course_reviews WHERE course_id=$1",
    )
    .bind(id)
    .fetch_one(&s.db)
    .await?;
    let total = summary["count"].as_i64().unwrap_or(0);
    Ok(Json(json!({
        "items": rows,
        "total": total,
        "average": summary["average"],
        "distribution": summary["distribution"],
        "page": page,
        "limit": limit
    })))
}

pub async fn upsert(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<ReviewInput>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    learning::is_enrolled(&s, u.id, id).await?;
    if !(1..=5).contains(&r.rating) {
        return Err(ApiError::bad("Điểm đánh giá phải từ 1 đến 5."));
    }
    let comment = auth::text(&r.comment, 3, 1000, "Nhận xét")?;
    let review: Value = sqlx::query_scalar(
        "INSERT INTO course_reviews(id,course_id,user_id,rating,comment)
         VALUES($1,$2,$3,$4,$5)
         ON CONFLICT(course_id,user_id) DO UPDATE
         SET rating=excluded.rating,comment=excluded.comment,updated_at=now()
         RETURNING row_to_json(course_reviews)",
    )
    .bind(Uuid::new_v4())
    .bind(id)
    .bind(u.id)
    .bind(r.rating)
    .bind(&comment)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(review))
}

pub async fn delete(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    sqlx::query("DELETE FROM course_reviews WHERE course_id=$1 AND user_id=$2")
        .bind(id)
        .bind(u.id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}
