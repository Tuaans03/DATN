use crate::{AppState, auth::User, error::Result};
use axum::{Json, extract::State};
use chrono::{NaiveDate, Utc};
use serde_json::{Value, json};
use uuid::Uuid;

pub const BADGES: [(&str, &str, &str); 7] = [
    (
        "first-step",
        "Bước đầu tiên",
        "Hoàn thành bài học đầu tiên.",
    ),
    (
        "first-quiz",
        "Vượt qua thử thách",
        "Đạt một bài kiểm tra cuối khóa.",
    ),
    (
        "perfect-score",
        "Điểm tuyệt đối",
        "Đạt 100/100 trong một lượt thi.",
    ),
    (
        "first-certificate",
        "Chứng chỉ đầu tiên",
        "Nhận chứng chỉ NFT đầu tiên.",
    ),
    (
        "five-courses",
        "Nhà học giả",
        "Ghi danh ít nhất 5 khóa học.",
    ),
    (
        "seven-day-streak",
        "Bền bỉ 7 ngày",
        "Học tập 7 ngày trong 7 ngày gần nhất.",
    ),
    (
        "first-review",
        "Người phản hồi",
        "Viết đánh giá đầu tiên cho khóa học.",
    ),
];

pub async fn award(s: &AppState, user_id: Uuid, slug: &str) {
    let _ = sqlx::query(
        "INSERT INTO user_badges(user_id,badge_slug) VALUES($1,$2) ON CONFLICT DO NOTHING",
    )
    .bind(user_id)
    .bind(slug)
    .execute(&s.db)
    .await;
}

pub async fn evaluate(s: &AppState, user_id: Uuid) {
    let stats: (i64, i64, i64, i64, i64, i64) = sqlx::query_as(
        "SELECT
          (SELECT count(*) FROM lesson_progress WHERE user_id=$1),
          (SELECT count(*) FROM quiz_attempts WHERE user_id=$1 AND passed),
          (SELECT count(*) FROM quiz_attempts WHERE user_id=$1 AND score=100),
          (SELECT count(*) FROM certificates WHERE user_id=$1),
          (SELECT count(*) FROM enrollments WHERE user_id=$1),
          (SELECT count(*) FROM course_reviews WHERE user_id=$1)",
    )
    .bind(user_id)
    .fetch_one(&s.db)
    .await
    .unwrap_or((0, 0, 0, 0, 0, 0));
    if stats.0 >= 1 {
        award(s, user_id, "first-step").await;
    }
    if stats.1 >= 1 {
        award(s, user_id, "first-quiz").await;
    }
    if stats.2 >= 1 {
        award(s, user_id, "perfect-score").await;
    }
    if stats.3 >= 1 {
        award(s, user_id, "first-certificate").await;
    }
    if stats.4 >= 5 {
        award(s, user_id, "five-courses").await;
    }
    if stats.5 >= 1 {
        award(s, user_id, "first-review").await;
    }
    let active_days: i64 = sqlx::query_scalar(
        "SELECT count(DISTINCT (day AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) FROM (
          SELECT completed_at AS day FROM lesson_progress WHERE user_id=$1 AND completed_at>now()-interval '7 days'
          UNION ALL
          SELECT created_at AS day FROM quiz_attempts WHERE user_id=$1 AND created_at>now()-interval '7 days'
        ) t",
    )
    .bind(user_id)
    .fetch_one(&s.db)
    .await
    .unwrap_or(0);
    if active_days >= 7 {
        award(s, user_id, "seven-day-streak").await;
    }
}

pub async fn mine(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    evaluate(&s, u.id).await;
    let earned: Vec<(String, chrono::DateTime<Utc>)> =
        sqlx::query_as("SELECT badge_slug,awarded_at FROM user_badges WHERE user_id=$1")
            .bind(u.id)
            .fetch_all(&s.db)
            .await?;
    let items: Vec<Value> = BADGES
        .iter()
        .map(|(slug, name, description)| {
            let award = earned.iter().find(|(value, _)| value == slug);
            json!({
                "slug": slug, "name": name, "description": description,
                "earned": award.is_some(), "awarded_at": award.map(|(_, at)| at)
            })
        })
        .collect();
    Ok(Json(json!(items)))
}

pub async fn streak(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    let dates: Vec<NaiveDate> = sqlx::query_scalar(
        "SELECT DISTINCT (day AT TIME ZONE 'Asia/Ho_Chi_Minh')::date FROM (
          SELECT completed_at AS day FROM lesson_progress WHERE user_id=$1
          UNION ALL
          SELECT created_at AS day FROM quiz_attempts WHERE user_id=$1
        ) t ORDER BY 1 DESC LIMIT 400",
    )
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    let today = Utc::now()
        .date_naive()
        .checked_sub_days(chrono::Days::new(0))
        .unwrap_or_else(|| Utc::now().date_naive());
    let mut current = 0i32;
    let mut cursor = today;
    for date in &dates {
        if *date == cursor {
            current += 1;
            cursor = cursor.pred_opt().unwrap_or(cursor);
        } else if *date < cursor {
            break;
        }
    }
    let mut longest = 0i32;
    let mut run = 0i32;
    let mut previous: Option<NaiveDate> = None;
    for date in dates.iter().rev() {
        if previous.is_some_and(|p| p.succ_opt() == Some(*date)) {
            run += 1;
        } else {
            run = 1;
        }
        longest = longest.max(run);
        previous = Some(*date);
    }
    Ok(Json(
        json!({"current":current,"longest":longest,"active_days":dates.len()}),
    ))
}
