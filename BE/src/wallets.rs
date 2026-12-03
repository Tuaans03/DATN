use crate::{
    AppState,
    auth::{self, User},
    error::{ApiError, Result},
};
use axum::{Json, extract::State};
use chrono::{SecondsFormat, Utc};
use ethers_core::{
    types::{Address, Signature},
    utils::to_checksum,
};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

#[derive(Deserialize)]
pub struct ChallengeInput {
    pub address: String,
}
#[derive(Deserialize)]
pub struct VerificationInput {
    pub challenge_id: Uuid,
    pub signature: String,
}
pub async fn mine(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    let row:Option<Value>=sqlx::query_scalar("SELECT row_to_json(w) FROM (SELECT address,verified_at FROM user_wallets WHERE user_id=$1) w").bind(u.id).fetch_optional(&s.db).await?;
    Ok(Json(json!({"wallet":row,"chain_id":11155111})))
}
pub async fn challenge(
    State(s): State<AppState>,
    u: User,
    Json(r): Json<ChallengeInput>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    auth::require_verified(&u)?;
    let address: Address = r
        .address
        .parse()
        .map_err(|_| ApiError::bad("Địa chỉ ví không hợp lệ."))?;
    if address == Address::zero() {
        return Err(ApiError::bad("Không thể liên kết địa chỉ zero."));
    }
    let origin = reqwest::Url::parse(&s.config.origin)
        .map_err(|_| ApiError::unavailable("Origin không hợp lệ."))?;
    let domain = match origin.port() {
        Some(port) => format!("{}:{port}", origin.host_str().unwrap_or_default()),
        None => origin.host_str().unwrap_or_default().to_owned(),
    };
    let id = Uuid::new_v4();
    let nonce = Uuid::new_v4().simple().to_string();
    let now = Utc::now();
    let expiry = now + chrono::Duration::minutes(5);
    let message = format!(
        "{domain} wants you to sign in with your Ethereum account:\n{}\n\nLink this wallet to Edu-Bchain account {}. No transaction or gas fee.\n\nURI: {}/certificates\nVersion: 1\nChain ID: 11155111\nNonce: {nonce}\nIssued At: {}\nExpiration Time: {}\nRequest ID: {}",
        to_checksum(&address, None),
        u.id,
        s.config.origin.trim_end_matches('/'),
        now.to_rfc3339_opts(SecondsFormat::Secs, true),
        expiry.to_rfc3339_opts(SecondsFormat::Secs, true),
        u.id
    );
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT id FROM users WHERE id=$1 FOR UPDATE")
        .bind(u.id)
        .fetch_one(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM wallet_challenges WHERE user_id=$1 OR expires_at<now()")
        .bind(u.id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO wallet_challenges(id,user_id,address,message,expires_at) VALUES($1,$2,$3,$4,$5)").bind(id).bind(u.id).bind(format!("{address:#x}")).bind(&message).bind(expiry).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(
        json!({"challenge_id":id,"message":message,"expires_at":expiry}),
    ))
}
pub async fn verify(
    State(s): State<AppState>,
    u: User,
    Json(r): Json<VerificationInput>,
) -> Result<Json<Value>> {
    auth::student(&u)?;
    auth::require_verified(&u)?;
    if r.signature.len() != 132 {
        return Err(ApiError::bad("Chữ ký Ethereum không hợp lệ."));
    }
    let signature: Signature = r
        .signature
        .parse()
        .map_err(|_| ApiError::bad("Chữ ký không hợp lệ."))?;
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT id FROM users WHERE id=$1 FOR UPDATE")
        .bind(u.id)
        .fetch_one(&mut *tx)
        .await?;
    let challenge:Option<(String,String)>=sqlx::query_as("SELECT address,message FROM wallet_challenges WHERE id=$1 AND user_id=$2 AND expires_at>now() FOR UPDATE").bind(r.challenge_id).bind(u.id).fetch_optional(&mut *tx).await?;
    let (address, message) = challenge
        .ok_or_else(|| ApiError::bad("Yêu cầu ký đã hết hạn hoặc đã sử dụng. Hãy liên kết lại."))?;
    let recovered = signature
        .recover(message.as_str())
        .map_err(|_| ApiError::bad("Không xác minh được chữ ký."))?;
    if format!("{recovered:#x}") != address {
        return Err(ApiError::bad("Chữ ký không thuộc ví cần liên kết."));
    }
    let pinned:bool=sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM certificates WHERE user_id=$1 AND recipient_address IS NOT NULL AND recipient_address<>$2)").bind(u.id).bind(&address).fetch_one(&mut *tx).await?;
    if pinned {
        return Err(ApiError::bad(
            "Ví đã được gắn với yêu cầu chứng chỉ NFT. Không thể đổi ví nhận chứng chỉ.",
        ));
    }
    sqlx::query("INSERT INTO user_wallets(user_id,address) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET address=excluded.address,verified_at=now()").bind(u.id).bind(&address).execute(&mut *tx).await?;
    sqlx::query("DELETE FROM wallet_challenges WHERE id=$1")
        .bind(r.challenge_id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action,details) VALUES($1,'wallet.verified',$2)")
        .bind(u.id)
        .bind(json!({"address":address}))
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO notifications(id,user_id,kind,title,body,link) VALUES($1,$2,'wallet','Đã liên kết ví','Ví đã được xác minh bằng chữ ký. NFT sẽ được cấp vào địa chỉ này.','/certificates')")
        .bind(Uuid::new_v4())
        .bind(u.id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({"address":address,"verified":true})))
}
