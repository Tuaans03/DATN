use crate::{
    AppState,
    auth::{self, User},
    chain,
    error::Result,
};
use axum::{
    Json,
    extract::{Query, State},
};
use serde::Deserialize;
use serde_json::{Value, json};

pub async fn health(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let chain_info = match chain::system_info(&s).await {
        Ok(value) => value,
        Err(error) => json!({"configured": false, "error": error.to_string()}),
    };
    let stats: Value = sqlx::query_scalar(
        "SELECT json_build_object(
            'users',(SELECT count(*) FROM users),
            'courses',(SELECT count(*) FROM courses),
            'enrollments',(SELECT count(*) FROM enrollments),
            'certificates',(SELECT count(*) FROM certificates),
            'certificates_confirmed',(SELECT count(*) FROM certificates WHERE status='confirmed'),
            'certificates_revoked',(SELECT count(*) FROM certificates WHERE status='revoked'),
            'jobs_pending',(SELECT count(*) FROM blockchain_jobs WHERE state IN ('queued','submitted')),
            'jobs_failed',(SELECT count(*) FROM blockchain_jobs WHERE state='failed')
        )",
    )
    .fetch_one(&s.db)
    .await?;
    let worker: Option<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
            SELECT issuer,chain_id,last_seen,last_processed_at,last_job_id,last_error,
            EXTRACT(EPOCH FROM (now()-last_seen))::bigint AS age_seconds
            FROM worker_status WHERE id=1
        ) t",
    )
    .fetch_optional(&s.db)
    .await?;
    Ok(Json(json!({
        "chain": chain_info,
        "worker": worker,
        "stats": stats,
        "config": {
            "confirmations": s.config.confirmations,
            "rpc_configured": !s.config.rpc_url.is_empty(),
            "contract_configured": !s.config.contract.is_empty(),
            "signer_configured": !s.config.private_key.is_empty(),
            "trusted_registries": s.config.trusted_contracts.len()
        }
    })))
}

pub async fn public_stats(State(s): State<AppState>) -> Result<Json<Value>> {
    let data: Value = sqlx::query_scalar(
        "SELECT json_build_object(
            'courses',(SELECT count(*) FROM courses WHERE published),
            'lessons',(SELECT count(*) FROM lessons l JOIN courses c ON c.id=l.course_id WHERE c.published),
            'students',(SELECT count(DISTINCT e.user_id) FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE c.published),
            'certificates',(SELECT count(*) FROM certificates WHERE status IN ('confirmed','revoked')),
            'certificates_confirmed',(SELECT count(*) FROM certificates WHERE status='confirmed')
        )",
    )
    .fetch_one(&s.db)
    .await?;
    Ok(Json(data))
}

pub async fn token_info(State(s): State<AppState>) -> Result<Json<Value>> {
    match chain::token_info(&s).await {
        Ok(info) => Ok(Json(info)),
        Err(error) => Ok(Json(json!({
            "configured": false,
            "error": error.to_string(),
            "chain_id": 11155111
        }))),
    }
}

pub async fn analytics(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let admin = u.role == "admin";
    let totals: Value = sqlx::query_scalar(
        "SELECT json_build_object(
            'courses',(SELECT count(*) FROM courses c WHERE $1 OR c.instructor_id=$2),
            'published',(SELECT count(*) FROM courses c WHERE ($1 OR c.instructor_id=$2) AND c.published),
            'enrollments',(SELECT count(*) FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE $1 OR c.instructor_id=$2),
            'students',(SELECT count(DISTINCT e.user_id) FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE $1 OR c.instructor_id=$2),
            'attempts',(SELECT count(*) FROM quiz_attempts qa JOIN courses c ON c.id=qa.course_id WHERE $1 OR c.instructor_id=$2),
            'passed_attempts',(SELECT count(*) FROM quiz_attempts qa JOIN courses c ON c.id=qa.course_id WHERE ($1 OR c.instructor_id=$2) AND qa.passed),
            'certificates',(SELECT count(*) FROM certificates ce JOIN courses c ON c.id=ce.course_id WHERE $1 OR c.instructor_id=$2),
            'certificates_confirmed',(SELECT count(*) FROM certificates ce JOIN courses c ON c.id=ce.course_id WHERE ($1 OR c.instructor_id=$2) AND ce.status='confirmed'),
            'certificates_revoked',(SELECT count(*) FROM certificates ce JOIN courses c ON c.id=ce.course_id WHERE ($1 OR c.instructor_id=$2) AND ce.status='revoked')
        )",
    )
    .bind(admin)
    .bind(u.id)
    .fetch_one(&s.db)
    .await?;
    let attempts = totals["attempts"].as_i64().unwrap_or(0);
    let passed = totals["passed_attempts"].as_i64().unwrap_or(0);
    let pass_rate = if attempts > 0 {
        passed * 100 / attempts
    } else {
        0
    };
    let courses: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
            SELECT c.id,c.title,c.published,c.created_at,
                   (SELECT count(*) FROM enrollments e WHERE e.course_id=c.id) AS students,
                   (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lessons,
                   (SELECT count(*) FROM quiz_attempts qa WHERE qa.course_id=c.id) AS attempts,
                   (SELECT count(*) FROM quiz_attempts qa WHERE qa.course_id=c.id AND qa.passed) AS passes,
                   (SELECT count(*) FROM certificates ce WHERE ce.course_id=c.id) AS certificates
            FROM courses c WHERE $1 OR c.instructor_id=$2
            ORDER BY students DESC, c.created_at DESC LIMIT 20
        ) t",
    )
    .bind(admin)
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    let monthly: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
            SELECT to_char(date_trunc('month', e.created_at),'YYYY-MM') AS month,
                   count(*) AS enrollments
            FROM enrollments e JOIN courses c ON c.id=e.course_id
            WHERE $1 OR c.instructor_id=$2
            GROUP BY 1 ORDER BY 1 DESC LIMIT 6
        ) t",
    )
    .bind(admin)
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(
        json!({"totals":totals,"pass_rate":pass_rate,"courses":courses,"monthly":monthly}),
    ))
}

#[derive(Deserialize)]
pub struct JobsQuery {
    pub state: Option<String>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

pub async fn jobs(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<JobsQuery>,
) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let page = q.page.unwrap_or(1).max(1);
    let limit = q.limit.unwrap_or(20).clamp(1, 100);
    let offset = (page - 1) * limit;
    let state = q
        .state
        .filter(|value| ["queued", "submitted", "done", "failed"].contains(&value.as_str()));
    let admin = u.role == "admin";
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
            SELECT j.id,j.certificate_id,j.kind,j.state,j.attempts,j.last_error,
                   j.available_at,j.created_at,j.tx_hash,ce.course_title,
                   ce.recipient_address,ce.chain_key AS token_id_hex,u.name AS learner_name
            FROM blockchain_jobs j
            JOIN certificates ce ON ce.id=j.certificate_id
            JOIN courses c ON c.id=ce.course_id
            JOIN users u ON u.id=ce.user_id
            WHERE ($1 OR c.instructor_id=$2) AND ($3::text IS NULL OR j.state=$3)
            ORDER BY j.created_at DESC LIMIT $4 OFFSET $5
        ) t",
    )
    .bind(admin)
    .bind(u.id)
    .bind(state.as_deref())
    .bind(limit)
    .bind(offset)
    .fetch_all(&s.db)
    .await?;
    let total: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM blockchain_jobs j
         JOIN certificates ce ON ce.id=j.certificate_id
         JOIN courses c ON c.id=ce.course_id
         WHERE ($1 OR c.instructor_id=$2) AND ($3::text IS NULL OR j.state=$3)",
    )
    .bind(admin)
    .bind(u.id)
    .bind(state.as_deref())
    .fetch_one(&s.db)
    .await?;
    Ok(Json(
        json!({"items":rows,"total":total,"page":page,"limit":limit}),
    ))
}
