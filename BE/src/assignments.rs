use crate::{
    AppState,
    auth::{self, User},
    courses,
    error::{ApiError, Result},
    learning,
};
use axum::{
    Json,
    extract::{Path, State},
};
use chrono::{DateTime, Utc};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

async fn course_visible(s: &AppState, u: &User, course_id: Uuid) -> Result<()> {
    let row: Option<(bool, Uuid)> =
        sqlx::query_as("SELECT published,instructor_id FROM courses WHERE id=$1")
            .bind(course_id)
            .fetch_optional(&s.db)
            .await?;
    let (published, instructor_id) = row.ok_or_else(ApiError::not_found)?;
    if u.role == "admin" || u.id == instructor_id {
        return Ok(());
    }
    if published && learning::is_enrolled(s, u.id, course_id).await.is_ok() {
        return Ok(());
    }
    Err(ApiError::not_found())
}

pub async fn list_for_course(
    State(s): State<AppState>,
    u: User,
    Path(course_id): Path<Uuid>,
) -> Result<Json<Value>> {
    course_visible(&s, &u, course_id).await?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT a.id,a.title,a.description,a.due_at,a.max_score,a.allow_file,a.created_at,
                 sub.id AS submission_id,sub.submitted_at,sub.score,sub.feedback,sub.status,
                 sub.file_key,sub.content
          FROM assignments a
          LEFT JOIN assignment_submissions sub ON sub.assignment_id=a.id AND sub.user_id=$2
          WHERE a.course_id=$1 ORDER BY a.created_at
        ) t",
    )
    .bind(course_id)
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    let mut output = Vec::with_capacity(rows.len());
    for mut row in rows {
        if let Some(key) = row.get("file_key").and_then(|v| v.as_str()) {
            if !key.is_empty() {
                if let Ok(url) = s.storage.presign_get(key, 1800).await {
                    row["file_url"] = json!(url);
                }
            }
        }
        output.push(row);
    }
    Ok(Json(json!(output)))
}

#[derive(Deserialize)]
pub struct AssignmentInput {
    pub title: String,
    pub description: String,
    pub due_at: Option<DateTime<Utc>>,
    pub max_score: Option<i32>,
    pub allow_file: Option<bool>,
}

pub async fn create(
    State(s): State<AppState>,
    u: User,
    Path(course_id): Path<Uuid>,
    Json(r): Json<AssignmentInput>,
) -> Result<Json<Value>> {
    courses::owns(&s, &u, course_id).await?;
    let title = auth::text(&r.title, 4, 200, "Tên bài tập")?;
    let description = auth::text(&r.description, 10, 10000, "Mô tả bài tập")?;
    let max_score = r.max_score.unwrap_or(100);
    if !(1..=1000).contains(&max_score) {
        return Err(ApiError::bad("Điểm tối đa phải từ 1 đến 1000."));
    }
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO assignments(id,course_id,title,description,due_at,max_score,allow_file,created_by)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
    )
    .bind(id)
    .bind(course_id)
    .bind(title)
    .bind(description)
    .bind(r.due_at)
    .bind(max_score)
    .bind(r.allow_file.unwrap_or(true))
    .bind(u.id)
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"id":id})))
}

pub async fn update(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<AssignmentInput>,
) -> Result<Json<Value>> {
    let course_id: Uuid = sqlx::query_scalar("SELECT course_id FROM assignments WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    courses::owns(&s, &u, course_id).await?;
    let title = auth::text(&r.title, 4, 200, "Tên bài tập")?;
    let description = auth::text(&r.description, 10, 10000, "Mô tả bài tập")?;
    let max_score = r.max_score.unwrap_or(100);
    if !(1..=1000).contains(&max_score) {
        return Err(ApiError::bad("Điểm tối đa phải từ 1 đến 1000."));
    }
    sqlx::query(
        "UPDATE assignments SET title=$2,description=$3,due_at=$4,max_score=$5,allow_file=$6 WHERE id=$1",
    )
    .bind(id)
    .bind(title)
    .bind(description)
    .bind(r.due_at)
    .bind(max_score)
    .bind(r.allow_file.unwrap_or(true))
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn remove(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let course_id: Uuid = sqlx::query_scalar("SELECT course_id FROM assignments WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    courses::owns(&s, &u, course_id).await?;
    sqlx::query("DELETE FROM assignments WHERE id=$1")
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

#[derive(Deserialize)]
pub struct SubmissionInput {
    pub content: Option<String>,
    pub file_key: Option<String>,
}

pub async fn submit(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<SubmissionInput>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    auth::require_verified(&u)?;
    let row: Option<(Uuid, bool, Option<DateTime<Utc>>)> =
        sqlx::query_as("SELECT course_id,allow_file,due_at FROM assignments WHERE id=$1")
            .bind(id)
            .fetch_optional(&s.db)
            .await?;
    let (course_id, allow_file, due_at) = row.ok_or_else(ApiError::not_found)?;
    learning::is_enrolled(&s, u.id, course_id).await?;
    let content = r
        .content
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| auth::text(v, 0, 10000, "Nội dung bài làm"))
        .transpose()?;
    let file_key = r
        .file_key
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| {
            if !allow_file {
                return Err(ApiError::bad("Bài tập này không cho phép nộp tệp."));
            }
            if !v.starts_with(&format!("assignment/{}/", u.id)) || v.len() > 400 {
                return Err(ApiError::bad("Tệp bài làm không hợp lệ."));
            }
            Ok(v.to_owned())
        })
        .transpose()?;
    if content.is_none() && file_key.is_none() {
        return Err(ApiError::bad("Hãy nhập nội dung hoặc chọn tệp bài làm."));
    }
    let submission_id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO assignment_submissions(id,assignment_id,user_id,content,file_key,submitted_at,status)
         VALUES($1,$2,$3,$4,$5,now(),'submitted')
         ON CONFLICT(assignment_id,user_id)
         DO UPDATE SET content=EXCLUDED.content,file_key=EXCLUDED.file_key,
                       submitted_at=now(),status='submitted',score=NULL,feedback=NULL,
                       graded_by=NULL,graded_at=NULL",
    )
    .bind(submission_id)
    .bind(id)
    .bind(u.id)
    .bind(content)
    .bind(file_key)
    .execute(&s.db)
    .await?;
    let late = due_at.is_some_and(|date| date < Utc::now());
    Ok(Json(json!({"id":submission_id,"late":late})))
}

pub async fn submissions(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let course_id: Uuid = sqlx::query_scalar("SELECT course_id FROM assignments WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    courses::owns(&s, &u, course_id).await?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT sub.id,sub.content,sub.file_key,sub.submitted_at,sub.score,sub.feedback,
                 sub.status,sub.graded_at,u.id AS user_id,u.name AS learner_name,u.email
          FROM assignment_submissions sub JOIN users u ON u.id=sub.user_id
          WHERE sub.assignment_id=$1 ORDER BY sub.submitted_at
        ) t",
    )
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    let mut output = Vec::with_capacity(rows.len());
    for mut row in rows {
        if let Some(key) = row.get("file_key").and_then(|v| v.as_str()) {
            if !key.is_empty() {
                if let Ok(url) = s.storage.presign_get(key, 1800).await {
                    row["file_url"] = json!(url);
                }
            }
        }
        output.push(row);
    }
    Ok(Json(json!(output)))
}

#[derive(Deserialize)]
pub struct GradeInput {
    pub score: i32,
    pub feedback: Option<String>,
}

pub async fn grade(
    State(s): State<AppState>,
    u: User,
    Path(submission_id): Path<Uuid>,
    Json(r): Json<GradeInput>,
) -> Result<Json<Value>> {
    let row: Option<(Uuid, Uuid, i32, Uuid)> = sqlx::query_as(
        "SELECT a.course_id,sub.user_id,a.max_score,a.id
         FROM assignment_submissions sub JOIN assignments a ON a.id=sub.assignment_id
         WHERE sub.id=$1",
    )
    .bind(submission_id)
    .fetch_optional(&s.db)
    .await?;
    let (course_id, learner_id, max_score, assignment_id) = row.ok_or_else(ApiError::not_found)?;
    courses::owns(&s, &u, course_id).await?;
    if r.score < 0 || r.score > max_score {
        return Err(ApiError::bad(format!(
            "Điểm phải nằm trong khoảng 0–{max_score}."
        )));
    }
    let feedback = r
        .feedback
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| auth::text(v, 0, 5000, "Nhận xét"))
        .transpose()?;
    let mut tx = s.db.begin().await?;
    sqlx::query(
        "UPDATE assignment_submissions SET score=$2,feedback=$3,graded_by=$4,graded_at=now(),status='graded'
         WHERE id=$1",
    )
    .bind(submission_id)
    .bind(r.score)
    .bind(&feedback)
    .bind(u.id)
    .execute(&mut *tx)
    .await?;
    let title: String = sqlx::query_scalar("SELECT title FROM assignments WHERE id=$1")
        .bind(assignment_id)
        .fetch_one(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO notifications(id,user_id,kind,title,body,link) VALUES($1,$2,'assignment_graded',$3,$4,$5)",
    )
    .bind(Uuid::new_v4())
    .bind(learner_id)
    .bind(format!("Bài tập đã được chấm: {title}"))
    .bind(format!(
        "Điểm {}/{}. {}",
        r.score,
        max_score,
        feedback.as_deref().unwrap_or("Giảng viên chưa để lại nhận xét.")
    ))
    .bind(format!("/courses/{course_id}"))
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn my_assignments(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT a.id,a.title,a.due_at,a.max_score,c.id AS course_id,c.title AS course_title,
                 sub.status,sub.score,sub.submitted_at,sub.feedback
          FROM assignments a
          JOIN courses c ON c.id=a.course_id
          JOIN enrollments e ON e.course_id=a.course_id AND e.user_id=$1
          LEFT JOIN assignment_submissions sub ON sub.assignment_id=a.id AND sub.user_id=$1
          ORDER BY a.due_at NULLS LAST,a.created_at
        ) t",
    )
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn detail(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let row: Option<(Uuid,)> = sqlx::query_as("SELECT course_id FROM assignments WHERE id=$1")
        .bind(id)
        .fetch_optional(&s.db)
        .await?;
    let (course_id,) = row.ok_or_else(ApiError::not_found)?;
    course_visible(&s, &u, course_id).await?;
    let assignment: Value = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT a.id,a.course_id,a.title,a.description,a.due_at,a.max_score,a.allow_file,
                 c.title AS course_title
          FROM assignments a JOIN courses c ON c.id=a.course_id WHERE a.id=$1
        ) t",
    )
    .bind(id)
    .fetch_one(&s.db)
    .await?;
    let submission: Option<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT id,content,file_key,submitted_at,score,feedback,status,graded_at
          FROM assignment_submissions WHERE assignment_id=$1 AND user_id=$2
        ) t",
    )
    .bind(id)
    .bind(u.id)
    .fetch_optional(&s.db)
    .await?;
    let mut submission = submission;
    if let Some(item) = submission.as_mut() {
        if let Some(key) = item.get("file_key").and_then(|v| v.as_str()) {
            if !key.is_empty() {
                if let Ok(url) = s.storage.presign_get(key, 1800).await {
                    item["file_url"] = json!(url);
                }
            }
        }
    }
    let can_manage = u.role == "admin" || courses::owns(&s, &u, course_id).await.is_ok();
    Ok(Json(json!({
        "assignment": assignment,
        "submission": submission,
        "can_manage": can_manage
    })))
}
