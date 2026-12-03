pub mod auth;
pub mod certificates;
pub mod chain;
pub mod courses;
pub mod error;
pub mod learning;
pub mod notifications;
pub mod reviews;
pub mod seed;
pub mod system;
pub mod wallets;
pub mod wishlist;

use axum::{
    Router,
    http::{HeaderValue, Method},
    middleware,
    routing::{get, post, put},
};
use sqlx::PgPool;
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::Instant,
};
use tower_http::{cors::CorsLayer, limit::RequestBodyLimitLayer, trace::TraceLayer};

#[derive(Clone)]
pub struct Config {
    pub origin: String,
    pub secure_cookie: bool,
    pub rpc_url: String,
    pub contract: String,
    pub trusted_contracts: Vec<String>,
    pub private_key: String,
    pub confirmations: u64,
    pub token: String,
    pub treasury: String,
}
impl Config {
    pub fn from_env() -> anyhow::Result<Self> {
        let chain = std::env::var("CHAIN_ID").unwrap_or("11155111".into());
        anyhow::ensure!(
            chain == "11155111",
            "Only Sepolia chain 11155111 is supported"
        );
        let origin = std::env::var("FRONTEND_ORIGIN").unwrap_or("http://localhost:3000".into());
        let _: HeaderValue = origin.parse()?;
        let contract = std::env::var("CONTRACT_ADDRESS").unwrap_or_default();
        let mut trusted_contracts: Vec<String> = std::env::var("TRUSTED_CONTRACT_ADDRESSES")
            .unwrap_or_default()
            .split(',')
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_lowercase)
            .collect();
        if !contract.is_empty() {
            trusted_contracts.push(contract.to_lowercase());
        }
        for address in &trusted_contracts {
            let parsed: ethers_core::types::Address = address
                .parse()
                .map_err(|_| anyhow::anyhow!("Invalid trusted contract address"))?;
            anyhow::ensure!(
                parsed != ethers_core::types::Address::zero(),
                "Trusted registry cannot be zero address"
            );
        }
        let token = std::env::var("TOKEN_ADDRESS").unwrap_or_default();
        let treasury = std::env::var("TREASURY_ADDRESS").unwrap_or_default();
        for (label, address) in [("token", &token), ("treasury", &treasury)] {
            if address.is_empty() {
                continue;
            }
            let parsed: ethers_core::types::Address = address
                .parse()
                .map_err(|_| anyhow::anyhow!("Invalid {label} address"))?;
            anyhow::ensure!(
                parsed != ethers_core::types::Address::zero(),
                "{label} address cannot be zero"
            );
        }
        Ok(Self {
            origin,
            secure_cookie: std::env::var("COOKIE_SECURE").unwrap_or_default() == "true",
            rpc_url: std::env::var("SEPOLIA_RPC_URL").unwrap_or_default(),
            contract,
            trusted_contracts,
            private_key: std::env::var("ISSUER_PRIVATE_KEY").unwrap_or_default(),
            confirmations: std::env::var("CHAIN_CONFIRMATIONS")
                .unwrap_or("2".into())
                .parse::<u64>()?
                .max(1),
            token,
            treasury,
        })
    }
}
type LoginLimits = Arc<Mutex<HashMap<String, (u32, Instant)>>>;
#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Arc<Config>,
    pub http: reqwest::Client,
    pub login_limits: LoginLimits,
}
impl AppState {
    pub fn new(db: PgPool, config: Config) -> Self {
        Self {
            db,
            config: Arc::new(config),
            http: reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(20))
                .build()
                .expect("HTTP client"),
            login_limits: Arc::new(Mutex::new(HashMap::new())),
        }
    }
}
pub fn app(state: AppState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(
            state
                .config
                .origin
                .parse::<HeaderValue>()
                .expect("validated origin"),
        )
        .allow_credentials(true)
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::DELETE])
        .allow_headers([axum::http::header::CONTENT_TYPE]);
    Router::new()
        .route(
            "/api/health",
            get(|| async { axum::Json(serde_json::json!({"status":"ok","chain_id":11155111})) }),
        )
        .route("/api/auth/register", post(auth::register))
        .route("/api/auth/login", post(auth::login))
        .route("/api/auth/logout", post(auth::logout))
        .route("/api/auth/me", get(auth::me))
        .route("/api/public/stats", get(system::public_stats))
        .route("/api/token/info", get(system::token_info))
        .route("/api/my/profile", put(auth::update_profile))
        .route("/api/my/password", put(auth::update_password))
        .route("/api/my/notifications", get(notifications::mine))
        .route(
            "/api/my/notifications/unread-count",
            get(notifications::unread_count),
        )
        .route(
            "/api/my/notifications/read-all",
            post(notifications::mark_all_read),
        )
        .route(
            "/api/my/notifications/{id}/read",
            post(notifications::mark_read),
        )
        .route("/api/my/wallet", get(wallets::mine))
        .route("/api/my/wallet/challenge", post(wallets::challenge))
        .route("/api/my/wallet/verify", post(wallets::verify))
        .route("/api/courses", get(courses::list).post(courses::create))
        .route(
            "/api/courses/{id}",
            get(courses::detail).put(courses::update),
        )
        .route("/api/courses/{id}/publish", post(courses::publish))
        .route("/api/courses/{id}/price", put(courses::update_price))
        .route("/api/courses/{id}/lessons", post(courses::add_lesson))
        .route(
            "/api/lessons/{id}",
            get(learning::lesson)
                .put(courses::edit_lesson)
                .delete(courses::delete_lesson),
        )
        .route("/api/lessons/{id}/complete", post(learning::complete))
        .route(
            "/api/courses/{id}/questions",
            get(courses::questions).post(courses::add_question),
        )
        .route(
            "/api/questions/{id}",
            put(courses::edit_question).delete(courses::delete_question),
        )
        .route("/api/courses/{id}/enroll", post(learning::enroll))
        .route(
            "/api/courses/{id}/quiz",
            get(learning::quiz).post(learning::submit),
        )
        .route("/api/courses/{id}/quiz/review", get(learning::review))
        .route("/api/courses/{id}/students", get(learning::students))
        .route(
            "/api/courses/{id}/reviews",
            get(reviews::list)
                .post(reviews::upsert)
                .delete(reviews::delete),
        )
        .route(
            "/api/courses/{id}/wishlist",
            post(wishlist::add).delete(wishlist::remove),
        )
        .route("/api/my/wishlist", get(wishlist::mine))
        .route("/api/my/learning", get(learning::my_learning))
        .route("/api/my/certificates", get(certificates::mine))
        .route("/api/courses/{id}/certificate", post(certificates::request))
        .route("/api/certificates/{id}/revoke", post(certificates::revoke))
        .route("/api/certificates/{id}/retry", post(certificates::retry))
        .route("/api/verify/{id}", get(certificates::verify))
        .route("/api/manage/overview", get(courses::overview))
        .route("/api/manage/certificates", get(certificates::manage))
        .route("/api/manage/system", get(system::health))
        .route("/api/manage/jobs", get(system::jobs))
        .route("/api/manage/analytics", get(system::analytics))
        .route("/api/admin/users", get(auth::users))
        .route("/api/admin/users/{id}", put(auth::update_user))
        .route("/api/admin/audit", get(auth::audit))
        .route("/api/admin/audit/export", get(auth::audit_export))
        .layer(middleware::from_fn_with_state(
            state.clone(),
            auth::check_origin,
        ))
        .layer(RequestBodyLimitLayer::new(256 * 1024))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
