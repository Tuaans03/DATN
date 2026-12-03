use crate::{
    AppState,
    auth::{self, User},
    chain, courses,
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::header,
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Utc};
use rand::seq::SliceRandom;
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
    #[serde(default)]
    pub coupon_code: Option<String>,
}
pub async fn enroll(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<EnrollmentInput>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    auth::require_verified(&u)?;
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
    let coupon = match r
        .coupon_code
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        Some(code) => Some(crate::commerce::quote(&s, id, u.id, code).await?),
        None => None,
    };
    let payable = coupon
        .as_ref()
        .map(|c| c.final_price)
        .unwrap_or(price_tokens);
    let original_price = price_tokens;
    let payment = if payable > 0 {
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
        let proof = chain::verify_token_payment(&s, tx_hash, &payer, payable)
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
        sqlx::query("INSERT INTO course_payments(id,user_id,course_id,tx_hash,amount_tokens,token_address,payer_address,block_number,original_price_tokens,discount_tokens,coupon_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)")
            .bind(Uuid::new_v4())
            .bind(u.id)
            .bind(id)
            .bind(&proof.tx_hash)
            .bind(proof.amount_tokens)
            .bind(&s.config.token)
            .bind(&proof.payer)
            .bind(proof.block_number as i64)
            .bind(original_price)
            .bind(coupon.as_ref().map(|c| c.discount).unwrap_or(0))
            .bind(coupon.as_ref().map(|c| c.coupon_id))
            .execute(&mut *tx)
            .await?;
        sqlx::query("INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'course.paid_enrollment',$2,$3)")
            .bind(u.id)
            .bind(id)
            .bind(json!({"price_tokens":proof.amount_tokens,"tx_hash":proof.tx_hash,"payer":proof.payer}))
            .execute(&mut *tx)
            .await?;
    }
    if let Some(quote) = &coupon {
        let updated = sqlx::query(
            "UPDATE coupons SET used_count=used_count+1
             WHERE id=$1 AND active AND (max_uses=0 OR used_count<max_uses)",
        )
        .bind(quote.coupon_id)
        .execute(&mut *tx)
        .await?
        .rows_affected();
        if updated == 0 {
            return Err(ApiError::bad("Mã giảm giá đã hết lượt sử dụng."));
        }
        sqlx::query(
            "INSERT INTO coupon_redemptions(id,coupon_id,user_id,course_id,payment_tx_hash)
             VALUES($1,$2,$3,$4,$5)",
        )
        .bind(Uuid::new_v4())
        .bind(quote.coupon_id)
        .bind(u.id)
        .bind(id)
        .bind(payment.as_ref().map(|p| p.tx_hash.clone()))
        .execute(&mut *tx)
        .await?;
        sqlx::query("INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'course.coupon_redeemed',$2,$3)")
            .bind(u.id)
            .bind(id)
            .bind(json!({"coupon_id":quote.coupon_id,"discount":quote.discount,"final_price":quote.final_price}))
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    crate::badges::evaluate(&s, u.id).await;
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
    crate::badges::evaluate(&s, u.id).await;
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
    let count: i64 =
        sqlx::query_scalar("SELECT count(*) FROM quiz_attempts WHERE user_id=$1 AND course_id=$2")
            .bind(u.id)
            .bind(id)
            .fetch_one(&s.db)
            .await?;
    if count >= 5 {
        return Err(ApiError::bad("Bạn đã sử dụng hết 5 lượt thi của khóa học."));
    }
    // Resume an active session instead of re-randomising on refresh.
    let active: Option<(Uuid, Value, Value, Option<DateTime<Utc>>)> = sqlx::query_as(
        "SELECT id,question_ids,option_orders,expires_at FROM quiz_attempt_sessions
         WHERE user_id=$1 AND course_id=$2 AND status='active'
         ORDER BY started_at DESC LIMIT 1",
    )
    .bind(u.id)
    .bind(id)
    .fetch_optional(&s.db)
    .await?;
    if let Some((session_id, question_ids, option_orders, expires_at)) = active {
        if expires_at.is_none_or(|deadline| deadline > Utc::now()) {
            let questions =
                load_session_questions(&s, &question_ids, &option_orders, false).await?;
            let time_limit: i32 =
                sqlx::query_scalar("SELECT quiz_time_limit_minutes FROM courses WHERE id=$1")
                    .bind(id)
                    .fetch_one(&s.db)
                    .await?;
            return Ok(Json(json!({
                "session_id": session_id,
                "expires_at": expires_at,
                "time_limit_minutes": time_limit,
                "server_now": Utc::now(),
                "questions": questions
            })));
        }
        sqlx::query("UPDATE quiz_attempt_sessions SET status='expired' WHERE id=$1")
            .bind(session_id)
            .execute(&s.db)
            .await?;
    }
    let settings: (i32, i32, bool, bool, i32) = sqlx::query_as(
        "SELECT quiz_question_count,quiz_time_limit_minutes,randomize_questions,randomize_options,pass_score FROM courses WHERE id=$1",
    )
    .bind(id)
    .fetch_one(&s.db)
    .await?;
    let mut all = sqlx::query_as::<_, QuizQuestion>(
        "SELECT id,prompt,options,correct_indices,type,difficulty,topic,explanation FROM questions WHERE course_id=$1 ORDER BY id",
    )
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    if all.is_empty() {
        return Err(ApiError::bad("Khóa học chưa có câu hỏi kiểm tra."));
    }
    let mut question_ids = Vec::with_capacity(all.len());
    let mut option_orders = serde_json::Map::new();
    {
        let mut rng = rand::thread_rng();
        if settings.0 > 0 && (settings.0 as usize) < all.len() {
            if settings.2 {
                all.shuffle(&mut rng);
            }
            all.truncate(settings.0 as usize);
        }
        for question in &all {
            question_ids.push(question.id.to_string());
            let len = question.options.as_array().map(|v| v.len()).unwrap_or(0);
            let mut order: Vec<i32> = (0..len as i32).collect();
            if settings.3 {
                order.shuffle(&mut rng);
            }
            option_orders.insert(question.id.to_string(), json!(order));
        }
    }
    let session_id = Uuid::new_v4();
    let expires_at = if settings.1 > 0 {
        Some(Utc::now() + chrono::Duration::minutes(settings.1 as i64))
    } else {
        None
    };
    let inserted = sqlx::query(
        "INSERT INTO quiz_attempt_sessions(id,user_id,course_id,question_ids,option_orders,expires_at)
         VALUES($1,$2,$3,$4,$5,$6)
         ON CONFLICT DO NOTHING",
    )
    .bind(session_id)
    .bind(u.id)
    .bind(id)
    .bind(json!(&question_ids))
    .bind(Value::Object(option_orders.clone()))
    .bind(expires_at)
    .execute(&s.db)
    .await?;
    if inserted.rows_affected() == 0 {
        // A concurrent request (e.g. React strict mode) already created the active session.
        let (existing_id, existing_ids, existing_orders, existing_expiry): (
            Uuid,
            Value,
            Value,
            Option<DateTime<Utc>>,
        ) = sqlx::query_as(
            "SELECT id,question_ids,option_orders,expires_at FROM quiz_attempt_sessions
                 WHERE user_id=$1 AND course_id=$2 AND status='active' LIMIT 1",
        )
        .bind(u.id)
        .bind(id)
        .fetch_one(&s.db)
        .await?;
        let questions = load_session_questions(&s, &existing_ids, &existing_orders, false).await?;
        return Ok(Json(json!({
            "session_id": existing_id,
            "expires_at": existing_expiry,
            "time_limit_minutes": settings.1,
            "server_now": Utc::now(),
            "questions": questions
        })));
    }
    let questions = load_session_questions(
        &s,
        &json!(&question_ids),
        &Value::Object(option_orders),
        false,
    )
    .await?;
    Ok(Json(json!({
        "session_id": session_id,
        "expires_at": expires_at,
        "time_limit_minutes": settings.1,
        "server_now": Utc::now(),
        "questions": questions
    })))
}

#[derive(sqlx::FromRow)]
struct QuizQuestion {
    id: Uuid,
    prompt: String,
    options: Value,
    correct_indices: Value,
    #[sqlx(rename = "type")]
    kind: String,
    difficulty: String,
    topic: String,
    explanation: Option<String>,
}

async fn load_session_questions(
    s: &AppState,
    question_ids: &Value,
    option_orders: &Value,
    include_answers: bool,
) -> Result<Vec<Value>> {
    let ids: Vec<Uuid> = question_ids
        .as_array()
        .map(|items| {
            items
                .iter()
                .filter_map(|v| v.as_str().and_then(|id| id.parse().ok()))
                .collect()
        })
        .unwrap_or_default();
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    let rows = sqlx::query_as::<_, QuizQuestion>(
        "SELECT id,prompt,options,correct_indices,type,difficulty,topic,explanation FROM questions WHERE id = ANY($1)",
    )
    .bind(&ids)
    .fetch_all(&s.db)
    .await?;
    let by_id: HashMap<Uuid, QuizQuestion> = rows.into_iter().map(|q| (q.id, q)).collect();
    let mut output = Vec::new();
    for id in ids {
        let Some(q) = by_id.get(&id) else { continue };
        let order: Vec<i32> = option_orders
            .get(id.to_string())
            .and_then(|v| v.as_array())
            .map(|items| {
                items
                    .iter()
                    .filter_map(|v| v.as_i64().map(|n| n as i32))
                    .collect()
            })
            .unwrap_or_else(|| (0..q.options.as_array().map_or(0, Vec::len) as i32).collect());
        let original_options = q.options.as_array().cloned().unwrap_or_default();
        let options: Vec<Value> = order
            .iter()
            .filter_map(|index| original_options.get(*index as usize).cloned())
            .collect();
        let correct_original: Vec<i32> = q
            .correct_indices
            .as_array()
            .map(|items| {
                items
                    .iter()
                    .filter_map(|v| v.as_i64().map(|n| n as i32))
                    .collect()
            })
            .unwrap_or_default();
        let correct_display: Vec<i32> = correct_original
            .iter()
            .filter_map(|original| {
                order
                    .iter()
                    .position(|index| index == original)
                    .map(|p| p as i32)
            })
            .collect();
        let mut item = json!({
            "id": q.id,
            "prompt": q.prompt,
            "options": options,
            "type": q.kind,
            "difficulty": q.difficulty,
            "topic": q.topic
        });
        if include_answers {
            item["correct_indices"] = json!(correct_display);
            item["correct_index"] = json!(correct_display.first().copied().unwrap_or(0));
            item["explanation"] = json!(q.explanation);
        }
        output.push(item);
    }
    Ok(output)
}

#[derive(Deserialize, Default)]
pub struct ReviewQuery {
    pub attempt_id: Option<Uuid>,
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
    Query(q): Query<ReviewQuery>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    is_enrolled(&s, u.id, id).await?;
    let attempt = if let Some(attempt_id) = q.attempt_id {
        sqlx::query_as::<_, ReviewAttempt>(
            "SELECT id,score,passed,snapshot,created_at FROM quiz_attempts
             WHERE id=$1 AND user_id=$2 AND course_id=$3",
        )
        .bind(attempt_id)
        .bind(u.id)
        .bind(id)
        .fetch_optional(&s.db)
        .await?
    } else {
        sqlx::query_as::<_, ReviewAttempt>(
            "SELECT id,score,passed,snapshot,created_at FROM quiz_attempts
             WHERE user_id=$1 AND course_id=$2 ORDER BY created_at DESC LIMIT 1",
        )
        .bind(u.id)
        .bind(id)
        .fetch_optional(&s.db)
        .await?
    }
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
    pub session_id: Option<Uuid>,
    pub answers: HashMap<Uuid, Value>,
}
pub fn score(correct: usize, total: usize) -> i32 {
    if total == 0 {
        0
    } else {
        (correct * 100 / total) as i32
    }
}

fn normalize_selected(value: &Value, len: usize) -> Result<Vec<i32>> {
    let mut selected: Vec<i32> = if let Some(items) = value.as_array() {
        items
            .iter()
            .map(|v| {
                v.as_i64()
                    .map(|n| n as i32)
                    .ok_or_else(|| ApiError::bad("Đáp án không hợp lệ."))
            })
            .collect::<Result<Vec<_>>>()?
    } else if let Some(index) = value.as_i64() {
        vec![index as i32]
    } else {
        return Err(ApiError::bad("Đáp án không hợp lệ."));
    };
    selected.sort_unstable();
    selected.dedup();
    if selected.is_empty() || selected.iter().any(|i| *i < 0 || *i as usize >= len) {
        return Err(ApiError::bad("Đáp án không hợp lệ."));
    }
    Ok(selected)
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
    let session = if let Some(session_id) = r.session_id {
        let row: Option<(Value, Value, String, Option<DateTime<Utc>>, DateTime<Utc>)> =
            sqlx::query_as(
                "SELECT question_ids,option_orders,status,expires_at,started_at
                 FROM quiz_attempt_sessions WHERE id=$1 AND user_id=$2 AND course_id=$3 FOR UPDATE",
            )
            .bind(session_id)
            .bind(u.id)
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?;
        let (ids, orders, status, expires_at, started_at) =
            row.ok_or_else(|| ApiError::bad("Phiên làm bài không hợp lệ."))?;
        if status != "active" {
            return Err(ApiError::bad("Phiên làm bài đã kết thúc."));
        }
        if expires_at.is_some_and(|deadline| deadline < Utc::now()) {
            sqlx::query("UPDATE quiz_attempt_sessions SET status='expired' WHERE id=$1")
                .bind(session_id)
                .execute(&mut *tx)
                .await?;
            return Err(ApiError::bad("Đã hết thời gian làm bài."));
        }
        Some((session_id, ids, orders, expires_at, started_at))
    } else {
        None
    };
    let (question_ids, option_orders, started_at, expires_at) = match &session {
        Some((_, ids, orders, expires, started)) => {
            (ids.clone(), orders.clone(), Some(*started), *expires)
        }
        None => {
            let ids: Vec<Value> = sqlx::query_scalar(
                "SELECT to_json(id) FROM questions WHERE course_id=$1 ORDER BY id",
            )
            .bind(id)
            .fetch_all(&mut *tx)
            .await?;
            (json!(ids), json!({}), None, None)
        }
    };
    let questions = load_session_questions(&s, &question_ids, &option_orders, true).await?;
    if questions.is_empty() {
        return Err(ApiError::bad("Bài kiểm tra chưa có câu hỏi."));
    }
    let mut correct = 0;
    let mut snapshot = Vec::new();
    for question in &questions {
        let qid: Uuid = question["id"]
            .as_str()
            .and_then(|v| v.parse().ok())
            .ok_or_else(|| ApiError::bad("Câu hỏi không hợp lệ."))?;
        let options_len = question["options"].as_array().map_or(0, Vec::len);
        let selected = match r.answers.get(&qid) {
            Some(value) => normalize_selected(value, options_len)?,
            None => Vec::new(),
        };
        let correct_indices: Vec<i32> = question["correct_indices"]
            .as_array()
            .map(|items| {
                items
                    .iter()
                    .filter_map(|v| v.as_i64().map(|n| n as i32))
                    .collect()
            })
            .unwrap_or_default();
        let is_correct = if question["type"] == "multiple" {
            selected == {
                let mut sorted = correct_indices.clone();
                sorted.sort_unstable();
                sorted.dedup();
                sorted
            }
        } else {
            selected.len() == 1 && correct_indices.contains(&selected[0])
        };
        if is_correct {
            correct += 1;
        }
        snapshot.push(json!({
            "id": qid,
            "prompt": question["prompt"],
            "options": question["options"],
            "type": question["type"],
            "difficulty": question["difficulty"],
            "topic": question["topic"],
            "correct_indices": correct_indices,
            "correct_index": correct_indices.first().copied().unwrap_or(0),
            "selected": if question["type"] == "multiple" { json!(selected) } else { json!(selected.first().copied().unwrap_or(-1)) },
            "explanation": question["explanation"]
        }));
    }
    let threshold: i32 = sqlx::query_scalar("SELECT pass_score FROM courses WHERE id=$1")
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
    let scored = score(correct, questions.len());
    let passed = scored >= threshold;
    let aid = Uuid::new_v4();
    let submitted_at = Utc::now();
    let time_spent = started_at.map(|start| (submitted_at - start).num_seconds().max(0) as i32);
    sqlx::query(
        "INSERT INTO quiz_attempts(id,user_id,course_id,score,passed,snapshot,session_id,started_at,submitted_at,time_spent_seconds)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    )
    .bind(aid)
    .bind(u.id)
    .bind(id)
    .bind(scored)
    .bind(passed)
    .bind(json!({"questions":snapshot,"pass_score":threshold,"expires_at":expires_at}))
    .bind(r.session_id)
    .bind(started_at)
    .bind(submitted_at)
    .bind(time_spent)
    .execute(&mut *tx)
    .await?;
    if let Some((session_id, _, _, _, _)) = &session {
        sqlx::query(
            "UPDATE quiz_attempt_sessions SET status='submitted',submitted_at=now(),attempt_id=$2 WHERE id=$1",
        )
        .bind(session_id)
        .bind(aid)
        .execute(&mut *tx)
        .await?;
    }
    tx.commit().await?;
    crate::badges::evaluate(&s, u.id).await;
    Ok(Json(json!({
        "id":aid,
        "score":scored,
        "passed":passed,
        "attempts_remaining": (5 - (count + 1)).max(0)
    })))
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

pub async fn transcript(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::student(&u)?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT c.id,c.title,c.category,c.level,c.pass_score,e.created_at,
            (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS total_lessons,
            (SELECT count(*) FROM lesson_progress p JOIN lessons l ON l.id=p.lesson_id
             WHERE p.user_id=$1 AND l.course_id=c.id) AS completed_lessons,
            (SELECT max(score) FROM quiz_attempts WHERE user_id=$1 AND course_id=c.id) AS best_score,
            (SELECT count(*) FROM quiz_attempts WHERE user_id=$1 AND course_id=c.id) AS attempts,
            (SELECT count(*) FROM assignments a WHERE a.course_id=c.id) AS assignments,
            (SELECT count(*) FROM assignment_submissions sub JOIN assignments a ON a.id=sub.assignment_id
             WHERE a.course_id=c.id AND sub.user_id=$1 AND sub.status='graded') AS assignments_graded,
            (SELECT round(avg(sub.score*100.0/a.max_score),1) FROM assignment_submissions sub
             JOIN assignments a ON a.id=sub.assignment_id
             WHERE a.course_id=c.id AND sub.user_id=$1 AND sub.status='graded') AS assignment_average,
            (SELECT status FROM certificates WHERE user_id=$1 AND course_id=c.id) AS certificate_status
          FROM enrollments e JOIN courses c ON c.id=e.course_id
          WHERE e.user_id=$1 ORDER BY e.created_at DESC
        ) t",
    )
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn gradebook(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    courses::owns(&s, &u, id).await?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT u.id,u.name,u.email,e.created_at,
            (SELECT count(*) FROM lessons l WHERE l.course_id=$1) AS total_lessons,
            (SELECT count(*) FROM lesson_progress p JOIN lessons l ON l.id=p.lesson_id
             WHERE p.user_id=u.id AND l.course_id=$1) AS completed_lessons,
            (SELECT max(score) FROM quiz_attempts WHERE user_id=u.id AND course_id=$1) AS best_score,
            (SELECT count(*) FROM quiz_attempts WHERE user_id=u.id AND course_id=$1) AS attempts,
            (SELECT count(*) FROM assignments a WHERE a.course_id=$1) AS assignments,
            (SELECT count(*) FROM assignment_submissions sub JOIN assignments a ON a.id=sub.assignment_id
             WHERE a.course_id=$1 AND sub.user_id=u.id AND sub.status='graded') AS assignments_graded,
            (SELECT round(avg(sub.score*100.0/a.max_score),1) FROM assignment_submissions sub
             JOIN assignments a ON a.id=sub.assignment_id
             WHERE a.course_id=$1 AND sub.user_id=u.id AND sub.status='graded') AS assignment_average,
            (SELECT status FROM certificates WHERE user_id=u.id AND course_id=$1) AS certificate_status
          FROM enrollments e JOIN users u ON u.id=e.user_id
          WHERE e.course_id=$1 ORDER BY u.name LIMIT 500
        ) t",
    )
    .bind(id)
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn gradebook_csv(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Response> {
    courses::owns(&s, &u, id).await?;
    let rows: Vec<(String, String, i64, i64, Option<i32>, i64, i64, Option<f64>, Option<String>, DateTime<Utc>)> =
        sqlx::query_as(
            "SELECT u.name,u.email,
              (SELECT count(*) FROM lessons l WHERE l.course_id=$1),
              (SELECT count(*) FROM lesson_progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.user_id=u.id AND l.course_id=$1),
              (SELECT max(score) FROM quiz_attempts WHERE user_id=u.id AND course_id=$1),
              (SELECT count(*) FROM assignments a WHERE a.course_id=$1),
              (SELECT count(*) FROM assignment_submissions sub JOIN assignments a ON a.id=sub.assignment_id WHERE a.course_id=$1 AND sub.user_id=u.id AND sub.status='graded'),
              (SELECT avg(sub.score*100.0/a.max_score) FROM assignment_submissions sub JOIN assignments a ON a.id=sub.assignment_id WHERE a.course_id=$1 AND sub.user_id=u.id AND sub.status='graded'),
              (SELECT status FROM certificates WHERE user_id=u.id AND course_id=$1),
              e.created_at
             FROM enrollments e JOIN users u ON u.id=e.user_id
             WHERE e.course_id=$1 ORDER BY u.name LIMIT 5000",
        )
        .bind(id)
        .fetch_all(&s.db)
        .await?;
    let mut csv = String::from(
        "name,email,total_lessons,completed_lessons,best_quiz,assignments,assignments_graded,assignment_average,certificate_status,enrolled_at\n",
    );
    for row in rows {
        csv.push_str(&format!(
            "\"{}\",\"{}\",{},{},{},{},{},{},\"{}\",\"{}\"\n",
            row.0.replace('"', "\"\""),
            row.1,
            row.2,
            row.3,
            row.4.map(|v| v.to_string()).unwrap_or_default(),
            row.5,
            row.6,
            row.7.map(|v| format!("{v:.1}")).unwrap_or_default(),
            row.8.unwrap_or_default(),
            row.9.to_rfc3339()
        ));
    }
    Ok((
        [
            (header::CONTENT_TYPE, "text/csv; charset=utf-8"),
            (
                header::CONTENT_DISPOSITION,
                "attachment; filename=\"edubchain-gradebook.csv\"",
            ),
        ],
        csv,
    )
        .into_response())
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
