use crate::{
    AppState,
    auth::{self, User},
    courses,
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Path, State},
};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

async fn visible(s: &AppState, user: Option<&User>, course_id: Uuid) -> Result<()> {
    let row: Option<(bool, Uuid)> =
        sqlx::query_as("SELECT published,instructor_id FROM courses WHERE id=$1")
            .bind(course_id)
            .fetch_optional(&s.db)
            .await?;
    let (published, instructor_id) = row.ok_or_else(ApiError::not_found)?;
    let allowed =
        published
            || user.is_some_and(|u| u.role == "admin" || u.id == instructor_id)
            || match user {
                Some(u) => sqlx::query_scalar::<_, bool>(
                    "SELECT EXISTS(SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2)",
                )
                .bind(u.id)
                .bind(course_id)
                .fetch_one(&s.db)
                .await?,
                None => false,
            };
    if allowed {
        Ok(())
    } else {
        Err(ApiError::not_found())
    }
}

async fn locked(s: &AppState, course_id: Uuid) -> Result<()> {
    let locked: bool = sqlx::query_scalar(
        "SELECT published OR EXISTS(SELECT 1 FROM enrollments WHERE course_id=courses.id) FROM courses WHERE id=$1",
    )
    .bind(course_id)
    .fetch_one(&s.db)
    .await?;
    if locked {
        Err(ApiError::bad(
            "Khóa học đã xuất bản hoặc có học viên; không thể thay đổi cấu trúc chương.",
        ))
    } else {
        Ok(())
    }
}

pub async fn list(
    State(s): State<AppState>,
    user: Option<User>,
    Path(course_id): Path<Uuid>,
) -> Result<Json<Value>> {
    visible(&s, user.as_ref(), course_id).await?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT sec.id,sec.title,sec.position,
            (SELECT count(*) FROM lessons l WHERE l.section_id=sec.id) AS lesson_count
          FROM course_sections sec
          WHERE sec.course_id=$1 ORDER BY sec.position
        ) t",
    )
    .bind(course_id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

#[derive(Deserialize)]
pub struct SectionInput {
    pub title: String,
    pub position: Option<i32>,
}

pub async fn create(
    State(s): State<AppState>,
    u: User,
    Path(course_id): Path<Uuid>,
    Json(r): Json<SectionInput>,
) -> Result<Json<Value>> {
    courses::owns(&s, &u, course_id).await?;
    locked(&s, course_id).await?;
    let title = auth::text(&r.title, 2, 160, "Tên chương")?;
    let position = match r.position {
        Some(p) if p > 0 => p,
        _ => {
            sqlx::query_scalar::<_, i32>(
                "SELECT COALESCE(max(position),0)+1 FROM course_sections WHERE course_id=$1",
            )
            .bind(course_id)
            .fetch_one(&s.db)
            .await?
        }
    };
    let id = Uuid::new_v4();
    sqlx::query("INSERT INTO course_sections(id,course_id,title,position) VALUES($1,$2,$3,$4)")
        .bind(id)
        .bind(course_id)
        .bind(&title)
        .bind(position)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"id":id})))
}

pub async fn update(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<SectionInput>,
) -> Result<Json<Value>> {
    let course_id: Uuid = sqlx::query_scalar("SELECT course_id FROM course_sections WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    courses::owns(&s, &u, course_id).await?;
    locked(&s, course_id).await?;
    let title = auth::text(&r.title, 2, 160, "Tên chương")?;
    sqlx::query("UPDATE course_sections SET title=$2 WHERE id=$1")
        .bind(id)
        .bind(title)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn remove(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let course_id: Uuid = sqlx::query_scalar("SELECT course_id FROM course_sections WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    courses::owns(&s, &u, course_id).await?;
    locked(&s, course_id).await?;
    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM course_sections WHERE course_id=$1")
        .bind(course_id)
        .fetch_one(&s.db)
        .await?;
    if count <= 1 {
        return Err(ApiError::bad("Khóa học cần ít nhất một chương."));
    }
    sqlx::query("DELETE FROM course_sections WHERE id=$1")
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

#[derive(Deserialize)]
pub struct ReorderInput {
    pub ids: Vec<Uuid>,
}

pub async fn reorder(
    State(s): State<AppState>,
    u: User,
    Path(course_id): Path<Uuid>,
    Json(r): Json<ReorderInput>,
) -> Result<Json<Value>> {
    courses::owns(&s, &u, course_id).await?;
    locked(&s, course_id).await?;
    let existing: Vec<Uuid> =
        sqlx::query_scalar("SELECT id FROM course_sections WHERE course_id=$1 ORDER BY position")
            .bind(course_id)
            .fetch_all(&s.db)
            .await?;
    if existing.len() != r.ids.len() || existing.iter().any(|id| !r.ids.contains(id)) {
        return Err(ApiError::bad("Danh sách chương không hợp lệ."));
    }
    let mut tx = s.db.begin().await?;
    // Two phases avoid the unique(course_id, position) constraint during swaps.
    for (index, id) in r.ids.iter().enumerate() {
        sqlx::query("UPDATE course_sections SET position=$2 WHERE id=$1 AND course_id=$3")
            .bind(id)
            .bind(-(index as i32 + 1))
            .bind(course_id)
            .execute(&mut *tx)
            .await?;
    }
    for (index, id) in r.ids.iter().enumerate() {
        sqlx::query("UPDATE course_sections SET position=$2 WHERE id=$1 AND course_id=$3")
            .bind(id)
            .bind(index as i32 + 1)
            .bind(course_id)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
