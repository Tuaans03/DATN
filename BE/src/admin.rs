use crate::{
    AppState,
    auth::{self, User},
    certificates,
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Multipart, Path, State},
};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

#[derive(Deserialize)]
pub struct CategoryInput {
    pub name: String,
    pub description: Option<String>,
    pub position: Option<i32>,
}

pub async fn categories(State(s): State<AppState>) -> Result<Json<Value>> {
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT name,description,position,created_at,
                 (SELECT count(*) FROM courses c WHERE c.category=categories.name) AS course_count
          FROM categories ORDER BY position,name
        ) t",
    )
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn create_category(
    State(s): State<AppState>,
    u: User,
    Json(r): Json<CategoryInput>,
) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let name = auth::text(&r.name, 2, 60, "Tên danh mục")?;
    let description = r
        .description
        .as_deref()
        .map(str::trim)
        .unwrap_or("")
        .chars()
        .take(500)
        .collect::<String>();
    sqlx::query(
        "INSERT INTO categories(name,description,position) VALUES($1,$2,$3)
         ON CONFLICT(name) DO UPDATE SET description=EXCLUDED.description,position=EXCLUDED.position",
    )
    .bind(&name)
    .bind(description)
    .bind(r.position.unwrap_or(0))
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn update_category(
    State(s): State<AppState>,
    u: User,
    Path(name): Path<String>,
    Json(r): Json<CategoryInput>,
) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let new_name = auth::text(&r.name, 2, 60, "Tên danh mục")?;
    let description = r
        .description
        .as_deref()
        .map(str::trim)
        .unwrap_or("")
        .chars()
        .take(500)
        .collect::<String>();
    let mut tx = s.db.begin().await?;
    let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM categories WHERE name=$1)")
        .bind(&name)
        .fetch_one(&mut *tx)
        .await?;
    if !exists {
        return Err(ApiError::not_found());
    }
    sqlx::query("UPDATE categories SET name=$2,description=$3,position=$4 WHERE name=$1")
        .bind(&name)
        .bind(&new_name)
        .bind(description)
        .bind(r.position.unwrap_or(0))
        .execute(&mut *tx)
        .await?;
    if name != new_name {
        sqlx::query("UPDATE courses SET category=$2 WHERE category=$1")
            .bind(&name)
            .bind(&new_name)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn delete_category(
    State(s): State<AppState>,
    u: User,
    Path(name): Path<String>,
) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let used: i64 = sqlx::query_scalar("SELECT count(*) FROM courses WHERE category=$1")
        .bind(&name)
        .fetch_one(&s.db)
        .await?;
    if used > 0 {
        return Err(ApiError::bad("Danh mục đang được khóa học sử dụng."));
    }
    sqlx::query("DELETE FROM categories WHERE name=$1")
        .bind(&name)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

#[derive(Deserialize)]
pub struct ReviewInput {
    pub approve: bool,
    pub note: Option<String>,
}

pub async fn pending_courses(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT c.id,c.title,c.description,c.category,c.level,c.approval_status,c.created_at,
                 u.name AS instructor_name,u.email AS instructor_email
          FROM courses c JOIN users u ON u.id=c.instructor_id
          WHERE c.approval_status='pending' ORDER BY c.created_at
        ) t",
    )
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn review_course(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<ReviewInput>,
) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let note = r
        .note
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| auth::text(v, 0, 2000, "Ghi chú duyệt"))
        .transpose()?;
    let mut tx = s.db.begin().await?;
    let instructor_id: Uuid =
        sqlx::query_scalar("SELECT instructor_id FROM courses WHERE id=$1 FOR UPDATE")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
    if r.approve {
        let valid: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM lessons WHERE course_id=$1) AND EXISTS(SELECT 1 FROM questions WHERE course_id=$1)",
        )
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
        if !valid {
            return Err(ApiError::bad(
                "Khóa học cần bài học và câu hỏi trước khi duyệt.",
            ));
        }
        sqlx::query(
            "UPDATE courses SET published=true,approval_status='approved',review_note=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$1",
        )
        .bind(id)
        .bind(&note)
        .bind(u.id)
        .execute(&mut *tx)
        .await?;
    } else {
        sqlx::query(
            "UPDATE courses SET published=false,approval_status='rejected',review_note=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$1",
        )
        .bind(id)
        .bind(&note)
        .bind(u.id)
        .execute(&mut *tx)
        .await?;
    }
    sqlx::query(
        "INSERT INTO notifications(id,user_id,kind,title,body,link) VALUES($1,$2,'course_review',$3,$4,$5)",
    )
    .bind(Uuid::new_v4())
    .bind(instructor_id)
    .bind(if r.approve {
        "Khóa học đã được duyệt"
    } else {
        "Khóa học bị từ chối"
    })
    .bind(note.as_deref().unwrap_or(if r.approve {
        "Khóa học đã được xuất bản."
    } else {
        "Hãy xem lại nội dung và gửi duyệt lại."
    }))
    .bind(format!("/manage/courses/{id}"))
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'course.reviewed',$2,$3)",
    )
    .bind(u.id)
    .bind(id)
    .bind(json!({"approve":r.approve,"note":note}))
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}

#[derive(Deserialize)]
pub struct SystemAnnouncementInput {
    pub title: String,
    pub body: String,
    pub audience: Option<String>,
}

pub async fn system_announcements(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT a.id,a.title,a.body,a.audience,a.active,a.created_at,u.name AS author_name
          FROM system_announcements a JOIN users u ON u.id=a.author_id
          ORDER BY a.created_at DESC
        ) t",
    )
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn create_system_announcement(
    State(s): State<AppState>,
    u: User,
    Json(r): Json<SystemAnnouncementInput>,
) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let title = auth::text(&r.title, 4, 200, "Tiêu đề")?;
    let body = auth::text(&r.body, 10, 5000, "Nội dung")?;
    let audience = r.audience.unwrap_or_else(|| "all".into());
    if !["all", "student", "instructor"].contains(&audience.as_str()) {
        return Err(ApiError::bad("Đối tượng nhận thông báo không hợp lệ."));
    }
    let id = Uuid::new_v4();
    let mut tx = s.db.begin().await?;
    sqlx::query(
        "INSERT INTO system_announcements(id,author_id,title,body,audience) VALUES($1,$2,$3,$4,$5)",
    )
    .bind(id)
    .bind(u.id)
    .bind(&title)
    .bind(&body)
    .bind(&audience)
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "INSERT INTO notifications(id,user_id,kind,title,body,link)
         SELECT gen_random_uuid(),id,'system_announcement',$2,$3,'/notifications'
         FROM users WHERE active AND ($1='all' OR role=$1)",
    )
    .bind(&audience)
    .bind(&title)
    .bind(&body)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"id":id})))
}

pub async fn toggle_system_announcement(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    auth::admin(&u)?;
    sqlx::query("UPDATE system_announcements SET active=NOT active WHERE id=$1")
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

#[derive(Deserialize)]
struct BatchRow {
    email: String,
    course_id: String,
}

pub async fn batch_certificates(
    State(s): State<AppState>,
    u: User,
    mut multipart: Multipart,
) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let mut content = None;
    let mut filename = "batch.csv".to_string();
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|_| ApiError::bad("Dữ liệu CSV không hợp lệ."))?
    {
        if field.name() == Some("file") {
            filename = field.file_name().unwrap_or("batch.csv").to_owned();
            let bytes = field
                .bytes()
                .await
                .map_err(|_| ApiError::bad("Không đọc được tệp CSV."))?;
            if bytes.len() > 1_000_000 {
                return Err(ApiError::bad("CSV vượt quá 1 MB."));
            }
            content = Some(String::from_utf8_lossy(&bytes).to_string());
            break;
        }
    }
    let content = content.ok_or_else(|| ApiError::bad("Hãy chọn tệp CSV."))?;
    let mut reader = csv::Reader::from_reader(content.as_bytes());
    let mut results = Vec::new();
    let mut success = 0i32;
    let mut failed = 0i32;
    for row in reader.deserialize::<BatchRow>().take(500) {
        let row = match row {
            Ok(row) => row,
            Err(error) => {
                failed += 1;
                results.push(json!({"email":"","error":error.to_string()}));
                continue;
            }
        };
        let course_id = row.course_id.trim().parse::<Uuid>();
        let course_id = match course_id {
            Ok(value) => value,
            Err(_) => {
                failed += 1;
                results.push(json!({"email":row.email,"error":"course_id không hợp lệ"}));
                continue;
            }
        };
        let learner: Option<Uuid> =
            sqlx::query_scalar("SELECT id FROM users WHERE email=$1 AND active")
                .bind(row.email.trim().to_lowercase())
                .fetch_optional(&s.db)
                .await?;
        let Some(learner_id) = learner else {
            failed += 1;
            results.push(json!({"email":row.email,"error":"Không tìm thấy người học"}));
            continue;
        };
        match certificates::issue_for_learner(&s, learner_id, course_id, Some(u.id)).await {
            Ok(certificate_id) => {
                success += 1;
                results.push(json!({
                    "email":row.email,"course_id":course_id,"certificate_id":certificate_id,"ok":true
                }));
            }
            Err(error) => {
                failed += 1;
                results.push(json!({"email":row.email,"course_id":course_id,"error":error.1}));
            }
        }
    }
    let batch_id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO certificate_batches(id,created_by,filename,total,success,failed,result)
         VALUES($1,$2,$3,$4,$5,$6,$7)",
    )
    .bind(batch_id)
    .bind(u.id)
    .bind(&filename)
    .bind(success + failed)
    .bind(success)
    .bind(failed)
    .bind(json!(&results))
    .execute(&s.db)
    .await?;
    Ok(Json(json!({
        "id":batch_id,"total":success+failed,"success":success,"failed":failed,"items":results
    })))
}

pub async fn batches(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT b.id,b.filename,b.total,b.success,b.failed,b.result,b.created_at,u.name AS created_by_name
          FROM certificate_batches b JOIN users u ON u.id=b.created_by
          ORDER BY b.created_at DESC LIMIT 50
        ) t",
    )
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}
