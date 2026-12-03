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
};
use chrono::{DateTime, SecondsFormat, Utc};
use ethers_core::{types::Address, utils::keccak256};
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
pub async fn request(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    learning::is_enrolled(&s, u.id, id).await?;
    if !learning::finished(&s, u.id, id).await? {
        return Err(ApiError::bad("Bạn cần hoàn thành tất cả bài học."));
    }
    let address=s.config.contract.parse::<Address>().map_err(|_|ApiError::unavailable("Chưa cấu hình hợp đồng Sepolia. Hãy cấu hình CONTRACT_ADDRESS trước khi cấp chứng chỉ."))?;
    if address == Address::zero() {
        return Err(ApiError::unavailable("Địa chỉ hợp đồng không hợp lệ."));
    }
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT id FROM users WHERE id=$1 FOR UPDATE")
        .bind(u.id)
        .fetch_one(&mut *tx)
        .await?;
    sqlx::query("SELECT user_id FROM enrollments WHERE user_id=$1 AND course_id=$2 FOR UPDATE")
        .bind(u.id)
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
    if let Some(existing) = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM certificates WHERE user_id=$1 AND course_id=$2",
    )
    .bind(u.id)
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    {
        return Ok(Json(json!({"id":existing})));
    }
    let recipient: String = sqlx::query_scalar("SELECT address FROM user_wallets WHERE user_id=$1")
        .bind(u.id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or_else(|| {
            ApiError::bad("Hãy liên kết và ký xác nhận ví trước khi yêu cầu chứng chỉ NFT.")
        })?;
    let score: Option<i32> = sqlx::query_scalar(
        "SELECT max(score) FROM quiz_attempts WHERE user_id=$1 AND course_id=$2 AND passed",
    )
    .bind(u.id)
    .bind(id)
    .fetch_one(&mut *tx)
    .await?;
    let score = score.ok_or_else(|| ApiError::bad("Bạn chưa đạt bài kiểm tra cuối khóa."))?;
    let title: String = sqlx::query_scalar("SELECT title FROM courses WHERE id=$1")
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
    let cid = Uuid::new_v4();
    let now = DateTime::from_timestamp(Utc::now().timestamp(), 0).unwrap();
    let mut c = Certificate {
        id: cid,
        user_id: u.id,
        course_id: id,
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
    .bind(u.id)
    .bind(cid)
    .execute(&mut *tx)
    .await?;
    sqlx::query("INSERT INTO notifications(id,user_id,kind,title,body,link) VALUES($1,$2,'certificate','Đã nhận yêu cầu cấp chứng chỉ','Worker đang ký và gửi giao dịch NFT lên Sepolia. Bạn sẽ nhận thông báo khi giao dịch đủ xác nhận.',$3)")
        .bind(Uuid::new_v4())
        .bind(u.id)
        .bind(format!("/verify/{cid}"))
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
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
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT ce.id,ce.course_title,ce.score,ce.issued_at,ce.status,ce.tx_hash,ce.revoke_tx_hash,ce.revoke_reason,ce.recipient_address,ce.chain_key AS token_id_hex,u.name AS learner_name,(SELECT last_error FROM blockchain_jobs WHERE certificate_id=ce.id ORDER BY created_at DESC LIMIT 1) AS last_error FROM certificates ce JOIN courses c ON c.id=ce.course_id JOIN users u ON u.id=ce.user_id WHERE $1 OR c.instructor_id=$2 ORDER BY ce.issued_at DESC LIMIT $3 OFFSET $4) t").bind(admin).bind(u.id).bind(limit).bind(offset).fetch_all(&s.db).await?;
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
