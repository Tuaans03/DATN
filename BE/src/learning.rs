use crate::{
    AppState,
    auth::{self, User},
    chain, courses,
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Path, State},
};
use chrono::{DateTime, Utc};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::HashMap;
use uuid::Uuid;

pub async fn is_enrolled(s: &AppState, uid: Uuid, cid: Uuid) -> Result<()> {
    let yes: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2)",
    )
    .bind(uid)
    .bind(cid)
    .fetch_one(&s.db)
    .await?;
    if yes {
        Ok(())
    } else {
        Err(ApiError::forbidden())
    }
}
pub async fn finished(s: &AppState, uid: Uuid, cid: Uuid) -> Result<bool> {
    Ok(sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM lessons WHERE course_id=$2) AND NOT EXISTS(SELECT 1 FROM lessons l WHERE l.course_id=$2 AND NOT EXISTS(SELECT 1 FROM lesson_progress p WHERE p.user_id=$1 AND p.lesson_id=l.id))").bind(uid).bind(cid).fetch_one(&s.db).await?)
}
#[derive(Deserialize, Default)]
pub struct EnrollmentInput {
    #[serde(default)]
    pub payment_tx_hash: Option<String>,
}
pub async fn enroll(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<EnrollmentInput>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    let (published, price_tokens): (bool, i64) =
        sqlx::query_as("SELECT published,price_tokens FROM courses WHERE id=$1")
            .bind(id)
            .fetch_one(&s.db)
            .await?;
    if !published {
        return Err(ApiError::bad("Khóa học chưa mở ghi danh."));
    }
    let already: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2)",
    )
    .bind(u.id)
    .bind(id)
    .fetch_one(&s.db)
    .await?;
    if already {
        return Ok(Json(json!({"ok":true})));
    }
    let payment = if price_tokens > 0 {
        let payer: String = sqlx::query_scalar("SELECT address FROM user_wallets WHERE user_id=$1")
            .bind(u.id)
            .fetch_optional(&s.db)
            .await?
            .ok_or_else(|| {
                ApiError::bad("Hãy liên kết và ký xác nhận ví trước khi mua khóa học.")
            })?;
        let tx_hash = r
            .payment_tx_hash
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .ok_or_else(|| ApiError::bad("Cần transaction hash thanh toán bằng token EDU."))?;
        let used: bool =
            sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM course_payments WHERE tx_hash=$1)")
                .bind(tx_hash)
                .fetch_one(&s.db)
                .await?;
        if used {
            return Err(ApiError::bad("Giao dịch thanh toán đã được sử dụng."));
        }
        let proof = chain::verify_token_payment(&s, tx_hash, &payer, price_tokens)
            .await
            .map_err(|e| ApiError::bad(format!("Không xác minh được thanh toán EDU: {e}")))?;
        Some(proof)
    } else {
        None
    };
    let mut tx = s.db.begin().await?;
    let published: bool =
        sqlx::query_scalar("SELECT published FROM courses WHERE id=$1 FOR UPDATE")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
    if !published {
        return Err(ApiError::bad("Khóa học chưa mở ghi danh."));
    }
    let already: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2)",
    )
    .bind(u.id)
    .bind(id)
    .fetch_one(&mut *tx)
    .await?;
    if already {
        return Ok(Json(json!({"ok":true})));
    }
    sqlx::query("INSERT INTO enrollments(user_id,course_id) VALUES($1,$2)")
        .bind(u.id)
        .bind(id)
        .execute(&mut *tx)
        .await?;
    if let Some(proof) = &payment {
        sqlx::query("INSERT INTO course_payments(id,user_id,course_id,tx_hash,amount_tokens,token_address,payer_address,block_number) VALUES($1,$2,$3,$4,$5,$6,$7,$8)")
            .bind(Uuid::new_v4())
            .bind(u.id)
            .bind(id)
            .bind(&proof.tx_hash)
            .bind(proof.amount_tokens)
            .bind(&s.config.token)
            .bind(&proof.payer)
            .bind(proof.block_number as i64)
            .execute(&mut *tx)
            .await?;
        sqlx::query("INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'course.paid_enrollment',$2,$3)")
            .bind(u.id)
            .bind(id)
            .bind(json!({"price_tokens":proof.amount_tokens,"tx_hash":proof.tx_hash,"payer":proof.payer}))
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
pub async fn lesson(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let cid: Uuid = sqlx::query_scalar("SELECT course_id FROM lessons WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    if u.role == "student" {
        is_enrolled(&s, u.id, cid).await?;
    } else {
        courses::owns(&s, &u, cid).await?;
    }
    let row: Value = sqlx::query_scalar("SELECT row_to_json(l) FROM lessons l WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    Ok(Json(row))
}
pub async fn complete(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    let cid: Uuid = sqlx::query_scalar("SELECT course_id FROM lessons WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    is_enrolled(&s, u.id, cid).await?;
    sqlx::query(
        "INSERT INTO lesson_progress(user_id,lesson_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
    )
    .bind(u.id)
    .bind(id)
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"ok":true})))
}
pub async fn quiz(State(s): State<AppState>, u: User, Path(id): Path<Uuid>) -> Result<Json<Value>> {
    auth::student(&u)?;
    is_enrolled(&s, u.id, id).await?;
    if !finished(&s, u.id, id).await? {
        return Err(ApiError::bad(
            "Hãy hoàn thành tất cả bài học trước khi làm bài kiểm tra.",
        ));
    }
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT id,prompt,options FROM questions WHERE course_id=$1 ORDER BY id) t").bind(id).fetch_all(&s.db).await?;
    Ok(Json(json!(rows)))
}
#[derive(sqlx::FromRow)]
struct ReviewAttempt {
    id: Uuid,
    score: i32,
    passed: bool,
    snapshot: Value,
    created_at: DateTime<Utc>,
}
pub async fn review(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    is_enrolled(&s, u.id, id).await?;
    let attempt = sqlx::query_as::<_, ReviewAttempt>(
        "SELECT id,score,passed,snapshot,created_at FROM quiz_attempts
         WHERE user_id=$1 AND course_id=$2 ORDER BY created_at DESC LIMIT 1",
    )
    .bind(u.id)
    .bind(id)
    .fetch_optional(&s.db)
    .await?
    .ok_or_else(|| ApiError::bad("Bạn chưa có lượt thi nào."))?;
    let count: i64 =
        sqlx::query_scalar("SELECT count(*) FROM quiz_attempts WHERE user_id=$1 AND course_id=$2")
            .bind(u.id)
            .bind(id)
            .fetch_one(&s.db)
            .await?;
    let attempts_remaining = (5 - count).max(0);
    if !attempt.passed && attempts_remaining > 0 {
        return Err(ApiError::bad(
            "Chỉ xem lại đáp án sau khi đạt hoặc đã dùng hết 5 lượt thi.",
        ));
    }
    let questions = attempt
        .snapshot
        .get("questions")
        .cloned()
        .unwrap_or_else(|| json!([]));
    let pass_score = attempt
        .snapshot
        .get("pass_score")
        .cloned()
        .unwrap_or_else(|| json!(0));
    Ok(Json(json!({
        "attempt_id": attempt.id,
        "score": attempt.score,
        "passed": attempt.passed,
        "pass_score": pass_score,
        "created_at": attempt.created_at,
        "attempts_remaining": attempts_remaining,
        "questions": questions
    })))
}
#[derive(Deserialize)]
pub struct Submission {
    pub answers: HashMap<Uuid, i32>,
}
#[derive(sqlx::FromRow)]
struct Question {
    id: Uuid,
    prompt: String,
    options: Value,
    correct_index: i32,
}
pub fn score(correct: usize, total: usize) -> i32 {
    if total == 0 {
        0
    } else {
        (correct * 100 / total) as i32
    }
}
pub async fn submit(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<Submission>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    is_enrolled(&s, u.id, id).await?;
    if !finished(&s, u.id, id).await? {
        return Err(ApiError::bad("Bạn chưa hoàn thành các bài học."));
    }
    let mut tx = s.db.begin().await?;
    // Serialize attempts for this learner/course, not all learners.
    sqlx::query("SELECT user_id FROM enrollments WHERE user_id=$1 AND course_id=$2 FOR UPDATE")
        .bind(u.id)
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
    let count: i64 =
        sqlx::query_scalar("SELECT count(*) FROM quiz_attempts WHERE user_id=$1 AND course_id=$2")
            .bind(u.id)
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
    if count >= 5 {
        return Err(ApiError::bad("Bạn đã sử dụng hết 5 lượt thi của khóa học."));
    }
    let qs = sqlx::query_as::<_, Question>(
        "SELECT id,prompt,options,correct_index FROM questions WHERE course_id=$1 ORDER BY id",
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;
    if qs.is_empty() || r.answers.len() != qs.len() {
        return Err(ApiError::bad("Cần trả lời đầy đủ các câu hỏi."));
    }
    let mut correct = 0;
    let mut snapshot = Vec::new();
    for q in &qs {
        let a = *r
            .answers
            .get(&q.id)
            .ok_or_else(|| ApiError::bad("Thiếu câu trả lời."))?;
        if a < 0 || a as usize >= q.options.as_array().map_or(0, Vec::len) {
            return Err(ApiError::bad("Đáp án không hợp lệ."));
        }
        if a == q.correct_index {
            correct += 1;
        }
        snapshot.push(json!({"id":q.id,"prompt":q.prompt,"options":q.options,"correct_index":q.correct_index,"selected":a}));
    }
    let threshold: i32 = sqlx::query_scalar("SELECT pass_score FROM courses WHERE id=$1")
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
    let score = score(correct, qs.len());
    let passed = score >= threshold;
    let aid = Uuid::new_v4();
    sqlx::query("INSERT INTO quiz_attempts(id,user_id,course_id,score,passed,snapshot) VALUES($1,$2,$3,$4,$5,$6)").bind(aid).bind(u.id).bind(id).bind(score).bind(passed).bind(json!({"questions":snapshot,"pass_score":threshold})).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(
        json!({"id":aid,"score":score,"passed":passed,"attempts_remaining":4-count}),
    ))
}
pub async fn my_learning(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT c.id,c.title,c.description,c.category,c.level,c.pass_score,c.price_tokens,(SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS total_lessons,(SELECT count(*) FROM lesson_progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.user_id=$1 AND l.course_id=c.id) AS completed_lessons,(SELECT max(score) FROM quiz_attempts WHERE user_id=$1 AND course_id=c.id) AS best_score,(SELECT status FROM certificates WHERE user_id=$1 AND course_id=c.id) AS certificate_status FROM courses c JOIN enrollments e ON e.course_id=c.id WHERE e.user_id=$1 ORDER BY e.created_at DESC) t").bind(u.id).fetch_all(&s.db).await?;
    Ok(Json(json!(rows)))
}
pub async fn students(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    courses::owns(&s, &u, id).await?;
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT u.id,u.name,u.email,e.created_at,(SELECT count(*) FROM lessons WHERE course_id=$1) AS total_lessons,(SELECT count(*) FROM lesson_progress p JOIN lessons l ON l.id=p.lesson_id WHERE l.course_id=$1 AND p.user_id=u.id) AS completed_lessons,(SELECT max(score) FROM quiz_attempts WHERE course_id=$1 AND user_id=u.id) AS best_score,(SELECT status FROM certificates WHERE course_id=$1 AND user_id=u.id) AS certificate_status FROM enrollments e JOIN users u ON u.id=e.user_id WHERE e.course_id=$1 ORDER BY e.created_at DESC LIMIT 500) t").bind(id).fetch_all(&s.db).await?;
    Ok(Json(json!(rows)))
}
#[cfg(test)]
mod tests {
    #[test]
    fn grading() {
        assert_eq!(super::score(2, 3), 66);
        assert_eq!(super::score(0, 0), 0);
        assert_eq!(super::score(4, 4), 100);
    }
}
