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
    let mut rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT c.id,c.title,c.description,c.category,c.level,c.published,c.approval_status,c.review_note,c.cover_key,c.cover_url,c.pass_score,c.price_tokens,c.quiz_question_count,c.quiz_time_limit_minutes,c.randomize_questions,c.randomize_options,c.require_assignments,c.instructor_id,u.name AS instructor_name,(SELECT count(*) FROM lessons WHERE course_id=c.id) AS lesson_count,(SELECT count(*) FROM enrollments WHERE course_id=c.id) AS student_count,(SELECT round(avg(rating)::numeric,1) FROM course_reviews cr WHERE cr.course_id=c.id) AS rating_average,(SELECT count(*) FROM course_reviews cr WHERE cr.course_id=c.id) AS rating_count FROM courses c JOIN users u ON u.id=c.instructor_id WHERE (CASE WHEN $1 THEN ($2 OR c.instructor_id=$3) ELSE c.published END) AND (c.title ILIKE '%'||$4||'%' OR c.category ILIKE '%'||$4||'%') ORDER BY c.created_at DESC LIMIT 200) t").bind(managing).bind(admin).bind(uid).bind(search).fetch_all(&s.db).await?;
    for course in &mut rows {
        if course["cover_url"].is_null() {
            if let Some(key) = course["cover_key"].as_str() {
                if !key.is_empty() {
                    if let Ok(url) = s.storage.presign_get(key, 3600).await {
                        course["cover_url"] = json!(url);
                    }
                }
            }
        }
    }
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
    let lessons:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT l.id,l.title,l.position,l.section_id,EXISTS(SELECT 1 FROM lesson_progress p WHERE p.lesson_id=l.id AND p.user_id=$2) AS completed FROM lessons l WHERE l.course_id=$1 ORDER BY l.position) t").bind(id).bind(uid).fetch_all(&s.db).await?;
    let sections:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT sec.id,sec.title,sec.position,(SELECT count(*) FROM lessons l WHERE l.section_id=sec.id) AS lesson_count FROM course_sections sec WHERE sec.course_id=$1 ORDER BY sec.position) t").bind(id).fetch_all(&s.db).await?;
    let attempts:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT id,score,passed,created_at FROM quiz_attempts WHERE course_id=$1 AND user_id=$2 ORDER BY created_at DESC) t").bind(id).bind(uid).fetch_all(&s.db).await?;
    let certificate:Option<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT id,status,tx_hash,revoke_tx_hash,recipient_address,chain_key AS token_id_hex FROM certificates WHERE course_id=$1 AND user_id=$2) t").bind(id).bind(uid).fetch_optional(&s.db).await?;
    let mut course = course;
    if let Some(key) = course.get("cover_key").and_then(|v| v.as_str()) {
        if !key.is_empty() {
            if let Ok(url) = s.storage.presign_get(key, 3600).await {
                course["cover_url"] = json!(url);
            }
        }
    }
    let assignments: i64 =
        sqlx::query_scalar("SELECT count(*) FROM assignments WHERE course_id=$1")
            .bind(id)
            .fetch_one(&s.db)
            .await?;
    Ok(Json(
        json!({"course":course,"lessons":lessons,"sections":sections,"assignments_count":assignments,"enrolled":enrolled,"can_manage":can_manage,"wishlisted":wishlisted,"attempts":attempts,"certificate":certificate}),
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
    #[serde(default)]
    pub quiz_question_count: i32,
    #[serde(default)]
    pub quiz_time_limit_minutes: i32,
    #[serde(default)]
    pub randomize_questions: bool,
    #[serde(default)]
    pub randomize_options: bool,
    #[serde(default)]
    pub require_assignments: bool,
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
    if !(0..=100).contains(&r.quiz_question_count) {
        return Err(ApiError::bad("Số câu hỏi mỗi lượt phải từ 0 đến 100."));
    }
    if !(0..=600).contains(&r.quiz_time_limit_minutes) {
        return Err(ApiError::bad("Thời gian làm bài phải từ 0 đến 600 phút."));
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
    let mut tx = s.db.begin().await?;
    sqlx::query("INSERT INTO courses(id,instructor_id,title,description,category,level,pass_score,price_tokens,quiz_question_count,quiz_time_limit_minutes,randomize_questions,randomize_options,require_assignments,approval_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'draft')").bind(id).bind(u.id).bind(r.title.trim()).bind(r.description.trim()).bind(r.category.trim()).bind(r.level.trim()).bind(r.pass_score).bind(r.price_tokens).bind(r.quiz_question_count).bind(r.quiz_time_limit_minutes).bind(r.randomize_questions).bind(r.randomize_options).bind(r.require_assignments).execute(&mut *tx).await?;
    sqlx::query("INSERT INTO course_sections(id,course_id,title,position) VALUES($1,$2,'Nội dung khóa học',1)")
        .bind(Uuid::new_v4())
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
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
        "UPDATE courses SET title=$2,description=$3,category=$4,level=$5,pass_score=$6,price_tokens=$7,quiz_question_count=$8,quiz_time_limit_minutes=$9,randomize_questions=$10,randomize_options=$11,require_assignments=$12 WHERE id=$1",
    )
    .bind(id)
    .bind(r.title.trim())
    .bind(r.description.trim())
    .bind(r.category.trim())
    .bind(r.level.trim())
    .bind(r.pass_score)
    .bind(r.price_tokens)
    .bind(r.quiz_question_count)
    .bind(r.quiz_time_limit_minutes)
    .bind(r.randomize_questions)
    .bind(r.randomize_options)
    .bind(r.require_assignments)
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
    let admin = u.role == "admin";
    if r.published && !admin {
        sqlx::query("UPDATE courses SET published=false,approval_status='pending',review_note=NULL WHERE id=$1")
            .bind(id)
            .execute(&mut *tx)
            .await?;
    } else if r.published {
        sqlx::query("UPDATE courses SET published=true,approval_status='approved',reviewed_by=$2,reviewed_at=now(),review_note=NULL WHERE id=$1")
            .bind(id)
            .bind(u.id)
            .execute(&mut *tx)
            .await?;
    } else {
        sqlx::query("UPDATE courses SET published=false,approval_status='draft' WHERE id=$1")
            .bind(id)
            .execute(&mut *tx)
            .await?;
    }
    sqlx::query("INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'course.publish_requested',$2,$3)").bind(u.id).bind(id).bind(json!({"published":r.published,"approval":"pending"})).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true,"pending":r.published && !admin})))
}
#[derive(Deserialize)]
pub struct LessonInput {
    pub title: String,
    pub content: String,
    pub video_url: Option<String>,
    pub position: i32,
    pub section_id: Option<Uuid>,
}
async fn section_belongs(s: &AppState, course_id: Uuid, section_id: Uuid) -> Result<()> {
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM course_sections WHERE id=$1 AND course_id=$2)",
    )
    .bind(section_id)
    .bind(course_id)
    .fetch_one(&s.db)
    .await?;
    if exists {
        Ok(())
    } else {
        Err(ApiError::bad("Chương học không thuộc khóa học này."))
    }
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
    let section_id = match r.section_id {
        Some(section_id) => {
            section_belongs(&s, id, section_id).await?;
            Some(section_id)
        }
        None => {
            sqlx::query_scalar::<_, Uuid>(
                "SELECT id FROM course_sections WHERE course_id=$1 ORDER BY position LIMIT 1",
            )
            .bind(id)
            .fetch_optional(&s.db)
            .await?
        }
    };
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, id).await?;
    let lid = Uuid::new_v4();
    sqlx::query("INSERT INTO lessons(id,course_id,section_id,title,content,video_url,position) VALUES($1,$2,$3,$4,$5,$6,$7)").bind(lid).bind(id).bind(section_id).bind(r.title.trim()).bind(r.content).bind(r.video_url.filter(|v|!v.is_empty())).bind(r.position).execute(&mut *tx).await?;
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
    if let Some(section_id) = r.section_id {
        section_belongs(&s, cid, section_id).await?;
    }
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, cid).await?;
    sqlx::query("UPDATE lessons SET title=$2,content=$3,video_url=$4,position=$5,section_id=COALESCE($6,section_id) WHERE id=$1")
        .bind(id)
        .bind(r.title.trim())
        .bind(r.content)
        .bind(r.video_url.filter(|v| !v.is_empty()))
        .bind(r.position)
        .bind(r.section_id)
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
    #[serde(default)]
    pub options: Vec<String>,
    pub correct_index: Option<i32>,
    #[serde(default)]
    pub correct_indices: Option<Vec<i32>>,
    #[serde(rename = "type")]
    pub kind: Option<String>,
    pub difficulty: Option<String>,
    pub topic: Option<String>,
    pub explanation: Option<String>,
}
struct ValidQuestion {
    options: Vec<String>,
    correct: Vec<i32>,
    kind: String,
    difficulty: String,
    topic: String,
    explanation: Option<String>,
}
fn validate_question(r: &QuestionInput) -> Result<ValidQuestion> {
    auth::text(&r.prompt, 4, 2000, "Câu hỏi")?;
    let kind = r.kind.clone().unwrap_or_else(|| "single".into());
    if !["single", "multiple", "true_false"].contains(&kind.as_str()) {
        return Err(ApiError::bad("Loại câu hỏi không hợp lệ."));
    }
    let difficulty = r.difficulty.clone().unwrap_or_else(|| "medium".into());
    if !["easy", "medium", "hard"].contains(&difficulty.as_str()) {
        return Err(ApiError::bad("Độ khó không hợp lệ."));
    }
    let topic = r.topic.clone().unwrap_or_else(|| "Chung".into());
    let topic = auth::text(&topic, 1, 80, "Chủ đề")?;
    let explanation = r
        .explanation
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| auth::text(v, 0, 2000, "Giải thích"))
        .transpose()?;
    let options: Vec<String> = if kind == "true_false" && r.options.is_empty() {
        vec!["Đúng".into(), "Sai".into()]
    } else {
        r.options.clone()
    };
    if !(2..=6).contains(&options.len()) {
        return Err(ApiError::bad("Cần 2–6 đáp án."));
    }
    for option in &options {
        auth::text(option, 1, 1000, "Đáp án")?;
    }
    let mut correct: Vec<i32> = r
        .correct_indices
        .clone()
        .or_else(|| r.correct_index.map(|index| vec![index]))
        .ok_or_else(|| ApiError::bad("Cần chọn đáp án đúng."))?;
    correct.sort_unstable();
    correct.dedup();
    if correct.is_empty()
        || correct
            .iter()
            .any(|i| *i < 0 || *i as usize >= options.len())
    {
        return Err(ApiError::bad("Đáp án đúng không hợp lệ."));
    }
    if kind != "multiple" && correct.len() != 1 {
        return Err(ApiError::bad(
            "Câu hỏi một đáp án chỉ được có một đáp án đúng.",
        ));
    }
    Ok(ValidQuestion {
        options,
        correct,
        kind,
        difficulty,
        topic,
        explanation,
    })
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
    let q = validate_question(&r)?;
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
        "INSERT INTO questions(id,course_id,prompt,options,correct_index,correct_indices,type,difficulty,topic,explanation)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    )
    .bind(qid)
    .bind(id)
    .bind(r.prompt.trim())
    .bind(json!(q.options))
    .bind(q.correct[0])
    .bind(json!(q.correct))
    .bind(&q.kind)
    .bind(&q.difficulty)
    .bind(&q.topic)
    .bind(&q.explanation)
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
    let q = validate_question(&r)?;
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, cid).await?;
    sqlx::query("UPDATE questions SET prompt=$2,options=$3,correct_index=$4,correct_indices=$5,type=$6,difficulty=$7,topic=$8,explanation=$9 WHERE id=$1")
        .bind(id)
        .bind(r.prompt.trim())
        .bind(json!(q.options))
        .bind(q.correct[0])
        .bind(json!(q.correct))
        .bind(&q.kind)
        .bind(&q.difficulty)
        .bind(&q.topic)
        .bind(&q.explanation)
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

pub async fn recommended(State(s): State<AppState>, user: Option<User>) -> Result<Json<Value>> {
    let rows: Vec<Value> = if let Some(user) = user {
        sqlx::query_scalar(
            "WITH interests AS (
               SELECT c.category,count(*) AS weight
               FROM courses c JOIN (
                 SELECT course_id FROM enrollments WHERE user_id=$1
                 UNION ALL
                 SELECT course_id FROM course_wishlist WHERE user_id=$1
               ) x ON x.course_id=c.id
               GROUP BY c.category
             )
             SELECT row_to_json(t) FROM (
               SELECT c.id,c.title,c.description,c.category,c.level,c.price_tokens,c.cover_key,c.cover_url,
                      u.name AS instructor_name,
                      (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count,
                      (SELECT count(*) FROM enrollments e WHERE e.course_id=c.id) AS student_count,
                      (SELECT round(avg(rating)::numeric,1) FROM course_reviews r WHERE r.course_id=c.id) AS rating_average,
                      (SELECT count(*) FROM course_reviews r WHERE r.course_id=c.id) AS rating_count,
                      COALESCE((SELECT weight FROM interests i WHERE i.category=c.category),0) AS interest
               FROM courses c JOIN users u ON u.id=c.instructor_id
               WHERE c.published AND NOT EXISTS(
                 SELECT 1 FROM enrollments e WHERE e.course_id=c.id AND e.user_id=$1
               )
               ORDER BY interest DESC, rating_average DESC NULLS LAST, student_count DESC
               LIMIT 6
             ) t",
        )
        .bind(user.id)
        .fetch_all(&s.db)
        .await?
    } else {
        sqlx::query_scalar(
            "SELECT row_to_json(t) FROM (
               SELECT c.id,c.title,c.description,c.category,c.level,c.price_tokens,c.cover_key,c.cover_url,
                      u.name AS instructor_name,
                      (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count,
                      (SELECT count(*) FROM enrollments e WHERE e.course_id=c.id) AS student_count,
                      (SELECT round(avg(rating)::numeric,1) FROM course_reviews r WHERE r.course_id=c.id) AS rating_average,
                      (SELECT count(*) FROM course_reviews r WHERE r.course_id=c.id) AS rating_count,
                      0 AS interest
               FROM courses c JOIN users u ON u.id=c.instructor_id
               WHERE c.published
               ORDER BY rating_average DESC NULLS LAST, student_count DESC
               LIMIT 6
             ) t",
        )
        .fetch_all(&s.db)
        .await?
    };
    Ok(Json(json!(rows)))
}

#[derive(Deserialize)]
pub struct SectionAssign {
    pub section_id: Option<Uuid>,
}

pub async fn assign_section(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<SectionAssign>,
) -> Result<Json<Value>> {
    let cid: Uuid = sqlx::query_scalar("SELECT course_id FROM lessons WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    owns(&s, &u, cid).await?;
    if let Some(section_id) = r.section_id {
        section_belongs(&s, cid, section_id).await?;
    }
    let mut tx = s.db.begin().await?;
    draft_lock(&mut tx, cid).await?;
    sqlx::query("UPDATE lessons SET section_id=$2 WHERE id=$1")
        .bind(id)
        .bind(r.section_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}

#[derive(Deserialize)]
pub struct CoverInput {
    pub cover_key: Option<String>,
}

pub async fn set_cover(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<CoverInput>,
) -> Result<Json<Value>> {
    owns(&s, &u, id).await?;
    let key = r
        .cover_key
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| {
            if !v.starts_with("cover/") || v.len() > 400 {
                return Err(ApiError::bad("Ảnh bìa không hợp lệ."));
            }
            Ok(v.to_owned())
        })
        .transpose()?;
    sqlx::query("UPDATE courses SET cover_key=$2 WHERE id=$1")
        .bind(id)
        .bind(key)
        .execute(&s.db)
        .await?;
    sqlx::query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'course.cover_updated',$2)",
    )
    .bind(u.id)
    .bind(id)
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"ok":true})))
}
