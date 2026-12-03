//! Durable single-signer outbox. Persist the signed transaction before broadcasting.
use crate::{
    AppState,
    certificates::{self, Certificate},
};
use anyhow::{Context, ensure};
use ethers_core::{
    types::{Address, H256, TransactionRequest, U256, transaction::eip2718::TypedTransaction},
    utils::keccak256,
};
use ethers_signers::{LocalWallet, Signer};
use serde_json::{Value, json};
use sqlx::{Connection, PgConnection};
use uuid::Uuid;

pub async fn rpc(s: &AppState, method: &str, params: Value) -> anyhow::Result<Value> {
    ensure!(
        !s.config.rpc_url.is_empty(),
        "Sepolia RPC is not configured"
    );
    let response = s
        .http
        .post(&s.config.rpc_url)
        .json(&json!({"jsonrpc":"2.0","id":1,"method":method,"params":params}))
        .send()
        .await
        .map_err(|_| anyhow::anyhow!("Sepolia RPC connection failed"))?;
    ensure!(response.status().is_success(), "Sepolia RPC HTTP error");
    let body: Value = response
        .json()
        .await
        .map_err(|_| anyhow::anyhow!("Invalid RPC response"))?;
    if body.get("error").is_some() {
        anyhow::bail!(
            "RPC rejected {method}: {}",
            body["error"]["message"].as_str().unwrap_or("unknown error")
        );
    }
    body.get("result").cloned().context("RPC result missing")
}
fn number(v: &Value) -> anyhow::Result<u64> {
    Ok(u64::from_str_radix(
        v.as_str()
            .context("Expected hex quantity")?
            .trim_start_matches("0x"),
        16,
    )?)
}
async fn network(s: &AppState, address: &str) -> anyhow::Result<()> {
    ensure!(
        number(&rpc(s, "eth_chainId", json!([])).await?)? == 11155111,
        "RPC must point to Sepolia"
    );
    let _: Address = address.parse()?;
    let code = rpc(s, "eth_getCode", json!([address, "latest"])).await?;
    ensure!(
        code.as_str().is_some_and(|c| c.len() > 2),
        "No contract code at configured address"
    );
    Ok(())
}
fn call_data(signature: &str, args: &[&str]) -> anyhow::Result<String> {
    let mut bytes = keccak256(signature.as_bytes())[..4].to_vec();
    for arg in args {
        let b = hex::decode(arg.trim_start_matches("0x"))?;
        ensure!(b.len() == 32, "Expected bytes32");
        bytes.extend(b);
    }
    Ok(format!("0x{}", hex::encode(bytes)))
}
#[derive(Debug)]
pub struct ChainProof {
    pub digest: String,
    pub issuer: String,
    pub issued_at: u64,
    pub revoked: bool,
    pub confirmations: u64,
}
fn decode(v: &Value) -> anyhow::Result<ChainProof> {
    let bytes = hex::decode(
        v.as_str()
            .context("Invalid contract response")?
            .trim_start_matches("0x"),
    )?;
    ensure!(bytes.len() == 128, "Unexpected certificate ABI result");
    Ok(ChainProof {
        digest: format!("0x{}", hex::encode(&bytes[0..32])),
        issuer: format!("0x{}", hex::encode(&bytes[44..64])),
        issued_at: U256::from_big_endian(&bytes[64..96]).as_u64(),
        revoked: U256::from_big_endian(&bytes[96..128]) != U256::zero(),
        confirmations: 0,
    })
}
pub async fn read_certificate(
    s: &AppState,
    address: &str,
    key: &str,
) -> anyhow::Result<ChainProof> {
    network(s, address).await?;
    let data = call_data("certificates(bytes32)", &[key])?;
    let head = number(&rpc(s, "eth_blockNumber", json!([])).await?)?;
    let mut latest = decode(
        &rpc(
            s,
            "eth_call",
            json!([{"to":address,"data":data},format!("0x{head:x}")]),
        )
        .await?,
    )?;
    let stable_block = head.saturating_sub(s.config.confirmations - 1);
    let stable = decode(
        &rpc(
            s,
            "eth_call",
            json!([{"to":address,"data":data},format!("0x{stable_block:x}")]),
        )
        .await?,
    )?;
    if stable.issued_at != 0 && stable.digest == latest.digest && stable.revoked == latest.revoked {
        latest.confirmations = s.config.confirmations;
    }
    Ok(latest)
}
#[derive(sqlx::FromRow)]
struct Job {
    id: Uuid,
    certificate_id: Uuid,
    kind: String,
    state: String,
    raw_tx: Option<String>,
    tx_hash: Option<String>,
    ready: bool,
}
async fn touch_worker(s: &AppState, issuer: Option<&str>, error: Option<&str>) {
    let _ = sqlx::query(
        "INSERT INTO worker_status(id,issuer,chain_id,last_seen,last_error)
         VALUES(1,$1,$2,now(),$3)
         ON CONFLICT(id) DO UPDATE SET
         issuer=COALESCE($1,worker_status.issuer),chain_id=$2,last_seen=now(),last_error=$3",
    )
    .bind(issuer)
    .bind(11155111_i64)
    .bind(error)
    .execute(&s.db)
    .await;
}
async fn mark_worker_done(s: &AppState, job: Uuid) {
    let _ = sqlx::query(
        "UPDATE worker_status SET last_processed_at=now(),last_job_id=$1,last_error=NULL WHERE id=1",
    )
    .bind(job)
    .execute(&s.db)
    .await;
}
pub async fn worker(s: AppState) -> anyhow::Result<()> {
    if s.config.private_key.is_empty()
        || s.config.contract.is_empty()
        || s.config.rpc_url.is_empty()
    {
        touch_worker(
            &s,
            None,
            Some("worker disabled: missing Sepolia RPC, contract or issuer key"),
        )
        .await;
        tracing::info!(
            "Blockchain signer disabled: configure Sepolia RPC, contract and issuer key to process queued certificates"
        );
        return Ok(());
    }
    let wallet: LocalWallet = s
        .config
        .private_key
        .parse::<LocalWallet>()
        .map_err(|_| anyhow::anyhow!("Invalid ISSUER_PRIVATE_KEY"))?
        .with_chain_id(11155111u64);
    let issuer = format!("{:#x}", wallet.address());
    let mut conn = s.db.acquire().await?;
    loop {
        let locked: bool = sqlx::query_scalar("SELECT pg_try_advisory_lock(697025310)")
            .fetch_one(&mut *conn)
            .await?;
        if locked {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_secs(10)).await;
    }
    touch_worker(&s, Some(&issuer), None).await;
    tracing::info!(issuer=%wallet.address(),"Sepolia outbox worker started");
    loop {
        touch_worker(&s, Some(&issuer), None).await;
        if let Err(e) = tick(&s, &wallet, &mut conn).await {
            let message = e.to_string().chars().take(300).collect::<String>();
            touch_worker(&s, Some(&issuer), Some(&message)).await;
            tracing::warn!(error=%e,"Blockchain job deferred; signed transaction retained");
        }
        tokio::time::sleep(std::time::Duration::from_secs(5)).await;
    }
}
async fn tick(s: &AppState, wallet: &LocalWallet, conn: &mut PgConnection) -> anyhow::Result<()> {
    let job=sqlx::query_as::<_,Job>("SELECT id,certificate_id,kind,state,raw_tx,tx_hash,available_at<=now() AS ready FROM blockchain_jobs WHERE state IN ('queued','submitted') ORDER BY created_at,id LIMIT 1").fetch_optional(&mut *conn).await?;
    let Some(job) = job else {
        return Ok(());
    };
    if !job.ready {
        return Ok(());
    }
    let result = process(s, wallet, conn, &job).await;
    if let Err(ref e) = result {
        let message = e.to_string().chars().take(300).collect::<String>();
        sqlx::query("UPDATE blockchain_jobs SET last_error=$2,attempts=attempts+1,available_at=now()+interval '20 seconds' WHERE id=$1").bind(job.id).bind(message).execute(&mut *conn).await?;
    }
    result
}
async fn process(
    s: &AppState,
    wallet: &LocalWallet,
    conn: &mut PgConnection,
    j: &Job,
) -> anyhow::Result<()> {
    let c = sqlx::query_as::<_, Certificate>("SELECT * FROM certificates WHERE id=$1")
        .bind(j.certificate_id)
        .fetch_one(&mut *conn)
        .await?;
    ensure!(
        c.chain_id == 11155111 && c.contract_address.eq_ignore_ascii_case(&s.config.contract),
        "Certificate contract does not match worker configuration"
    );
    ensure!(
        certificates::canonical(&c) == c.payload
            && certificates::digest(&c.payload) == c.digest
            && certificates::key(c.id) == c.chain_key,
        "Certificate data integrity check failed"
    );
    network(s, &c.contract_address).await?;
    if j.state == "queued" {
        let address: Address = c.contract_address.parse()?;
        let data = if j.kind == "issue" {
            if let Some(recipient) = &c.recipient_address {
                let address: Address = recipient.parse()?;
                let padded = format!("0x{:0>64}", hex::encode(address.as_bytes()));
                call_data(
                    "issue(bytes32,bytes32,address)",
                    &[&c.chain_key, &c.digest, &padded],
                )?
            } else {
                call_data("issue(bytes32,bytes32)", &[&c.chain_key, &c.digest])?
            }
        } else {
            call_data("revoke(bytes32)", &[&c.chain_key])?
        };
        let from = format!("{:#x}", wallet.address());
        let nonce = number(&rpc(s, "eth_getTransactionCount", json!([from, "pending"])).await?)?;
        let gas_price = U256::from_str_radix(
            rpc(s, "eth_gasPrice", json!([]))
                .await?
                .as_str()
                .context("Gas price missing")?
                .trim_start_matches("0x"),
            16,
        )?;
        let gas = number(
            &rpc(
                s,
                "eth_estimateGas",
                json!([{"from":from,"to":c.contract_address,"data":data}]),
            )
            .await?,
        )?;
        let tx: TypedTransaction = TransactionRequest::new()
            .to(address)
            .from(wallet.address())
            .data(hex::decode(data.trim_start_matches("0x"))?)
            .nonce(nonce)
            .gas(gas * 12 / 10)
            .gas_price(gas_price)
            .chain_id(11155111u64)
            .into();
        let signature = wallet.sign_transaction(&tx).await?;
        let raw = tx.rlp_signed(&signature);
        let hash = H256::from(keccak256(&raw));
        let raw_hex = format!("0x{}", hex::encode(&raw));
        let hash_hex = format!("{hash:#x}");
        let mut dbtx = conn.begin().await?;
        sqlx::query("UPDATE blockchain_jobs SET state='submitted',raw_tx=$2,tx_hash=$3,last_error=NULL WHERE id=$1").bind(j.id).bind(raw_hex).bind(&hash_hex).execute(&mut *dbtx).await?;
        if j.kind == "issue" {
            sqlx::query("UPDATE certificates SET status='submitted',tx_hash=$2 WHERE id=$1")
                .bind(c.id)
                .bind(&hash_hex)
                .execute(&mut *dbtx)
                .await?;
        } else {
            sqlx::query("UPDATE certificates SET revoke_tx_hash=$2 WHERE id=$1")
                .bind(c.id)
                .bind(&hash_hex)
                .execute(&mut *dbtx)
                .await?;
        }
        dbtx.commit().await?;
        // Broadcast only after the durable transaction commits. Next tick can always recover.
        return Ok(());
    }
    let hash = j.tx_hash.as_ref().context("Missing durable hash")?;
    let receipt = rpc(s, "eth_getTransactionReceipt", json!([hash])).await?;
    if receipt.is_null() {
        let known = rpc(s, "eth_getTransactionByHash", json!([hash])).await?;
        if known.is_null() {
            rpc(
                s,
                "eth_sendRawTransaction",
                json!([j.raw_tx.as_ref().context("Missing raw transaction")?]),
            )
            .await?;
        }
        return Ok(());
    }
    let block = number(&receipt["blockNumber"])?;
    let canonical_block = rpc(
        s,
        "eth_getBlockByNumber",
        json!([format!("0x{block:x}"), false]),
    )
    .await?;
    if receipt["blockHash"] != canonical_block["hash"] {
        return Ok(());
    }
    let head = number(&rpc(s, "eth_blockNumber", json!([])).await?)?;
    if head.saturating_sub(block) + 1 < s.config.confirmations {
        return Ok(());
    }
    let success = number(&receipt["status"])? == 1;
    if success {
        let proof = read_certificate(s, &c.contract_address, &c.chain_key).await?;
        ensure!(
            proof.issued_at > 0 && proof.digest == c.digest,
            "Receipt succeeded but registry proof mismatch"
        );
        if let Some(recipient) = &c.recipient_address {
            let nft = read_nft(s, &c.contract_address, &c.chain_key).await?;
            ensure!(
                recipient.eq_ignore_ascii_case(&nft.owner) && nft.locked,
                "NFT recipient or soulbound state mismatch"
            );
        }
        if j.kind == "revoke" {
            ensure!(proof.revoked, "Revocation not reflected on chain");
        }
    }
    let mut tx = conn.begin().await?;
    sqlx::query("UPDATE blockchain_jobs SET state=$2,last_error=$3 WHERE id=$1")
        .bind(j.id)
        .bind(if success { "done" } else { "failed" })
        .bind(if success {
            None
        } else {
            Some("Transaction reverted on Sepolia; correct permissions and retry.")
        })
        .execute(&mut *tx)
        .await?;
    let status = if !success {
        "failed"
    } else if j.kind == "issue" {
        "confirmed"
    } else {
        "revoked"
    };
    sqlx::query("UPDATE certificates SET status=$2,block_number=$3 WHERE id=$1")
        .bind(c.id)
        .bind(status)
        .bind(block as i64)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO audit_logs(action,entity_id,details) VALUES('blockchain.resolved',$1,$2)",
    )
    .bind(c.id)
    .bind(json!({"kind":j.kind,"tx_hash":hash,"status":status}))
    .execute(&mut *tx)
    .await?;
    let (title, body) = if !success {
        (
            "Giao dịch chứng chỉ thất bại",
            "Giao dịch đã revert trên Sepolia. Giảng viên hoặc quản trị viên cần kiểm tra và thử lại.",
        )
    } else if j.kind == "issue" {
        (
            "Chứng chỉ NFT đã được cấp",
            "Giao dịch đã đủ số xác nhận cấu hình. Mở trang xác minh để xem bằng chứng on-chain.",
        )
    } else {
        (
            "Chứng chỉ đã được thu hồi",
            "Chứng chỉ không còn hiệu lực. NFT vẫn thuộc ví của bạn và vẫn ở trạng thái khóa.",
        )
    };
    sqlx::query("INSERT INTO notifications(id,user_id,kind,title,body,link) VALUES($1,$2,'certificate',$3,$4,$5)")
        .bind(Uuid::new_v4())
        .bind(c.user_id)
        .bind(title)
        .bind(body)
        .bind(format!("/verify/{}", c.id))
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    mark_worker_done(s, j.id).await;
    Ok(())
}

fn decode_address(value: &Value) -> anyhow::Result<String> {
    let bytes = hex::decode(
        value
            .as_str()
            .context("Invalid address response")?
            .trim_start_matches("0x"),
    )?;
    ensure!(bytes.len() == 32, "Invalid address ABI result");
    Ok(format!("0x{}", hex::encode(&bytes[12..32])))
}
/// Read-only snapshot used by the management health page. It never signs or sends transactions.
pub async fn system_info(s: &AppState) -> anyhow::Result<Value> {
    ensure!(
        !s.config.rpc_url.is_empty(),
        "Sepolia RPC is not configured"
    );
    ensure!(
        !s.config.contract.is_empty(),
        "Registry contract is not configured"
    );
    network(s, &s.config.contract).await?;
    let chain_id = number(&rpc(s, "eth_chainId", json!([])).await?)?;
    let block = number(&rpc(s, "eth_blockNumber", json!([])).await?)?;
    let code = rpc(s, "eth_getCode", json!([s.config.contract, "latest"])).await?;
    let code_bytes = code
        .as_str()
        .map(|value| value.len().saturating_sub(2) / 2)
        .unwrap_or(0);
    let owner = decode_address(
        &rpc(
            s,
            "eth_call",
            json!([{"to":s.config.contract,"data":call_data("owner()", &[])?},"latest"]),
        )
        .await?,
    )?;
    let issuer = if s.config.private_key.is_empty() {
        Value::Null
    } else {
        let wallet = s
            .config
            .private_key
            .parse::<LocalWallet>()
            .map_err(|_| anyhow::anyhow!("Invalid ISSUER_PRIVATE_KEY"))?;
        let address = format!("{:#x}", wallet.address());
        let padded = format!("0x{:0>64}", hex::encode(wallet.address().as_bytes()));
        let authorized = number(
            &rpc(
                s,
                "eth_call",
                json!([{"to":s.config.contract,"data":call_data("issuers(address)",&[&padded])?},"latest"]),
            )
            .await?,
        )? == 1;
        let balance = U256::from_str_radix(
            rpc(s, "eth_getBalance", json!([address, "latest"]))
                .await?
                .as_str()
                .context("Balance missing")?
                .trim_start_matches("0x"),
            16,
        )?;
        let nonce = number(&rpc(s, "eth_getTransactionCount", json!([address, "pending"])).await?)?;
        json!({
            "address":address,
            "balance_wei":balance.to_string(),
            "balance_eth":ethers_core::utils::format_ether(balance),
            "authorized":authorized,
            "nonce":nonce
        })
    };
    Ok(json!({
        "configured": true,
        "chain_id": chain_id,
        "block_number": block,
        "contract": s.config.contract,
        "code_bytes": code_bytes,
        "owner": owner,
        "issuer": issuer,
        "confirmations": s.config.confirmations
    }))
}

fn decode_string(value: &Value) -> anyhow::Result<String> {
    let bytes = hex::decode(
        value
            .as_str()
            .context("Invalid string response")?
            .trim_start_matches("0x"),
    )?;
    let decoded = ethers_core::abi::decode(&[ethers_core::abi::ParamType::String], &bytes)?;
    decoded[0]
        .clone()
        .into_string()
        .context("Invalid string ABI result")
}
fn decode_u8(value: &Value) -> anyhow::Result<u8> {
    let bytes = hex::decode(
        value
            .as_str()
            .context("Invalid uint response")?
            .trim_start_matches("0x"),
    )?;
    ensure!(bytes.len() == 32, "Invalid uint ABI result");
    Ok(U256::from_big_endian(&bytes).as_u32() as u8)
}
pub async fn token_info(s: &AppState) -> anyhow::Result<Value> {
    ensure!(
        !s.config.token.is_empty(),
        "Token address is not configured"
    );
    ensure!(
        !s.config.treasury.is_empty(),
        "Treasury address is not configured"
    );
    let _: Address = s.config.token.parse()?;
    let _: Address = s.config.treasury.parse()?;
    let code = rpc(s, "eth_getCode", json!([s.config.token, "latest"])).await?;
    ensure!(
        code.as_str().is_some_and(|value| value.len() > 2),
        "No token code at configured address"
    );
    let symbol = decode_string(
        &rpc(
            s,
            "eth_call",
            json!([{"to":s.config.token,"data":call_data("symbol()", &[])?},"latest"]),
        )
        .await?,
    )?;
    let decimals = decode_u8(
        &rpc(
            s,
            "eth_call",
            json!([{"to":s.config.token,"data":call_data("decimals()", &[])?},"latest"]),
        )
        .await?,
    )?;
    Ok(json!({
        "configured": true,
        "chain_id": 11155111,
        "token_address": s.config.token,
        "treasury": s.config.treasury,
        "symbol": symbol,
        "decimals": decimals
    }))
}
#[derive(Debug)]
pub struct PaymentProof {
    pub tx_hash: String,
    pub payer: String,
    pub treasury: String,
    pub amount: U256,
    pub amount_tokens: i64,
    pub block_number: u64,
    pub confirmations: u64,
}
pub async fn verify_token_payment(
    s: &AppState,
    tx_hash: &str,
    payer: &str,
    price_tokens: i64,
) -> anyhow::Result<PaymentProof> {
    ensure!(
        !s.config.token.is_empty() && !s.config.treasury.is_empty(),
        "Paid courses are not configured"
    );
    let hash = tx_hash.trim();
    ensure!(
        hash.len() == 66 && hash.starts_with("0x"),
        "Invalid payment transaction hash"
    );
    let payer_address: Address = payer.parse()?;
    let treasury: Address = s.config.treasury.parse()?;
    let receipt = rpc(s, "eth_getTransactionReceipt", json!([hash])).await?;
    ensure!(!receipt.is_null(), "Payment transaction is not mined yet");
    ensure!(
        receipt["to"]
            .as_str()
            .is_some_and(|value| value.eq_ignore_ascii_case(&s.config.token)),
        "Payment transaction did not call the configured token"
    );
    ensure!(
        number(&receipt["status"])? == 1,
        "Payment transaction failed on chain"
    );
    let block = number(&receipt["blockNumber"])?;
    let canonical = rpc(
        s,
        "eth_getBlockByNumber",
        json!([format!("0x{block:x}"), false]),
    )
    .await?;
    ensure!(
        receipt["blockHash"] == canonical["hash"],
        "Payment receipt is not in the canonical block"
    );
    let head = number(&rpc(s, "eth_blockNumber", json!([])).await?)?;
    let confirmations = head.saturating_sub(block) + 1;
    ensure!(
        confirmations >= s.config.confirmations,
        "Payment needs more confirmations"
    );
    let transaction = rpc(s, "eth_getTransactionByHash", json!([hash])).await?;
    ensure!(!transaction.is_null(), "Payment transaction not found");
    ensure!(
        transaction["from"]
            .as_str()
            .is_some_and(|value| value.eq_ignore_ascii_case(payer)),
        "Payment sender does not match the linked wallet"
    );
    let event_topic = format!(
        "0x{}",
        hex::encode(keccak256(b"Transfer(address,address,uint256)"))
    );
    let required = U256::from(price_tokens as u64) * U256::from(10).pow(U256::from(18));
    let mut matched: Option<U256> = None;
    for log in receipt["logs"].as_array().into_iter().flatten() {
        if !log["address"]
            .as_str()
            .is_some_and(|value| value.eq_ignore_ascii_case(&s.config.token))
        {
            continue;
        }
        let topics = log["topics"].as_array().cloned().unwrap_or_default();
        if topics.len() < 3
            || !topics[0]
                .as_str()
                .is_some_and(|value| value.eq_ignore_ascii_case(&event_topic))
        {
            continue;
        }
        let from_topic = topics[1]
            .as_str()
            .unwrap_or_default()
            .trim_start_matches("0x");
        let to_topic = topics[2]
            .as_str()
            .unwrap_or_default()
            .trim_start_matches("0x");
        let payer_hex = hex::encode(payer_address.as_bytes());
        let treasury_hex = hex::encode(treasury.as_bytes());
        if !from_topic.to_ascii_lowercase().ends_with(&payer_hex)
            || !to_topic.to_ascii_lowercase().ends_with(&treasury_hex)
        {
            continue;
        }
        let data = hex::decode(
            log["data"]
                .as_str()
                .context("Transfer data missing")?
                .trim_start_matches("0x"),
        )?;
        ensure!(data.len() == 32, "Invalid Transfer amount");
        let value = U256::from_big_endian(&data);
        if value >= required {
            matched = Some(value);
            break;
        }
    }
    let amount = matched.context("No matching EDU transfer to treasury")?;
    Ok(PaymentProof {
        tx_hash: hash.to_owned(),
        payer: format!("{payer_address:#x}"),
        treasury: format!("{treasury:#x}"),
        amount,
        amount_tokens: price_tokens,
        block_number: block,
        confirmations,
    })
}

#[derive(serde::Serialize)]
pub struct NftProof {
    pub owner: String,
    pub locked: bool,
    pub token_uri: String,
}
pub async fn read_nft(s: &AppState, address: &str, key: &str) -> anyhow::Result<NftProof> {
    for interface in ["80ac58cd", "b45a3c0e"] {
        let argument = format!("0x{interface}{}", "0".repeat(56));
        let data = call_data("supportsInterface(bytes4)", &[&argument])?;
        let result = rpc(s, "eth_call", json!([{"to":address,"data":data},"latest"])).await?;
        ensure!(
            number(&result)? == 1,
            "Registry must support ERC-721 and ERC-5192"
        );
    }
    let owner = rpc(
        s,
        "eth_call",
        json!([{"to":address,"data":call_data("ownerOf(uint256)",&[key])?},"latest"]),
    )
    .await?;
    let owner_bytes = hex::decode(
        owner
            .as_str()
            .context("Invalid owner")?
            .trim_start_matches("0x"),
    )?;
    ensure!(owner_bytes.len() == 32, "Invalid ERC-721 owner ABI");
    let locked = rpc(
        s,
        "eth_call",
        json!([{"to":address,"data":call_data("locked(uint256)",&[key])?},"latest"]),
    )
    .await?;
    let uri = rpc(
        s,
        "eth_call",
        json!([{"to":address,"data":call_data("tokenURI(uint256)",&[key])?},"latest"]),
    )
    .await?;
    let decoded = ethers_core::abi::decode(
        &[ethers_core::abi::ParamType::String],
        &hex::decode(
            uri.as_str()
                .context("Invalid tokenURI")?
                .trim_start_matches("0x"),
        )?,
    )?;
    let token_uri = decoded[0]
        .clone()
        .into_string()
        .context("Invalid tokenURI type")?;
    Ok(NftProof {
        owner: format!("0x{}", hex::encode(&owner_bytes[12..32])),
        locked: number(&locked)? == 1,
        token_uri,
    })
}
