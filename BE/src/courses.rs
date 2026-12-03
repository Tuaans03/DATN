use crate::{
    AppState,
    auth::{self, User},
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Path, Query, State},
};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{Postgres, Transaction};
use uuid::Uuid;

pub async fn owns(s: &AppState, u: &User, id: Uuid) -> Result<()> {
    auth::manager(u)?;
    let owner: Uuid = sqlx::query_scalar("SELECT instructor_id FROM courses WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    if u.role != "admin" && owner != u.id {
        return Err(ApiError::forbidden());
    }
    Ok(())
}
// Serialize curriculum changes, enrollment and publication on the course row.
async fn draft_lock(tx: &mut Transaction<'_, Postgres>, id: Uuid) -> Result<()> {
    let published: bool =
        sqlx::query_scalar("SELECT published FROM courses WHERE id=$1 FOR UPDATE")
            .bind(id)
            .fetch_one(&mut **tx)
            .await?;
    let enrolled: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM enrollments WHERE course_id=$1)")
            .bind(id)
            .fetch_one(&mut **tx)
            .await?;
    if published || enrolled {
        return Err(ApiError::bad(
            "Chỉ sửa nội dung khóa học nháp chưa có học viên. Hãy tạo khóa học mới cho phiên bản khác.",
        ));
    }
    Ok(())
}
#[derive(Deserialize)]
pub struct Search {
    pub q: Option<String>,
    pub manage: Option<bool>,
}
pub async fn list(
    State(s): State<AppState>,
    user: Option<User>,
    Query(q): Query<Search>,
) -> Result<Json<Value>> {
    let managing = q.manage.unwrap_or(false);
    if managing {
        auth::manager(user.as_ref().ok_or_else(ApiError::unauthorized)?)?;
    }
    let uid = user.as_ref().map(|u| u.id);
    let admin = user.as_ref().is_some_and(|u| u.role == "admin");
    let search = q.q.unwrap_or_default();
    let search = auth::text(&search, 0, 100, "Từ khóa")?;
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT c.id,c.title,c.description,c.category,c.level,c.published,c.pass_score,c.price_tokens,c.instructor_id,u.name AS instructor_name,(SELECT count(*) FROM lessons WHERE course_id=c.id) AS lesson_count,(SELECT count(*) FROM enrollments WHERE course_id=c.id) AS student_count,(SELECT round(avg(rating)::numeric,1) FROM course_reviews cr WHERE cr.course_id=c.id) AS rating_average,(SELECT count(*) FROM course_reviews cr WHERE cr.course_id=c.id) AS rating_count FROM courses c JOIN users u ON u.id=c.instructor_id WHERE (CASE WHEN $1 THEN ($2 OR c.instructor_id=$3) ELSE c.published END) AND (c.title ILIKE '%'||$4||'%' OR c.category ILIKE '%'||$4||'%') ORDER BY c.created_at DESC LIMIT 200) t").bind(managing).bind(admin).bind(uid).bind(search).fetch_all(&s.db).await?;
    Ok(Json(json!(rows)))
}
pub async fn detail(
    State(s): State<AppState>,
    user: Option<User>,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let course:Value=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT c.*,u.name AS instructor_name,(SELECT round(avg(rating)::numeric,1) FROM course_reviews cr WHERE cr.course_id=c.id) AS rating_average,(SELECT count(*) FROM course_reviews cr WHERE cr.course_id=c.id) AS rating_count FROM courses c JOIN users u ON u.id=c.instructor_id WHERE c.id=$1) t").bind(id).fetch_one(&s.db).await?;
    let uid = user.as_ref().map(|u| u.id);
    let enrolled: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM enrollments WHERE course_id=$1 AND user_id=$2)",
    )
    .bind(id)
    .bind(uid)
    .fetch_one(&s.db)
    .await?;
    let wishlisted: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM course_wishlist WHERE course_id=$1 AND user_id=$2)",
    )
    .bind(id)
    .bind(uid)
    .fetch_one(&s.db)
    .await?;
    let can_manage = user.as_ref().is_some_and(|u| {
        u.role == "admin"
            || (u.role == "instructor"
                && Some(u.id.to_string()) == course["instructor_id"].as_str().map(str::to_owned))
    });
    if course["published"] != true && !can_manage && !enrolled {
        return Err(ApiError::not_found());
    }
    let lessons:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT l.id,l.title,l.position,EXISTS(SELECT 1 FROM lesson_progress p WHERE p.lesson_id=l.id AND p.user_id=$2) AS completed FROM lessons l WHERE l.course_id=$1 ORDER BY l.position) t").bind(id).bind(uid).fetch_all(&s.db).await?;
    let attempts:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT id,score,passed,created_at FROM quiz_attempts WHERE course_id=$1 AND user_id=$2 ORDER BY created_at DESC) t").bind(id).bind(uid).fetch_all(&s.db).await?;
    let certificate:Option<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT id,status,tx_hash,revoke_tx_hash,recipient_address,chain_key AS token_id_hex FROM certificates WHERE course_id=$1 AND user_id=$2) t").bind(id).bind(uid).fetch_optional(&s.db).await?;
    Ok(Json(
        json!({"course":course,"lessons":lessons,"enrolled":enrolled,"can_manage":can_manage,"wishlisted":wishlisted,"attempts":attempts,"certificate":certificate}),
    ))
}
#[derive(Deserialize)]
pub struct CourseInput {
    pub title: String,
    pub description: String,
    pub category: String,
    pub level: String,
    pub pass_score: i32,
    #[serde(default)]
    pub price_tokens: i64,
}
fn validate_course(r: &CourseInput) -> Result<()> {
    auth::text(&r.title, 4, 160, "Tên khóa học")?;
    auth::text(&r.description, 10, 10000, "Mô tả")?;
    auth::text(&r.category, 2, 60, "Danh mục")?;
    auth::text(&r.level, 2, 50, "Cấp độ")?;
    if !(1..=100).contains(&r.pass_score) {
        return Err(ApiError::bad("Ngưỡng đạt phải từ 1 đến 100."));
    }
    if !(0..=1_000_000).contains(&r.price_tokens) {
        return Err(ApiError::bad("Học phí token phải từ 0 đến 1.000.000 EDU."));
    }
    Ok(())
}
pub async fn create(
    State(s): State<AppState>,
    u: User,
    Json(r): Json<CourseInput>,
) -> Result<Json<Value>> {
    auth::manager(&u)?;
    validate_course(&r)?;
    let id = Uuid::new_v4();
    sqlx::query("INSERT INTO courses(id,instructor_id,title,description,category,level,pass_score,price_tokens) VALUES($1,$2,$3,$4,$5,$6,$7,$8)").bind(id).bind(u.id).bind(r.title.trim()).bind(r.description.trim()).bind(r.category.trim()).bind(r.level.trim()).bind(r.pass_score).bind(r.price_tokens).execute(&s.db).await?;
    Ok(Json(json!({"id":id})))
}
pub async fn update(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<CourseInput>,
) -> Result<Json<Value>> {
    owns(&s, &u, id).await?;
    validate_course(&r)?;
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, id).await?;
    sqlx::query(
        "UPDATE courses SET title=$2,description=$3,category=$4,level=$5,pass_score=$6,price_tokens=$7 WHERE id=$1",
    )
    .bind(id)
    .bind(r.title.trim())
    .bind(r.description.trim())
    .bind(r.category.trim())
    .bind(r.level.trim())
    .bind(r.pass_score)
    .bind(r.price_tokens)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
#[derive(Deserialize)]
pub struct PriceInput {
    pub price_tokens: i64,
}
pub async fn update_price(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<PriceInput>,
) -> Result<Json<Value>> {
    owns(&s, &u, id).await?;
    if !(0..=1_000_000).contains(&r.price_tokens) {
        return Err(ApiError::bad("Học phí token phải từ 0 đến 1.000.000 EDU."));
    }
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT id FROM courses WHERE id=$1 FOR UPDATE")
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
    sqlx::query("UPDATE courses SET price_tokens=$2 WHERE id=$1")
        .bind(id)
        .bind(r.price_tokens)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'course.price_updated',$2,$3)")
        .bind(u.id)
        .bind(id)
        .bind(json!({"price_tokens":r.price_tokens}))
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
#[derive(Deserialize)]
pub struct Publish {
    pub published: bool,
}
pub async fn publish(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<Publish>,
) -> Result<Json<Value>> {
    owns(&s, &u, id).await?;
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT id FROM courses WHERE id=$1 FOR UPDATE")
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
    if r.published {
        let valid:bool=sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM lessons WHERE course_id=$1) AND EXISTS(SELECT 1 FROM questions WHERE course_id=$1)").bind(id).fetch_one(&mut *tx).await?;
        if !valid {
            return Err(ApiError::bad(
                "Cần ít nhất một bài học và một câu hỏi trước khi xuất bản.",
            ));
        }
    }
    sqlx::query("UPDATE courses SET published=$2 WHERE id=$1")
        .bind(id)
        .bind(r.published)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'course.published',$2,$3)").bind(u.id).bind(id).bind(json!({"published":r.published})).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
#[derive(Deserialize)]
pub struct LessonInput {
    pub title: String,
    pub content: String,
    pub video_url: Option<String>,
    pub position: i32,
}
fn validate_lesson(r: &LessonInput) -> Result<()> {
    auth::text(&r.title, 2, 160, "Tên bài học")?;
    auth::text(&r.content, 10, 50000, "Nội dung")?;
    if r.position < 1 || r.position > 10000 {
        return Err(ApiError::bad("Thứ tự bài học không hợp lệ."));
    }
    if let Some(url) = r.video_url.as_ref().filter(|s| !s.is_empty()) {
        let parsed =
            reqwest::Url::parse(url).map_err(|_| ApiError::bad("URL video không hợp lệ."))?;
        if parsed.scheme() != "https" || url.len() > 2000 {
            return Err(ApiError::bad("Video phải là liên kết HTTPS."));
        }
    }
    Ok(())
}
pub async fn add_lesson(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<LessonInput>,
) -> Result<Json<Value>> {
    owns(&s, &u, id).await?;
    validate_lesson(&r)?;
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, id).await?;
    let lid = Uuid::new_v4();
    sqlx::query("INSERT INTO lessons(id,course_id,title,content,video_url,position) VALUES($1,$2,$3,$4,$5,$6)").bind(lid).bind(id).bind(r.title.trim()).bind(r.content).bind(r.video_url.filter(|v|!v.is_empty())).bind(r.position).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(json!({"id":lid})))
}
pub async fn edit_lesson(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<LessonInput>,
) -> Result<Json<Value>> {
    let cid: Uuid = sqlx::query_scalar("SELECT course_id FROM lessons WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    owns(&s, &u, cid).await?;
    validate_lesson(&r)?;
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, cid).await?;
    sqlx::query("UPDATE lessons SET title=$2,content=$3,video_url=$4,position=$5 WHERE id=$1")
        .bind(id)
        .bind(r.title.trim())
        .bind(r.content)
        .bind(r.video_url.filter(|v| !v.is_empty()))
        .bind(r.position)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
pub async fn delete_lesson(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let cid: Uuid = sqlx::query_scalar("SELECT course_id FROM lessons WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    owns(&s, &u, cid).await?;
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, cid).await?;
    sqlx::query("DELETE FROM lessons WHERE id=$1")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
#[derive(Deserialize)]
pub struct QuestionInput {
    pub prompt: String,
    pub options: Vec<String>,
    pub correct_index: i32,
}
fn validate_question(r: &QuestionInput) -> Result<()> {
    auth::text(&r.prompt, 4, 2000, "Câu hỏi")?;
    if !(2..=6).contains(&r.options.len())
        || r.correct_index < 0
        || r.correct_index as usize >= r.options.len()
    {
        return Err(ApiError::bad("Cần 2–6 đáp án và một đáp án đúng hợp lệ."));
    }
    for o in &r.options {
        auth::text(o, 1, 1000, "Đáp án")?;
    }
    Ok(())
}
pub async fn questions(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    owns(&s, &u, id).await?;
    let rows: Vec<Value> =
        sqlx::query_scalar("SELECT row_to_json(q) FROM questions q WHERE course_id=$1 ORDER BY id")
            .bind(id)
            .fetch_all(&s.db)
            .await?;
    Ok(Json(json!(rows)))
}
pub async fn add_question(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<QuestionInput>,
) -> Result<Json<Value>> {
    owns(&s, &u, id).await?;
    validate_question(&r)?;
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, id).await?;
    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM questions WHERE course_id=$1")
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
    if count >= 100 {
        return Err(ApiError::bad("Tối đa 100 câu hỏi mỗi bài kiểm tra."));
    }
    let qid = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO questions(id,course_id,prompt,options,correct_index) VALUES($1,$2,$3,$4,$5)",
    )
    .bind(qid)
    .bind(id)
    .bind(r.prompt.trim())
    .bind(json!(r.options))
    .bind(r.correct_index)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"id":qid})))
}
pub async fn edit_question(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<QuestionInput>,
) -> Result<Json<Value>> {
    let cid: Uuid = sqlx::query_scalar("SELECT course_id FROM questions WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    owns(&s, &u, cid).await?;
    validate_question(&r)?;
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, cid).await?;
    sqlx::query("UPDATE questions SET prompt=$2,options=$3,correct_index=$4 WHERE id=$1")
        .bind(id)
        .bind(r.prompt.trim())
        .bind(json!(r.options))
        .bind(r.correct_index)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
pub async fn delete_question(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let cid: Uuid = sqlx::query_scalar("SELECT course_id FROM questions WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    owns(&s, &u, cid).await?;
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, cid).await?;
    sqlx::query("DELETE FROM questions WHERE id=$1")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
pub async fn overview(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let admin = u.role == "admin";
    let data:Value=sqlx::query_scalar("SELECT json_build_object('courses',(SELECT count(*) FROM courses WHERE $1 OR instructor_id=$2),'students',(SELECT count(DISTINCT e.user_id) FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE $1 OR c.instructor_id=$2),'certificates',(SELECT count(*) FROM certificates ce JOIN courses c ON c.id=ce.course_id WHERE $1 OR c.instructor_id=$2),'pending',(SELECT count(*) FROM certificates ce JOIN courses c ON c.id=ce.course_id WHERE ($1 OR c.instructor_id=$2) AND ce.status IN ('queued','submitted','revocation_pending')))").bind(admin).bind(u.id).fetch_one(&s.db).await?;
    Ok(Json(data))
}
