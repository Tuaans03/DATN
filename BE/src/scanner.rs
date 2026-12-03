use crate::{AppState, auth::User, error::Result};
use anyhow::{Context, ensure};
use axum::{
    Json,
    extract::{Query, State},
};
use ethers_core::utils::keccak256;
use serde::Deserialize;
use serde_json::{Value, json};
use std::time::Duration;

const LOCK_ID: i64 = 697025311;
const CHUNK: u64 = 2000;

fn hex_number(value: &Value) -> anyhow::Result<u64> {
    Ok(u64::from_str_radix(
        value
            .as_str()
            .context("expected hex quantity")?
            .trim_start_matches("0x"),
        16,
    )?)
}

fn topic(signature: &str) -> String {
    format!("0x{}", hex::encode(keccak256(signature.as_bytes())))
}

fn address_from_topic(value: &str) -> String {
    let value = value.trim_start_matches("0x");
    format!("0x{}", &value[value.len().saturating_sub(40)..])
}

fn event_name(topic0: &str) -> Option<&'static str> {
    if topic0.eq_ignore_ascii_case(&topic("CertificateIssued(bytes32,bytes32,address)")) {
        Some("CertificateIssued")
    } else if topic0.eq_ignore_ascii_case(&topic("CertificateRevoked(bytes32,address)")) {
        Some("CertificateRevoked")
    } else if topic0.eq_ignore_ascii_case(&topic("Locked(uint256)")) {
        Some("Locked")
    } else if topic0.eq_ignore_ascii_case(&topic("MetadataUpdate(uint256)")) {
        Some("MetadataUpdate")
    } else if topic0.eq_ignore_ascii_case(&topic("Transfer(address,address,uint256)")) {
        Some("Transfer")
    } else if topic0.eq_ignore_ascii_case(&topic("IssuerUpdated(address,bool)")) {
        Some("IssuerUpdated")
    } else {
        None
    }
}

fn topics_for_filter() -> Value {
    json!([[
        topic("CertificateIssued(bytes32,bytes32,address)"),
        topic("CertificateRevoked(bytes32,address)"),
        topic("Locked(uint256)"),
        topic("MetadataUpdate(uint256)"),
        topic("Transfer(address,address,uint256)"),
        topic("IssuerUpdated(address,bool)")
    ]])
}

fn parse_log(log: &Value) -> Option<Value> {
    let topic0 = log["topics"].get(0)?.as_str()?;
    let name = event_name(topic0)?;
    let topics = log["topics"].as_array().cloned().unwrap_or_default();
    let data = log["data"].as_str().unwrap_or("0x");
    let mut payload = json!({
        "event": name,
        "address": log["address"],
        "block_number": hex_number(&log["blockNumber"]).ok(),
        "block_hash": log["blockHash"],
        "tx_hash": log["transactionHash"],
        "log_index": hex_number(&log["logIndex"]).ok(),
    });
    match name {
        "CertificateIssued" => {
            payload["id"] = topics.get(1).cloned().unwrap_or(Value::Null);
            payload["digest"] = json!(data);
            payload["issuer"] = topics
                .get(2)
                .and_then(|v| v.as_str())
                .map(address_from_topic)
                .map(Value::String)
                .unwrap_or(Value::Null);
        }
        "CertificateRevoked" => {
            payload["id"] = topics.get(1).cloned().unwrap_or(Value::Null);
            payload["by"] = topics
                .get(2)
                .and_then(|v| v.as_str())
                .map(address_from_topic)
                .map(Value::String)
                .unwrap_or(Value::Null);
        }
        "Locked" | "MetadataUpdate" => {
            payload["token_id"] = json!(data);
        }
        "Transfer" => {
            payload["from"] = topics
                .get(1)
                .and_then(|v| v.as_str())
                .map(address_from_topic)
                .map(Value::String)
                .unwrap_or(Value::Null);
            payload["to"] = topics
                .get(2)
                .and_then(|v| v.as_str())
                .map(address_from_topic)
                .map(Value::String)
                .unwrap_or(Value::Null);
            payload["token_id"] = topics.get(3).cloned().unwrap_or(Value::Null);
        }
        "IssuerUpdated" => {
            payload["issuer"] = topics
                .get(1)
                .and_then(|v| v.as_str())
                .map(address_from_topic)
                .map(Value::String)
                .unwrap_or(Value::Null);
            payload["enabled"] =
                json!(data != "0x" && !data.trim_start_matches("0x").chars().all(|c| c == '0'));
        }
        _ => {}
    }
    Some(payload)
}

async fn heartbeat(s: &AppState, block: Option<u64>, error: Option<String>) {
    let _ = sqlx::query(
        "INSERT INTO scanner_status(id,last_seen,last_block,last_error) VALUES(1,now(),$1,$2)
         ON CONFLICT(id) DO UPDATE SET last_seen=now(),last_block=COALESCE($1,scanner_status.last_block),last_error=$2",
    )
    .bind(block.map(|v| v as i64))
    .bind(error)
    .execute(&s.db)
    .await;
}

async fn cursor(s: &AppState) -> anyhow::Result<(u64, String)> {
    let row: Option<(i64, String)> =
        sqlx::query_as("SELECT last_block,last_block_hash FROM chain_cursor WHERE id=1")
            .fetch_optional(&s.db)
            .await?;
    Ok(row
        .map(|(b, h)| (b.max(0) as u64, h))
        .unwrap_or((0, String::new())))
}

async fn set_cursor(s: &AppState, block: u64, hash: &str) -> anyhow::Result<()> {
    sqlx::query(
        "INSERT INTO chain_cursor(id,contract_address,last_block,last_block_hash,updated_at)
         VALUES(1,$1,$2,$3,now())
         ON CONFLICT(id) DO UPDATE SET contract_address=$1,last_block=$2,last_block_hash=$3,updated_at=now()",
    )
    .bind(&s.config.contract)
    .bind(block as i64)
    .bind(hash)
    .execute(&s.db)
    .await?;
    Ok(())
}

async fn reconcile(s: &AppState, payload: &Value) {
    let name = payload["event"].as_str().unwrap_or_default();
    let Some(id) = payload["id"].as_str() else {
        return;
    };
    let id = if id.starts_with("0x") {
        id.to_owned()
    } else {
        format!("0x{id}")
    };
    let block = payload["block_number"].as_u64().unwrap_or(0) as i64;
    match name {
        "CertificateIssued" => {
            let _ = sqlx::query(
                "UPDATE certificates SET status='confirmed',block_number=COALESCE($2,block_number)
                 WHERE chain_key=$1 AND status IN ('queued','submitted')",
            )
            .bind(&id)
            .bind(block)
            .execute(&s.db)
            .await;
        }
        "CertificateRevoked" => {
            let _ = sqlx::query(
                "UPDATE certificates SET status='revoked',
                   revoke_tx_hash=COALESCE(revoke_tx_hash,$2),block_number=COALESCE($3,block_number)
                 WHERE chain_key=$1 AND status IN ('confirmed','revocation_pending')",
            )
            .bind(&id)
            .bind(payload["tx_hash"].as_str())
            .bind(block)
            .execute(&s.db)
            .await;
        }
        _ => {}
    }
}

async fn reconcile_existing(s: &AppState) -> anyhow::Result<()> {
    sqlx::query(
        "UPDATE certificates c SET status='confirmed',block_number=COALESCE(c.block_number,e.block_number)
         FROM chain_events e
         WHERE e.event_name='CertificateIssued'
           AND lower(e.payload->>'id')=lower(c.chain_key)
           AND c.status IN ('queued','submitted')",
    )
    .execute(&s.db)
    .await?;
    sqlx::query(
        "UPDATE certificates c SET status='revoked',
           revoke_tx_hash=COALESCE(c.revoke_tx_hash,e.tx_hash),
           block_number=e.block_number
         FROM chain_events e
         WHERE e.event_name='CertificateRevoked'
           AND lower(e.payload->>'id')=lower(c.chain_key)
           AND c.status IN ('confirmed','revocation_pending')",
    )
    .execute(&s.db)
    .await?;
    Ok(())
}

async fn tick(s: &AppState) -> anyhow::Result<()> {
    ensure!(
        !s.config.rpc_url.is_empty(),
        "Sepolia RPC is not configured"
    );
    ensure!(
        !s.config.contract.is_empty(),
        "CONTRACT_ADDRESS is not configured"
    );
    let head = hex_number(&crate::chain::rpc(s, "eth_blockNumber", json!([])).await?)?;
    let safe = head.saturating_sub(s.config.confirmations);
    let (mut last, last_hash) = cursor(s).await?;
    if last > 0 && !last_hash.is_empty() {
        let block = crate::chain::rpc(
            s,
            "eth_getBlockByNumber",
            json!([format!("0x{last:x}"), false]),
        )
        .await?;
        if block["hash"].as_str() != Some(last_hash.as_str()) {
            let rewind_to = last.saturating_sub(12);
            sqlx::query("DELETE FROM chain_events WHERE block_number>$1")
                .bind(rewind_to as i64)
                .execute(&s.db)
                .await?;
            set_cursor(s, rewind_to, "").await?;
            last = rewind_to;
            tracing::warn!(rewind_to, "chain scanner detected reorg and rewound");
        }
    }
    if safe == 0 || (last >= safe && last != 0) {
        reconcile_existing(s).await?;
        heartbeat(s, Some(last), None).await;
        return Ok(());
    }
    let backfill: u64 = std::env::var("SCANNER_BACKFILL_BLOCKS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(2000);
    let start = if last == 0 {
        safe.saturating_sub(backfill)
    } else {
        last + 1
    };
    let mut from = start;
    while from <= safe {
        let to = (from + CHUNK - 1).min(safe);
        let logs = crate::chain::rpc(
            s,
            "eth_getLogs",
            json!([{
                "address": s.config.contract,
                "fromBlock": format!("0x{from:x}"),
                "toBlock": format!("0x{to:x}"),
                "topics": topics_for_filter()
            }]),
        )
        .await?;
        let block = crate::chain::rpc(
            s,
            "eth_getBlockByNumber",
            json!([format!("0x{to:x}"), false]),
        )
        .await?;
        let block_hash = block["hash"].as_str().unwrap_or_default().to_owned();
        let mut events = Vec::new();
        for log in logs.as_array().into_iter().flatten() {
            if let Some(payload) = parse_log(log) {
                events.push(payload);
            }
        }
        let mut tx = s.db.begin().await?;
        for payload in events {
            let inserted = sqlx::query(
                "INSERT INTO chain_events(contract_address,event_name,block_number,block_hash,tx_hash,log_index,payload)
                 VALUES($1,$2,$3,$4,$5,$6,$7)
                 ON CONFLICT(tx_hash,log_index) DO NOTHING",
            )
            .bind(&s.config.contract)
            .bind(payload["event"].as_str().unwrap_or("unknown"))
            .bind(payload["block_number"].as_u64().unwrap_or(0) as i64)
            .bind(payload["block_hash"].as_str().unwrap_or_default())
            .bind(payload["tx_hash"].as_str().unwrap_or_default())
            .bind(payload["log_index"].as_u64().unwrap_or(0) as i32)
            .bind(&payload)
            .execute(&mut *tx)
            .await?
            .rows_affected();
            if inserted > 0 {
                reconcile(s, &payload).await;
                let _ = sqlx::query("SELECT pg_notify('edubchain_events',$1)")
                    .bind(json!({"type":"chain_event","event":payload}).to_string())
                    .execute(&mut *tx)
                    .await;
            }
        }
        sqlx::query(
            "INSERT INTO chain_cursor(id,contract_address,last_block,last_block_hash,updated_at)
             VALUES(1,$1,$2,$3,now())
             ON CONFLICT(id) DO UPDATE SET contract_address=$1,last_block=$2,last_block_hash=$3,updated_at=now()",
        )
        .bind(&s.config.contract)
        .bind(to as i64)
        .bind(&block_hash)
        .execute(&mut *tx)
        .await?;
        tx.commit().await?;
        heartbeat(s, Some(to), None).await;
        from = to + 1;
    }
    reconcile_existing(s).await?;
    Ok(())
}

pub async fn run(s: AppState) -> anyhow::Result<()> {
    ensure!(
        !s.config.rpc_url.is_empty(),
        "SCANNER requires SEPOLIA_RPC_URL"
    );
    ensure!(
        !s.config.contract.is_empty(),
        "SCANNER requires CONTRACT_ADDRESS"
    );
    let mut conn = s.db.acquire().await?;
    loop {
        let locked: bool = sqlx::query_scalar("SELECT pg_try_advisory_lock($1)")
            .bind(LOCK_ID)
            .fetch_one(&mut *conn)
            .await?;
        if locked {
            break;
        }
        tracing::warn!("another scanner holds the advisory lock; retrying");
        tokio::time::sleep(Duration::from_secs(10)).await;
    }
    tracing::info!(contract=%s.config.contract, "chain scanner started (read-only backup)");
    loop {
        if let Err(error) = tick(&s).await {
            let message = error.to_string().chars().take(500).collect::<String>();
            heartbeat(&s, None, Some(message.clone())).await;
            tracing::warn!(error=%message, "chain scanner tick failed");
            tokio::time::sleep(Duration::from_secs(15)).await;
        } else {
            tokio::time::sleep(Duration::from_secs(12)).await;
        }
    }
}

#[derive(Deserialize)]
pub struct EventsQuery {
    pub after: Option<i64>,
    pub limit: Option<i64>,
}

pub async fn events(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<EventsQuery>,
) -> Result<Json<Value>> {
    crate::auth::manager(&u)?;
    let after = q.after.unwrap_or(0).max(0);
    let limit = q.limit.unwrap_or(50).clamp(1, 200);
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT id,contract_address,event_name,block_number,block_hash,tx_hash,log_index,payload,created_at
          FROM chain_events WHERE id>$1 ORDER BY id LIMIT $2
        ) t",
    )
    .bind(after)
    .bind(limit)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn health(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    crate::auth::manager(&u)?;
    let status: Option<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT last_seen,last_block,last_error,
                 EXTRACT(EPOCH FROM (now()-last_seen))::bigint AS age_seconds
          FROM scanner_status WHERE id=1
        ) t",
    )
    .fetch_optional(&s.db)
    .await?;
    let cursor: Option<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT last_block,last_block_hash,updated_at FROM chain_cursor WHERE id=1
        ) t",
    )
    .fetch_optional(&s.db)
    .await?;
    let events: i64 = sqlx::query_scalar("SELECT count(*) FROM chain_events")
        .fetch_one(&s.db)
        .await?;
    Ok(Json(
        json!({"status":status,"cursor":cursor,"events":events}),
    ))
}
