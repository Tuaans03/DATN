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
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

async fn visible(s: &AppState, user: &User, course_id: Uuid) -> Result<bool> {
    let row: Option<(bool, Uuid)> =
        sqlx::query_as("SELECT published,instructor_id FROM courses WHERE id=$1")
            .bind(course_id)
            .fetch_optional(&s.db)
            .await?;
    let (published, instructor_id) = row.ok_or_else(ApiError::not_found)?;
    if user.role == "admin" || user.id == instructor_id {
        return Ok(true);
    }
    let enrolled = learning::is_enrolled(s, user.id, course_id).await.is_ok();
    if published || enrolled {
        Ok(enrolled)
    } else {
        Err(ApiError::not_found())
    }
}

pub async fn list_discussions(
    State(s): State<AppState>,
    u: User,
    Path(course_id): Path<Uuid>,
) -> Result<Json<Value>> {
    if !visible(&s, &u, course_id).await? {
        return Err(ApiError::forbidden());
    }
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT d.id,d.title,d.body,d.resolved,d.created_at,
                 u.name AS author_name,u.role AS author_role,
                 (SELECT count(*) FROM discussion_answers a WHERE a.discussion_id=d.id) AS answer_count
          FROM course_discussions d JOIN users u ON u.id=d.user_id
          WHERE d.course_id=$1 ORDER BY d.resolved ASC,d.created_at DESC
        ) t",
    )
    .bind(course_id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

#[derive(Deserialize)]
pub struct DiscussionInput {
    pub title: String,
    pub body: String,
}

pub async fn create_discussion(
    State(s): State<AppState>,
    u: User,
    Path(course_id): Path<Uuid>,
    Json(r): Json<DiscussionInput>,
) -> Result<Json<Value>> {
    if !visible(&s, &u, course_id).await? {
        return Err(ApiError::forbidden());
    }
    let title = auth::text(&r.title, 4, 200, "Tiêu đề câu hỏi")?;
    let body = auth::text(&r.body, 10, 5000, "Nội dung câu hỏi")?;
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO course_discussions(id,course_id,user_id,title,body) VALUES($1,$2,$3,$4,$5)",
    )
    .bind(id)
    .bind(course_id)
    .bind(u.id)
    .bind(title)
    .bind(body)
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"id":id})))
}

pub async fn discussion_detail(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let row: Option<(Uuid,)> =
        sqlx::query_as("SELECT course_id FROM course_discussions WHERE id=$1")
            .bind(id)
            .fetch_optional(&s.db)
            .await?;
    let (course_id,) = row.ok_or_else(ApiError::not_found)?;
    if !visible(&s, &u, course_id).await? {
        return Err(ApiError::forbidden());
    }
    let discussion: Value = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT d.id,d.course_id,d.title,d.body,d.resolved,d.created_at,
                 u.name AS author_name,u.role AS author_role,u.id AS author_id
          FROM course_discussions d JOIN users u ON u.id=d.user_id WHERE d.id=$1
        ) t",
    )
    .bind(id)
    .fetch_one(&s.db)
    .await?;
    let answers: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT a.id,a.body,a.is_instructor,a.created_at,u.name AS author_name,u.role AS author_role,u.id AS author_id
          FROM discussion_answers a JOIN users u ON u.id=a.user_id
          WHERE a.discussion_id=$1 ORDER BY a.created_at
        ) t",
    )
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!({"discussion":discussion,"answers":answers})))
}

#[derive(Deserialize)]
pub struct AnswerInput {
    pub body: String,
}

pub async fn answer(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<AnswerInput>,
) -> Result<Json<Value>> {
    let row: Option<(Uuid, Uuid)> = sqlx::query_as(
        "SELECT d.course_id,c.instructor_id FROM course_discussions d
         JOIN courses c ON c.id=d.course_id WHERE d.id=$1",
    )
    .bind(id)
    .fetch_optional(&s.db)
    .await?;
    let (_course_id, instructor_id) = row.ok_or_else(ApiError::not_found)?;
    if !visible(&s, &u, _course_id).await? {
        return Err(ApiError::forbidden());
    }
    let body = auth::text(&r.body, 2, 5000, "Nội dung trả lời")?;
    let is_instructor = u.role == "admin" || u.id == instructor_id;
    let answer_id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO discussion_answers(id,discussion_id,user_id,body,is_instructor)
         VALUES($1,$2,$3,$4,$5)",
    )
    .bind(answer_id)
    .bind(id)
    .bind(u.id)
    .bind(body)
    .bind(is_instructor)
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"id":answer_id})))
}

pub async fn resolve(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let row: Option<(Uuid, Uuid)> = sqlx::query_as(
        "SELECT d.course_id,c.instructor_id FROM course_discussions d
         JOIN courses c ON c.id=d.course_id WHERE d.id=$1",
    )
    .bind(id)
    .fetch_optional(&s.db)
    .await?;
    let (_course_id, instructor_id) = row.ok_or_else(ApiError::not_found)?;
    let author_id: Uuid = sqlx::query_scalar("SELECT user_id FROM course_discussions WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    if !(u.role == "admin" || u.id == instructor_id || u.id == author_id) {
        return Err(ApiError::forbidden());
    }
    sqlx::query("UPDATE course_discussions SET resolved=NOT resolved,updated_at=now() WHERE id=$1")
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn delete_discussion(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let row: Option<(Uuid, Uuid, Uuid)> = sqlx::query_as(
        "SELECT d.course_id,c.instructor_id,d.user_id FROM course_discussions d
         JOIN courses c ON c.id=d.course_id WHERE d.id=$1",
    )
    .bind(id)
    .fetch_optional(&s.db)
    .await?;
    let (_, instructor_id, author_id) = row.ok_or_else(ApiError::not_found)?;
    if !(u.role == "admin" || u.id == instructor_id || u.id == author_id) {
        return Err(ApiError::forbidden());
    }
    sqlx::query("DELETE FROM course_discussions WHERE id=$1")
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn list_announcements(
    State(s): State<AppState>,
    user: Option<User>,
    Path(course_id): Path<Uuid>,
) -> Result<Json<Value>> {
    let row: Option<(bool, Uuid)> =
        sqlx::query_as("SELECT published,instructor_id FROM courses WHERE id=$1")
            .bind(course_id)
            .fetch_optional(&s.db)
            .await?;
    let (published, instructor_id) = row.ok_or_else(ApiError::not_found)?;
    let visible = published
        || user
            .as_ref()
            .is_some_and(|u| u.role == "admin" || u.id == instructor_id);
    if !visible {
        return Err(ApiError::not_found());
    }
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT a.id,a.title,a.body,a.created_at,u.name AS author_name
          FROM course_announcements a JOIN users u ON u.id=a.author_id
          WHERE a.course_id=$1 ORDER BY a.created_at DESC
        ) t",
    )
    .bind(course_id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

#[derive(Deserialize)]
pub struct AnnouncementInput {
    pub title: String,
    pub body: String,
}

pub async fn create_announcement(
    State(s): State<AppState>,
    u: User,
    Path(course_id): Path<Uuid>,
    Json(r): Json<AnnouncementInput>,
) -> Result<Json<Value>> {
    courses::owns(&s, &u, course_id).await?;
    let title = auth::text(&r.title, 4, 200, "Tiêu đề thông báo")?;
    let body = auth::text(&r.body, 10, 5000, "Nội dung thông báo")?;
    let id = Uuid::new_v4();
    let mut tx = s.db.begin().await?;
    sqlx::query(
        "INSERT INTO course_announcements(id,course_id,author_id,title,body) VALUES($1,$2,$3,$4,$5)",
    )
    .bind(id)
    .bind(course_id)
    .bind(u.id)
    .bind(&title)
    .bind(&body)
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "INSERT INTO notifications(id,user_id,kind,title,body,link)
         SELECT gen_random_uuid(),user_id,'course_announcement',$3,$4,$5
         FROM enrollments WHERE course_id=$1 AND user_id<>$2",
    )
    .bind(course_id)
    .bind(u.id)
    .bind(format!("Thông báo khóa học: {title}"))
    .bind(&body)
    .bind(format!("/courses/{course_id}"))
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"id":id})))
}

pub async fn delete_announcement(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let course_id: Uuid =
        sqlx::query_scalar("SELECT course_id FROM course_announcements WHERE id=$1")
            .bind(id)
            .fetch_one(&s.db)
            .await?;
    courses::owns(&s, &u, course_id).await?;
    sqlx::query("DELETE FROM course_announcements WHERE id=$1")
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn my_system_announcements(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT a.id,a.title,a.body,a.audience,a.created_at
          FROM system_announcements a
          WHERE a.active AND (a.audience='all' OR a.audience=$1)
          ORDER BY a.created_at DESC LIMIT 20
        ) t",
    )
    .bind(&u.role)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}
