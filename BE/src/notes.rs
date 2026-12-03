use crate::{
    AppState,
    auth::{self, User},
    error::{ApiError, Result},
    learning,
};
use axum::{
    Json,
    extract::{Path, State},
};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

async fn lesson_course(s: &AppState, lesson_id: Uuid) -> Result<Uuid> {
    sqlx::query_scalar("SELECT course_id FROM lessons WHERE id=$1")
        .bind(lesson_id)
        .fetch_optional(&s.db)
        .await?
        .ok_or_else(ApiError::not_found)
}

async fn student_lesson(s: &AppState, u: &User, lesson_id: Uuid) -> Result<Uuid> {
    auth::student(u)?;
    let course_id = lesson_course(s, lesson_id).await?;
    learning::is_enrolled(s, u.id, course_id).await?;
    Ok(course_id)
}

pub async fn get_note(
    State(s): State<AppState>,
    u: User,
    Path(lesson_id): Path<Uuid>,
) -> Result<Json<Value>> {
    student_lesson(&s, &u, lesson_id).await?;
    let note: Option<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT id,content,created_at,updated_at FROM lesson_notes
          WHERE user_id=$1 AND lesson_id=$2
        ) t",
    )
    .bind(u.id)
    .bind(lesson_id)
    .fetch_optional(&s.db)
    .await?;
    Ok(Json(note.unwrap_or(Value::Null)))
}

#[derive(Deserialize)]
pub struct NoteInput {
    pub content: String,
}

pub async fn put_note(
    State(s): State<AppState>,
    u: User,
    Path(lesson_id): Path<Uuid>,
    Json(r): Json<NoteInput>,
) -> Result<Json<Value>> {
    student_lesson(&s, &u, lesson_id).await?;
    let content = auth::text(&r.content, 1, 20000, "Ghi chú")?;
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO lesson_notes(id,user_id,lesson_id,content)
         VALUES($1,$2,$3,$4)
         ON CONFLICT(user_id,lesson_id)
         DO UPDATE SET content=EXCLUDED.content,updated_at=now()",
    )
    .bind(id)
    .bind(u.id)
    .bind(lesson_id)
    .bind(content)
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn delete_note(
    State(s): State<AppState>,
    u: User,
    Path(lesson_id): Path<Uuid>,
) -> Result<Json<Value>> {
    student_lesson(&s, &u, lesson_id).await?;
    sqlx::query("DELETE FROM lesson_notes WHERE user_id=$1 AND lesson_id=$2")
        .bind(u.id)
        .bind(lesson_id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn add_bookmark(
    State(s): State<AppState>,
    u: User,
    Path(lesson_id): Path<Uuid>,
) -> Result<Json<Value>> {
    student_lesson(&s, &u, lesson_id).await?;
    sqlx::query(
        "INSERT INTO lesson_bookmarks(user_id,lesson_id) VALUES($1,$2)
         ON CONFLICT DO NOTHING",
    )
    .bind(u.id)
    .bind(lesson_id)
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn remove_bookmark(
    State(s): State<AppState>,
    u: User,
    Path(lesson_id): Path<Uuid>,
) -> Result<Json<Value>> {
    student_lesson(&s, &u, lesson_id).await?;
    sqlx::query("DELETE FROM lesson_bookmarks WHERE user_id=$1 AND lesson_id=$2")
        .bind(u.id)
        .bind(lesson_id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn my_notes(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::student(&u)?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT n.id,n.lesson_id,l.title AS lesson_title,c.id AS course_id,c.title AS course_title,
                 n.content,n.updated_at
          FROM lesson_notes n
          JOIN lessons l ON l.id=n.lesson_id
          JOIN courses c ON c.id=l.course_id
          WHERE n.user_id=$1 ORDER BY n.updated_at DESC
        ) t",
    )
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn my_bookmarks(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::student(&u)?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT b.lesson_id,l.title AS lesson_title,c.id AS course_id,c.title AS course_title,
                 b.created_at,
                 EXISTS(SELECT 1 FROM lesson_progress p WHERE p.lesson_id=l.id AND p.user_id=$1) AS completed
          FROM lesson_bookmarks b
          JOIN lessons l ON l.id=b.lesson_id
          JOIN courses c ON c.id=l.course_id
          WHERE b.user_id=$1 ORDER BY b.created_at DESC
        ) t",
    )
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn bookmark_status(
    State(s): State<AppState>,
    u: User,
    Path(lesson_id): Path<Uuid>,
) -> Result<Json<Value>> {
    student_lesson(&s, &u, lesson_id).await?;
    let bookmarked: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM lesson_bookmarks WHERE user_id=$1 AND lesson_id=$2)",
    )
    .bind(u.id)
    .bind(lesson_id)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(json!({"bookmarked":bookmarked})))
}
