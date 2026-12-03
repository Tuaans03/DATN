use crate::{
    AppState,
    auth::{PageQuery, User},
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Path, Query, State},
};
use serde_json::{Value, json};
use uuid::Uuid;

pub async fn mine(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<PageQuery>,
) -> Result<Json<Value>> {
    let (page, limit, offset) = q.bounds();
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
            SELECT id,kind,title,body,link,read_at,created_at
            FROM notifications WHERE user_id=$1
            ORDER BY created_at DESC LIMIT $2 OFFSET $3
        ) t",
    )
    .bind(u.id)
    .bind(limit)
    .bind(offset)
    .fetch_all(&s.db)
    .await?;
    let total: i64 = sqlx::query_scalar("SELECT count(*) FROM notifications WHERE user_id=$1")
        .bind(u.id)
        .fetch_one(&s.db)
        .await?;
    let unread: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM notifications WHERE user_id=$1 AND read_at IS NULL",
    )
    .bind(u.id)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(
        json!({"items":rows,"total":total,"unread":unread,"page":page,"limit":limit}),
    ))
}

pub async fn unread_count(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    let unread: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM notifications WHERE user_id=$1 AND read_at IS NULL",
    )
    .bind(u.id)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(json!({"unread":unread})))
}

pub async fn mark_read(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let result = sqlx::query(
        "UPDATE notifications SET read_at=now() WHERE id=$1 AND user_id=$2 AND read_at IS NULL",
    )
    .bind(id)
    .bind(u.id)
    .execute(&s.db)
    .await?;
    if result.rows_affected() == 0 {
        let exists: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM notifications WHERE id=$1 AND user_id=$2)",
        )
        .bind(id)
        .bind(u.id)
        .fetch_one(&s.db)
        .await?;
        if !exists {
            return Err(ApiError::not_found());
        }
    }
    Ok(Json(json!({"ok":true})))
}

pub async fn mark_all_read(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    sqlx::query("UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL")
        .bind(u.id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn push(
    db: &sqlx::PgPool,
    user_id: Uuid,
    kind: &str,
    title: &str,
    body: &str,
    link: Option<&str>,
) -> sqlx::Result<()> {
    sqlx::query(
        "INSERT INTO notifications(id,user_id,kind,title,body,link) VALUES($1,$2,$3,$4,$5,$6)",
    )
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(kind)
    .bind(title)
    .bind(body)
    .bind(link)
    .execute(db)
    .await?;
    Ok(())
}
