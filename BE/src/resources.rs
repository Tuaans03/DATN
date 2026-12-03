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

async fn lesson_course(s: &AppState, lesson_id: Uuid) -> Result<(Uuid, Option<Uuid>)> {
    let row: Option<(Uuid, Option<Uuid>)> =
        sqlx::query_as("SELECT l.course_id,l.section_id FROM lessons l WHERE l.id=$1")
            .bind(lesson_id)
            .fetch_optional(&s.db)
            .await?;
    row.ok_or_else(ApiError::not_found)
}

async fn can_view(s: &AppState, user: Option<&User>, course_id: Uuid) -> Result<()> {
    let row: Option<(bool, Uuid)> =
        sqlx::query_as("SELECT published,instructor_id FROM courses WHERE id=$1")
            .bind(course_id)
            .fetch_optional(&s.db)
            .await?;
    let (published, instructor_id) = row.ok_or_else(ApiError::not_found)?;
    let enrolled = match user {
        Some(u) => {
            sqlx::query_scalar::<_, bool>(
                "SELECT EXISTS(SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2)",
            )
            .bind(u.id)
            .bind(course_id)
            .fetch_one(&s.db)
            .await?
        }
        None => false,
    };
    if published || user.is_some_and(|u| u.role == "admin" || u.id == instructor_id) || enrolled {
        Ok(())
    } else {
        Err(ApiError::not_found())
    }
}

async fn locked(s: &AppState, course_id: Uuid) -> Result<()> {
    let enrolled: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM enrollments WHERE course_id=$1)")
            .bind(course_id)
            .fetch_one(&s.db)
            .await?;
    if enrolled {
        Err(ApiError::bad(
            "Khóa học đã có học viên; không thể thay đổi tài nguyên bài học.",
        ))
    } else {
        Ok(())
    }
}

pub async fn list(
    State(s): State<AppState>,
    user: Option<User>,
    Path(lesson_id): Path<Uuid>,
) -> Result<Json<Value>> {
    let (course_id, _) = lesson_course(&s, lesson_id).await?;
    can_view(&s, user.as_ref(), course_id).await?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT id,title,url,object_key,kind,created_at FROM lesson_resources
          WHERE lesson_id=$1 ORDER BY created_at
        ) t",
    )
    .bind(lesson_id)
    .fetch_all(&s.db)
    .await?;
    let mut output = Vec::with_capacity(rows.len());
    for row in rows {
        let mut item = row;
        if let Some(key) = item.get("object_key").and_then(|v| v.as_str()) {
            if !key.is_empty() {
                if let Ok(url) = s.storage.presign_get(key, 3600).await {
                    item["url"] = json!(url);
                }
            }
        }
        output.push(item);
    }
    Ok(Json(json!(output)))
}

#[derive(Deserialize)]
pub struct ResourceInput {
    pub title: String,
    pub url: Option<String>,
    pub object_key: Option<String>,
    pub kind: Option<String>,
}

fn validate(r: &ResourceInput) -> Result<(Option<String>, Option<String>, String)> {
    auth::text(&r.title, 2, 160, "Tên tài nguyên")?;
    let kind = r.kind.clone().unwrap_or_else(|| "link".into());
    if !["link", "pdf", "slide", "repo", "video", "other"].contains(&kind.as_str()) {
        return Err(ApiError::bad("Loại tài nguyên không hợp lệ."));
    }
    let url = r
        .url
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| {
            if !v.starts_with("https://") || v.len() > 2000 {
                return Err(ApiError::bad("Liên kết tài nguyên phải là HTTPS."));
            }
            Ok(v.to_owned())
        })
        .transpose()?;
    let key = r
        .object_key
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| {
            if !v.starts_with("resource/") || v.len() > 400 {
                return Err(ApiError::bad("Tệp tài nguyên không hợp lệ."));
            }
            Ok(v.to_owned())
        })
        .transpose()?;
    if url.is_none() && key.is_none() {
        return Err(ApiError::bad("Cần có liên kết hoặc tệp tài nguyên."));
    }
    Ok((url, key, kind))
}

pub async fn create(
    State(s): State<AppState>,
    u: User,
    Path(lesson_id): Path<Uuid>,
    Json(r): Json<ResourceInput>,
) -> Result<Json<Value>> {
    let (course_id, _) = lesson_course(&s, lesson_id).await?;
    courses::owns(&s, &u, course_id).await?;
    locked(&s, course_id).await?;
    let (url, key, kind) = validate(&r)?;
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO lesson_resources(id,lesson_id,title,url,object_key,kind)
         VALUES($1,$2,$3,$4,$5,$6)",
    )
    .bind(id)
    .bind(lesson_id)
    .bind(auth::text(&r.title, 2, 160, "Tên tài nguyên")?)
    .bind(url)
    .bind(key)
    .bind(kind)
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"id":id})))
}

pub async fn update(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<ResourceInput>,
) -> Result<Json<Value>> {
    let row: Option<(Uuid, Uuid)> = sqlx::query_as(
        "SELECT l.course_id,l.id FROM lesson_resources res JOIN lessons l ON l.id=res.lesson_id WHERE res.id=$1",
    )
    .bind(id)
    .fetch_optional(&s.db)
    .await?;
    let (course_id, _) = row.ok_or_else(ApiError::not_found)?;
    courses::owns(&s, &u, course_id).await?;
    locked(&s, course_id).await?;
    let (url, key, kind) = validate(&r)?;
    sqlx::query("UPDATE lesson_resources SET title=$2,url=$3,object_key=$4,kind=$5 WHERE id=$1")
        .bind(id)
        .bind(auth::text(&r.title, 2, 160, "Tên tài nguyên")?)
        .bind(url)
        .bind(key)
        .bind(kind)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn remove(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let row: Option<(Uuid, Option<String>)> = sqlx::query_as(
        "SELECT l.course_id,res.object_key FROM lesson_resources res JOIN lessons l ON l.id=res.lesson_id WHERE res.id=$1",
    )
    .bind(id)
    .fetch_optional(&s.db)
    .await?;
    let (course_id, key) = row.ok_or_else(ApiError::not_found)?;
    courses::owns(&s, &u, course_id).await?;
    locked(&s, course_id).await?;
    sqlx::query("DELETE FROM lesson_resources WHERE id=$1")
        .bind(id)
        .execute(&s.db)
        .await?;
    if let Some(key) = key {
        let _ = s.storage.delete(&key).await;
    }
    Ok(Json(json!({"ok":true})))
}
