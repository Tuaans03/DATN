use crate::{
    AppState,
    auth::{self, User},
    chain, courses,
    error::{ApiError, Result},
    learning,
};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::header,
    response::{IntoResponse, Response},
};
use chrono::{DateTime, SecondsFormat, Utc};
use ethers_core::{types::Address, utils::keccak256};
use printpdf::path::PaintMode;
use printpdf::{Color, Mm, PdfDocument, Rect, Rgb};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use uuid::Uuid;

#[derive(sqlx::FromRow, Clone)]
pub struct Certificate {
    pub id: Uuid,
    pub user_id: Uuid,
    pub course_id: Uuid,
    pub course_title: String,
    pub score: i32,
    pub issued_at: DateTime<Utc>,
    pub payload: String,
    pub digest: String,
    pub chain_key: String,
    pub status: String,
    pub tx_hash: Option<String>,
    pub revoke_tx_hash: Option<String>,
    pub block_number: Option<i64>,
    pub chain_id: i64,
    pub contract_address: String,
    pub revoke_reason: Option<String>,
    pub recipient_address: Option<String>,
}
#[derive(Serialize)]
struct Payload<'a> {
    version: u8,
    certificate_id: String,
    learner_ref: String,
    course_id: String,
    course_title: &'a str,
    score: i32,
    issued_at: String,
    chain_id: i64,
    contract_address: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    recipient_address: Option<String>,
}
pub fn canonical(c: &Certificate) -> String {
    let p = Payload {
        version: if c.recipient_address.is_some() { 2 } else { 1 },
        certificate_id: c.id.to_string(),
        learner_ref: auth::token_hash(&format!("{}:{}", c.id, c.user_id)),
        course_id: c.course_id.to_string(),
        course_title: &c.course_title,
        score: c.score,
        issued_at: c.issued_at.to_rfc3339_opts(SecondsFormat::Secs, true),
        chain_id: c.chain_id,
        contract_address: c.contract_address.to_lowercase(),
        recipient_address: c.recipient_address.clone(),
    };
    serde_json::to_string(&p).expect("serializable certificate")
}
pub fn digest(payload: &str) -> String {
    format!("0x{}", hex::encode(keccak256(payload.as_bytes())))
}
pub fn key(id: Uuid) -> String {
    digest(&format!("edu-bchain:certificate:{id}"))
}
pub async fn issue_for_learner(
    s: &AppState,
    learner_id: Uuid,
    course_id: Uuid,
    actor: Option<Uuid>,
) -> Result<Uuid> {
    let address = s.config.contract.parse::<Address>().map_err(|_| {
        ApiError::unavailable(
            "Chưa cấu hình hợp đồng Sepolia. Hãy cấu hình CONTRACT_ADDRESS trước khi cấp chứng chỉ.",
        )
    })?;
    if address == Address::zero() {
        return Err(ApiError::unavailable("Địa chỉ hợp đồng không hợp lệ."));
    }
    let verified: bool =
        sqlx::query_scalar("SELECT email_verified FROM users WHERE id=$1 AND active")
            .bind(learner_id)
            .fetch_optional(&s.db)
            .await?
            .ok_or_else(|| ApiError::bad("Không tìm thấy người học."))?;
    if !verified {
        return Err(ApiError::bad("Người học chưa xác minh email."));
    }
    learning::is_enrolled(s, learner_id, course_id).await?;
    if !learning::finished(s, learner_id, course_id).await? {
        return Err(ApiError::bad("Người học cần hoàn thành tất cả bài học."));
    }
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT id FROM users WHERE id=$1 FOR UPDATE")
        .bind(learner_id)
        .fetch_one(&mut *tx)
        .await?;
    sqlx::query("SELECT user_id FROM enrollments WHERE user_id=$1 AND course_id=$2 FOR UPDATE")
        .bind(learner_id)
        .bind(course_id)
        .fetch_one(&mut *tx)
        .await?;
    if let Some(existing) = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM certificates WHERE user_id=$1 AND course_id=$2",
    )
    .bind(learner_id)
    .bind(course_id)
    .fetch_optional(&mut *tx)
    .await?
    {
        return Ok(existing);
    }
    let recipient: String = sqlx::query_scalar("SELECT address FROM user_wallets WHERE user_id=$1")
        .bind(learner_id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or_else(|| {
            ApiError::bad("Người học chưa liên kết và ký xác nhận ví trước khi nhận chứng chỉ NFT.")
        })?;
    let score: Option<i32> = sqlx::query_scalar(
        "SELECT max(score) FROM quiz_attempts WHERE user_id=$1 AND course_id=$2 AND passed",
    )
    .bind(learner_id)
    .bind(course_id)
    .fetch_one(&mut *tx)
    .await?;
    let score = score.ok_or_else(|| ApiError::bad("Người học chưa đạt bài kiểm tra cuối khóa."))?;
    let (pass_score, require_assignments): (i32, bool) =
        sqlx::query_as("SELECT pass_score,require_assignments FROM courses WHERE id=$1")
            .bind(course_id)
            .fetch_one(&mut *tx)
            .await?;
    if require_assignments {
        let incomplete: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM assignments a
             WHERE a.course_id=$1 AND NOT EXISTS (
               SELECT 1 FROM assignment_submissions sub
               WHERE sub.assignment_id=a.id AND sub.user_id=$2 AND sub.status='graded'
                 AND sub.score >= (a.max_score * $3 / 100)
             )",
        )
        .bind(course_id)
        .bind(learner_id)
        .bind(pass_score)
        .fetch_one(&mut *tx)
        .await?;
        if incomplete > 0 {
            return Err(ApiError::bad(
                "Người học còn bài tập chưa nộp hoặc chưa đạt điểm yêu cầu.",
            ));
        }
    }
    let title: String = sqlx::query_scalar("SELECT title FROM courses WHERE id=$1")
        .bind(course_id)
        .fetch_one(&mut *tx)
        .await?;
    let cid = Uuid::new_v4();
    let now = DateTime::from_timestamp(Utc::now().timestamp(), 0).unwrap();
    let mut c = Certificate {
        id: cid,
        user_id: learner_id,
        course_id,
        course_title: title,
        score,
        issued_at: now,
        payload: String::new(),
        digest: String::new(),
        chain_key: key(cid),
        status: "queued".into(),
        tx_hash: None,
        revoke_tx_hash: None,
        block_number: None,
        chain_id: 11155111,
        contract_address: format!("{address:#x}"),
        revoke_reason: None,
        recipient_address: Some(recipient),
    };
    c.payload = canonical(&c);
    c.digest = digest(&c.payload);
    sqlx::query("INSERT INTO certificates(id,user_id,course_id,course_title,score,issued_at,payload,digest,chain_key,chain_id,contract_address,recipient_address) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)").bind(c.id).bind(c.user_id).bind(c.course_id).bind(&c.course_title).bind(c.score).bind(c.issued_at).bind(&c.payload).bind(&c.digest).bind(&c.chain_key).bind(c.chain_id).bind(&c.contract_address).bind(&c.recipient_address).execute(&mut *tx).await?;
    sqlx::query("INSERT INTO blockchain_jobs(id,certificate_id,kind) VALUES($1,$2,'issue')")
        .bind(Uuid::new_v4())
        .bind(cid)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'certificate.requested',$2)",
    )
    .bind(actor.unwrap_or(learner_id))
    .bind(cid)
    .execute(&mut *tx)
    .await?;
    sqlx::query("INSERT INTO notifications(id,user_id,kind,title,body,link) VALUES($1,$2,'certificate','Đã nhận yêu cầu cấp chứng chỉ','Worker đang ký và gửi giao dịch NFT lên Sepolia. Bạn sẽ nhận thông báo khi giao dịch đủ xác nhận.',$3)")
        .bind(Uuid::new_v4())
        .bind(learner_id)
        .bind(format!("/verify/{cid}"))
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    crate::badges::evaluate(s, learner_id).await;
    Ok(cid)
}

pub async fn request(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    auth::require_verified(&u)?;
    let cid = issue_for_learner(&s, u.id, id, Some(u.id)).await?;
    Ok(Json(json!({"id":cid,"status":"queued"})))
}
pub async fn mine(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT id,course_id,course_title,score,issued_at,status,tx_hash,revoke_tx_hash,chain_id,contract_address,recipient_address,chain_key AS token_id_hex FROM certificates WHERE user_id=$1 ORDER BY issued_at DESC) t").bind(u.id).fetch_all(&s.db).await?;
    Ok(Json(json!(rows)))
}
pub async fn manage(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<auth::PageQuery>,
) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let (page, limit, offset) = q.bounds();
    let admin = u.role == "admin";
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT ce.id,ce.course_title,ce.score,ce.issued_at,ce.status,ce.tx_hash,ce.revoke_tx_hash,ce.revoke_reason,ce.recipient_address,ce.chain_key AS token_id_hex,u.name AS learner_name,(SELECT last_error FROM blockchain_jobs WHERE certificate_id=ce.id ORDER BY created_at DESC LIMIT 1) AS last_error,
         (SELECT json_build_object('id',r.id,'reason',r.reason,'created_at',r.created_at)
          FROM certificate_revocation_requests r
          WHERE r.certificate_id=ce.id AND r.status='pending'
          ORDER BY r.created_at DESC LIMIT 1) AS pending_revocation
         FROM certificates ce JOIN courses c ON c.id=ce.course_id JOIN users u ON u.id=ce.user_id WHERE $1 OR c.instructor_id=$2 ORDER BY ce.issued_at DESC LIMIT $3 OFFSET $4) t").bind(admin).bind(u.id).bind(limit).bind(offset).fetch_all(&s.db).await?;
    let total: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM certificates ce JOIN courses c ON c.id=ce.course_id WHERE $1 OR c.instructor_id=$2",
    )
    .bind(admin)
    .bind(u.id)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(
        json!({"items":rows,"total":total,"page":page,"limit":limit}),
    ))
}
#[derive(Deserialize)]
pub struct Revocation {
    pub reason: String,
}
pub async fn revoke(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<Revocation>,
) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let reason = auth::text(&r.reason, 10, 1000, "Lý do thu hồi")?;
    let c = sqlx::query_as::<_, Certificate>("SELECT * FROM certificates WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    courses::owns(&s, &u, c.course_id).await?;
    let mut tx = s.db.begin().await?;
    let status: String =
        sqlx::query_scalar("SELECT status FROM certificates WHERE id=$1 FOR UPDATE")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
    if status != "confirmed" {
        return Err(ApiError::bad(
            "Chỉ thu hồi chứng chỉ đã xác nhận trên Blockchain.",
        ));
    }
    sqlx::query("UPDATE certificates SET status='revocation_pending',revoke_reason=$2 WHERE id=$1")
        .bind(id)
        .bind(&reason)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO blockchain_jobs(id,certificate_id,kind) VALUES($1,$2,'revoke')")
        .bind(Uuid::new_v4())
        .bind(id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'certificate.revocation_requested',$2,$3)").bind(u.id).bind(id).bind(json!({"reason":reason})).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
pub async fn retry(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let c = sqlx::query_as::<_, Certificate>("SELECT * FROM certificates WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    courses::owns(&s, &u, c.course_id).await?;
    let mut tx = s.db.begin().await?;
    let status: String =
        sqlx::query_scalar("SELECT status FROM certificates WHERE id=$1 FOR UPDATE")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
    if status != "failed" {
        return Err(ApiError::bad(
            "Chỉ thử lại công việc đã thất bại sau khi giao dịch được xác nhận bị revert.",
        ));
    }
    let kind:Option<String>=sqlx::query_scalar("UPDATE blockchain_jobs SET state='queued',raw_tx=NULL,tx_hash=NULL,last_error=NULL,available_at=now() WHERE certificate_id=$1 AND state='failed' RETURNING kind").bind(id).fetch_optional(&mut *tx).await?;
    let kind = kind.ok_or_else(|| ApiError::bad("Không có tác vụ có thể thử lại."))?;
    sqlx::query("UPDATE certificates SET status=$2 WHERE id=$1")
        .bind(id)
        .bind(if kind == "issue" {
            "queued"
        } else {
            "revocation_pending"
        })
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'certificate.retried',$2)",
    )
    .bind(u.id)
    .bind(id)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
pub async fn verify(State(s): State<AppState>, Path(id): Path<Uuid>) -> Result<Json<Value>> {
    let c = sqlx::query_as::<_, Certificate>("SELECT * FROM certificates WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    let payload = canonical(&c);
    let computed = digest(&payload);
    let integrity = payload == c.payload
        && computed == c.digest
        && c.chain_key == key(id)
        && c.chain_id == 11155111;
    let trusted = s
        .config
        .trusted_contracts
        .iter()
        .any(|a| a.eq_ignore_ascii_case(&c.contract_address));
    let proof = if trusted {
        chain::read_certificate(&s, &c.contract_address, &c.chain_key).await
    } else {
        Err(anyhow::anyhow!("Untrusted registry"))
    };
    let nft = if trusted && c.recipient_address.is_some() {
        chain::read_nft(&s, &c.contract_address, &c.chain_key)
            .await
            .ok()
    } else {
        None
    };
    let nft_matches = match (&c.recipient_address, &nft) {
        (None, _) => true,
        (Some(recipient), Some(n)) => recipient.eq_ignore_ascii_case(&n.owner) && n.locked,
        _ => false,
    };
    let (verification, onchain, error) = match proof {
        Ok(p) => {
            let status = if !integrity {
                "tampered"
            } else if p.issued_at == 0 {
                "not_on_chain"
            } else if p.digest != computed {
                "tampered"
            } else if c.recipient_address.is_some() && nft.is_none() {
                "unavailable"
            } else if !nft_matches {
                "tampered"
            } else if p.confirmations < s.config.confirmations {
                "pending"
            } else if p.revoked {
                "revoked"
            } else {
                "valid"
            };
            (
                status,
                json!({"digest":p.digest,"issuer":p.issuer,"issued_at":p.issued_at,"revoked":p.revoked,"confirmations":p.confirmations}),
                None,
            )
        }
        Err(_) => (
            if !integrity {
                "tampered"
            } else if !trusted {
                "untrusted_registry"
            } else {
                "unavailable"
            },
            Value::Null,
            Some(if !trusted {
                "Hợp đồng không nằm trong danh sách registry đáng tin của hệ thống."
            } else {
                "Không đọc được Sepolia. Chưa thể xác nhận tính hợp lệ; hãy thử lại sau."
            }),
        ),
    };
    Ok(Json(
        json!({"id":c.id,"course_title":c.course_title,"issued_at":c.issued_at,"status":c.status,"verification":verification,"payload":payload,"digest":c.digest,"computed_digest":computed,"integrity":integrity,"trusted_registry":trusted,"chain_key":c.chain_key,"chain_id":c.chain_id,"contract_address":c.contract_address,"tx_hash":c.tx_hash,"revoke_tx_hash":c.revoke_tx_hash,"block_number":c.block_number,"onchain":onchain,"error":error,"recipient_address":c.recipient_address,"standard":if c.recipient_address.is_some(){"ERC-721 / ERC-5192"}else{"Registry v1"},"token_id":if c.recipient_address.is_some(){Some(ethers_core::types::U256::from_str_radix(c.chain_key.trim_start_matches("0x"),16).unwrap_or_default().to_string())}else{None},"nft":nft}),
    ))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn canonical_is_stable_and_binds_fields() {
        let mut c = Certificate {
            id: Uuid::nil(),
            user_id: Uuid::nil(),
            course_id: Uuid::nil(),
            course_title: "Blockchain cơ bản".into(),
            score: 100,
            issued_at: DateTime::from_timestamp(1700000000, 0).unwrap(),
            payload: String::new(),
            digest: String::new(),
            chain_key: String::new(),
            status: "queued".into(),
            tx_hash: None,
            revoke_tx_hash: None,
            block_number: None,
            chain_id: 11155111,
            contract_address: "0x0000000000000000000000000000000000000001".into(),
            revoke_reason: None,
            recipient_address: None,
        };
        let p = canonical(&c);
        assert!(p.starts_with("{\"version\":1,\"certificate_id\":"));
        assert!(p.contains("2023-11-14T22:13:20Z"));
        let d = digest(&p);
        c.score = 99;
        assert_ne!(digest(&canonical(&c)), d);
        assert_eq!(
            key(Uuid::nil()),
            digest("edu-bchain:certificate:00000000-0000-0000-0000-000000000000")
        );
    }
}

#[derive(Deserialize)]
pub struct RevocationRequestInput {
    pub reason: String,
}

pub async fn request_revocation(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<RevocationRequestInput>,
) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let reason = auth::text(&r.reason, 10, 1000, "Lý do thu hồi")?;
    let row: Option<(Uuid, String)> =
        sqlx::query_as("SELECT course_id,status FROM certificates WHERE id=$1")
            .bind(id)
            .fetch_optional(&s.db)
            .await?;
    let (course_id, status) = row.ok_or_else(ApiError::not_found)?;
    courses::owns(&s, &u, course_id).await?;
    if status != "confirmed" {
        return Err(ApiError::bad("Chỉ đề nghị thu hồi chứng chỉ đã xác nhận."));
    }
    let pending: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM certificate_revocation_requests WHERE certificate_id=$1 AND status='pending')",
    )
    .bind(id)
    .fetch_one(&s.db)
    .await?;
    if pending {
        return Err(ApiError::bad("Đã có đề nghị thu hồi đang chờ duyệt."));
    }
    let request_id = Uuid::new_v4();
    let mut tx = s.db.begin().await?;
    sqlx::query(
        "INSERT INTO certificate_revocation_requests(id,certificate_id,requested_by,reason) VALUES($1,$2,$3,$4)",
    )
    .bind(request_id)
    .bind(id)
    .bind(u.id)
    .bind(&reason)
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "INSERT INTO notifications(id,user_id,kind,title,body,link)
         SELECT gen_random_uuid(),id,'revocation_request','Đề nghị thu hồi chứng chỉ',$1,'/admin/revocations'
         FROM users WHERE role='admin' AND active",
    )
    .bind(format!("Giảng viên {} đề nghị thu hồi một chứng chỉ: {reason}", u.name))
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'certificate.revocation_requested',$2,$3)",
    )
    .bind(u.id)
    .bind(id)
    .bind(json!({"reason":reason}))
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"id":request_id})))
}

pub async fn revocation_requests(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT r.id,r.certificate_id,r.reason,r.status,r.created_at,r.reviewed_at,r.review_note,
                 ce.course_title,ce.status AS certificate_status,
                 learner.name AS learner_name,requester.name AS requester_name
          FROM certificate_revocation_requests r
          JOIN certificates ce ON ce.id=r.certificate_id
          JOIN users learner ON learner.id=ce.user_id
          JOIN users requester ON requester.id=r.requested_by
          ORDER BY r.status='pending' DESC,r.created_at DESC
        ) t",
    )
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

#[derive(Deserialize)]
pub struct RevocationReview {
    pub approve: bool,
    pub note: Option<String>,
}

pub async fn review_revocation(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<RevocationReview>,
) -> Result<Json<Value>> {
    auth::admin(&u)?;
    let row: Option<(Uuid, Uuid, String, String)> = sqlx::query_as(
        "SELECT r.certificate_id,r.requested_by,r.reason,ce.course_title
         FROM certificate_revocation_requests r JOIN certificates ce ON ce.id=r.certificate_id
         WHERE r.id=$1 AND r.status='pending'",
    )
    .bind(id)
    .fetch_optional(&s.db)
    .await?;
    let (certificate_id, requested_by, reason, course_title) =
        row.ok_or_else(|| ApiError::bad("Đề nghị không tồn tại hoặc đã được xử lý."))?;
    let note = r
        .note
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(|v| auth::text(v, 0, 2000, "Ghi chú"))
        .transpose()?;
    let mut tx = s.db.begin().await?;
    sqlx::query(
        "UPDATE certificate_revocation_requests SET status=$2,reviewed_by=$3,reviewed_at=now(),review_note=$4 WHERE id=$1",
    )
    .bind(id)
    .bind(if r.approve { "approved" } else { "rejected" })
    .bind(u.id)
    .bind(&note)
    .execute(&mut *tx)
    .await?;
    if r.approve {
        let status: String =
            sqlx::query_scalar("SELECT status FROM certificates WHERE id=$1 FOR UPDATE")
                .bind(certificate_id)
                .fetch_one(&mut *tx)
                .await?;
        if status == "confirmed" {
            sqlx::query(
                "UPDATE certificates SET status='revocation_pending',revoke_reason=$2 WHERE id=$1",
            )
            .bind(certificate_id)
            .bind(&reason)
            .execute(&mut *tx)
            .await?;
            sqlx::query(
                "INSERT INTO blockchain_jobs(id,certificate_id,kind) VALUES($1,$2,'revoke')",
            )
            .bind(Uuid::new_v4())
            .bind(certificate_id)
            .execute(&mut *tx)
            .await?;
        }
    }
    sqlx::query(
        "INSERT INTO notifications(id,user_id,kind,title,body,link) VALUES($1,$2,'revocation_review',$3,$4,$5)",
    )
    .bind(Uuid::new_v4())
    .bind(requested_by)
    .bind(if r.approve {
        "Đề nghị thu hồi đã được duyệt"
    } else {
        "Đề nghị thu hồi bị từ chối"
    })
    .bind(format!(
        "Chứng chỉ khóa {course_title}. {}",
        note.as_deref().unwrap_or("")
    ))
    .bind("/manage")
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'certificate.revocation_reviewed',$2,$3)",
    )
    .bind(u.id)
    .bind(certificate_id)
    .bind(json!({"approve":r.approve,"note":note}))
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}

fn pdf_color(hex: &str, fallback: Rgb) -> Rgb {
    let value = hex.trim().trim_start_matches('#');
    if value.len() != 6 {
        return fallback;
    }
    let parse = |range: std::ops::Range<usize>| {
        u8::from_str_radix(&value[range], 16)
            .map(|v| v as f32 / 255.0)
            .unwrap_or(0.0)
    };
    Rgb::new(parse(0..2), parse(2..4), parse(4..6), None)
}

fn centered_x(text: &str, font_size: f32, page_width: f32) -> f32 {
    let approximate = text.chars().count() as f32 * font_size * 0.51;
    ((page_width - approximate) / 2.0).max(12.0)
}

pub async fn pdf(State(s): State<AppState>, u: User, Path(id): Path<Uuid>) -> Result<Response> {
    let row: Option<(
        Uuid,
        String,
        i32,
        DateTime<Utc>,
        String,
        Option<String>,
        String,
        Option<String>,
    )> = sqlx::query_as(
        "SELECT ce.user_id,u.name,ce.score,ce.issued_at,ce.course_title,ce.recipient_address,
                    ce.contract_address,ce.chain_key
             FROM certificates ce JOIN users u ON u.id=ce.user_id WHERE ce.id=$1",
    )
    .bind(id)
    .fetch_optional(&s.db)
    .await?;
    let (learner_id, learner_name, score, issued_at, course_title, recipient, _, token_key) =
        row.ok_or_else(ApiError::not_found)?;
    let course_id: Uuid = sqlx::query_scalar("SELECT course_id FROM certificates WHERE id=$1")
        .bind(id)
        .fetch_one(&s.db)
        .await?;
    if u.id != learner_id {
        courses::owns(&s, &u, course_id).await?;
    }
    let template: Option<(String, String, Option<String>)> = sqlx::query_as(
        "SELECT primary_color,secondary_color,logo_key FROM certificate_templates WHERE active LIMIT 1",
    )
    .fetch_optional(&s.db)
    .await?;
    let (primary, secondary, logo_key) =
        template.unwrap_or_else(|| ("#6C4CF1".into(), "#00529C".into(), None));
    let primary = pdf_color(&primary, Rgb::new(0.42, 0.30, 0.95, None));
    let secondary = pdf_color(&secondary, Rgb::new(0.0, 0.32, 0.61, None));
    let logo_bytes = match logo_key.filter(|key| !key.is_empty()) {
        Some(key) => s.storage.get(&key).await.ok(),
        None => None,
    };
    let (doc, page, layer) =
        PdfDocument::new("Chứng chỉ Edu-Bchain", Mm(297.0), Mm(210.0), "Certificate");
    let current = doc.get_page(page).get_layer(layer);
    let regular = doc
        .add_external_font(std::io::Cursor::new(
            include_bytes!("../assets/fonts/NotoSans-Regular.ttf").as_ref(),
        ))
        .map_err(|_| ApiError::unavailable("Không thể nạp font chứng chỉ."))?;
    let bold = doc
        .add_external_font(std::io::Cursor::new(
            include_bytes!("../assets/fonts/NotoSans-Bold.ttf").as_ref(),
        ))
        .map_err(|_| ApiError::unavailable("Không thể nạp font chứng chỉ."))?;
    // Paper and border.
    current.set_fill_color(Color::Rgb(Rgb::new(1.0, 1.0, 1.0, None)));
    current.add_rect(Rect::new(Mm(0.0), Mm(0.0), Mm(297.0), Mm(210.0)).with_mode(PaintMode::Fill));
    current.set_outline_color(Color::Rgb(primary.clone()));
    current.set_outline_thickness(1.2);
    current
        .add_rect(Rect::new(Mm(9.0), Mm(9.0), Mm(288.0), Mm(201.0)).with_mode(PaintMode::Stroke));
    current.set_outline_color(Color::Rgb(secondary.clone()));
    current.set_outline_thickness(0.35);
    current
        .add_rect(Rect::new(Mm(11.5), Mm(11.5), Mm(285.5), Mm(198.5)).with_mode(PaintMode::Stroke));
    // Top band.
    current.set_fill_color(Color::Rgb(primary.clone()));
    current
        .add_rect(Rect::new(Mm(9.0), Mm(177.0), Mm(288.0), Mm(201.0)).with_mode(PaintMode::Fill));
    current.set_fill_color(Color::Rgb(Rgb::new(0.96, 0.78, 0.20, None)));
    current
        .add_rect(Rect::new(Mm(9.0), Mm(174.8), Mm(288.0), Mm(177.0)).with_mode(PaintMode::Fill));
    current.set_fill_color(Color::Rgb(Rgb::new(1.0, 1.0, 1.0, None)));
    let brand = "EDU-BCHAIN";
    current.use_text(
        brand,
        15.0,
        Mm(centered_x(brand, 15.0, 297.0)),
        Mm(188.0),
        &bold,
    );
    let subtitle = "NỀN TẢNG HỌC TRỰC TUYẾN ỨNG DỤNG BLOCKCHAIN";
    current.use_text(
        subtitle,
        8.0,
        Mm(centered_x(subtitle, 8.0, 297.0)),
        Mm(181.0),
        &regular,
    );
    // Title.
    current.set_fill_color(Color::Rgb(secondary.clone()));
    let title = "CHỨNG CHỈ HOÀN THÀNH KHÓA HỌC";
    current.use_text(
        title,
        22.0,
        Mm(centered_x(title, 22.0, 297.0)),
        Mm(153.0),
        &bold,
    );
    current.set_fill_color(Color::Rgb(Rgb::new(0.32, 0.35, 0.42, None)));
    let intro = "Chứng chỉ này được cấp cho";
    current.use_text(
        intro,
        11.0,
        Mm(centered_x(intro, 11.0, 297.0)),
        Mm(141.0),
        &regular,
    );
    // Learner.
    current.set_fill_color(Color::Rgb(primary.clone()));
    let name_size = if learner_name.chars().count() > 32 {
        24.0
    } else {
        30.0
    };
    current.use_text(
        learner_name.to_uppercase(),
        name_size,
        Mm(centered_x(&learner_name.to_uppercase(), name_size, 297.0)),
        Mm(125.0),
        &bold,
    );
    current.set_outline_color(Color::Rgb(Rgb::new(0.85, 0.82, 0.95, None)));
    current.set_outline_thickness(0.5);
    current.add_rect(
        Rect::new(Mm(70.0), Mm(119.0), Mm(227.0), Mm(119.2)).with_mode(PaintMode::Stroke),
    );
    // Course.
    current.set_fill_color(Color::Rgb(Rgb::new(0.32, 0.35, 0.42, None)));
    let completed = "đã hoàn thành xuất sắc khóa học";
    current.use_text(
        completed,
        11.0,
        Mm(centered_x(completed, 11.0, 297.0)),
        Mm(106.0),
        &regular,
    );
    let title_size = if course_title.chars().count() > 55 {
        13.0
    } else {
        17.0
    };
    current.set_fill_color(Color::Rgb(secondary.clone()));
    current.use_text(
        &course_title,
        title_size,
        Mm(centered_x(&course_title, title_size, 297.0)),
        Mm(93.0),
        &bold,
    );
    let score_text = format!(
        "Kết quả: {score}/100  ·  Cấp ngày {}",
        issued_at.format("%d/%m/%Y")
    );
    current.set_fill_color(Color::Rgb(Rgb::new(0.32, 0.35, 0.42, None)));
    current.use_text(
        score_text.clone(),
        10.0,
        Mm(centered_x(&score_text, 10.0, 297.0)),
        Mm(82.0),
        &regular,
    );
    // Footer.
    let issuer = "Edu-Bchain · Đại học Công nghiệp Hà Nội";
    current.set_fill_color(Color::Rgb(secondary.clone()));
    current.use_text(issuer, 9.0, Mm(24.0), Mm(30.0), &bold);
    let cert_id = format!("Mã chứng chỉ: {id}");
    current.use_text(&cert_id, 8.0, Mm(24.0), Mm(24.0), &regular);
    if let Some(recipient) = recipient {
        let wallet = format!("Ví nhận NFT: {recipient}");
        current.use_text(&wallet, 7.0, Mm(24.0), Mm(19.0), &regular);
    }
    let token = format!("Token: {}", token_key.as_deref().unwrap_or(""));
    current.use_text(&token, 6.5, Mm(24.0), Mm(15.0), &regular);
    let signature = "ĐƠN VỊ CẤP CHỨNG CHỈ";
    current.set_fill_color(Color::Rgb(secondary.clone()));
    current.use_text(signature, 9.0, Mm(200.0), Mm(34.0), &bold);
    let signature2 = "Edu-Bchain Certificate Registry";
    current.use_text(signature2, 8.0, Mm(200.0), Mm(29.0), &regular);
    // QR code (drawn as squares, no image dependency).
    let verify_url = format!(
        "{}/verify/{id}",
        s.config.app_base_url.trim_end_matches('/')
    );
    if let Ok(code) = qrcode::QrCode::new(verify_url.as_bytes()) {
        let colors = code.to_colors();
        let width = code.width();
        let module = 0.55f32;
        let qr_size = width as f32 * module;
        let start_x = 297.0 - 20.0 - qr_size;
        let start_y = 38.0;
        current.set_fill_color(Color::Rgb(Rgb::new(1.0, 1.0, 1.0, None)));
        current.add_rect(
            Rect::new(
                Mm(start_x - 2.0),
                Mm(start_y - 2.0),
                Mm(start_x + qr_size + 2.0),
                Mm(start_y + qr_size + 2.0),
            )
            .with_mode(PaintMode::Fill),
        );
        current.set_fill_color(Color::Rgb(Rgb::new(0.08, 0.09, 0.13, None)));
        for (index, color) in colors.iter().enumerate() {
            if *color == qrcode::types::Color::Dark {
                let x = start_x + (index % width) as f32 * module;
                let y = start_y + qr_size - ((index / width) as f32 + 1.0) * module;
                current.add_rect(
                    Rect::new(Mm(x), Mm(y), Mm(x + module), Mm(y + module))
                        .with_mode(PaintMode::Fill),
                );
            }
        }
        let qr_label = "Quét QR để xác minh";
        current.set_fill_color(Color::Rgb(Rgb::new(0.32, 0.35, 0.42, None)));
        current.use_text(
            qr_label,
            7.0,
            Mm(centered_x(qr_label, 7.0, 90.0) + 207.0),
            Mm(32.0),
            &regular,
        );
    }
    // Optional logo from S3.
    if let Some(bytes) = logo_bytes {
        if let Ok(image) = printpdf::image_crate::load_from_memory(&bytes) {
            printpdf::Image::from_dynamic_image(&image).add_to_layer(
                current.clone(),
                printpdf::ImageTransform {
                    translate_x: Some(Mm(20.0)),
                    translate_y: Some(Mm(178.0)),
                    dpi: Some(300.0),
                    ..Default::default()
                },
            );
        }
    }
    let bytes = doc
        .save_to_bytes()
        .map_err(|_| ApiError::unavailable("Không thể tạo PDF chứng chỉ."))?;
    Ok((
        [
            (header::CONTENT_TYPE, "application/pdf"),
            (
                header::CONTENT_DISPOSITION,
                "inline; filename=\"edubchain-certificate.pdf\"",
            ),
        ],
        bytes,
    )
        .into_response())
}
