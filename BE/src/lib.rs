pub mod admin;
pub mod assignments;
pub mod auth;
pub mod badges;
pub mod certificates;
pub mod chain;
pub mod commerce;
pub mod courses;
pub mod discussions;
pub mod error;
pub mod learning;
pub mod mail;
pub mod notes;
pub mod notifications;
pub mod portfolio;
pub mod realtime;
pub mod resources;
pub mod reviews;
pub mod scanner;
pub mod search;
pub mod sections;
pub mod seed;
pub mod storage;
pub mod system;
pub mod twofa;
pub mod uploads;
pub mod wallets;
pub mod wishlist;

use axum::{
    Router,
    http::{HeaderValue, Method},
    middleware,
    routing::{delete, get, post, put},
};
use base64::Engine;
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
    pub app_base_url: String,
    pub app_env: String,
    pub encryption_key: [u8; 32],
    pub s3: Option<storage::S3Settings>,
    pub smtp: Option<mail::SmtpSettings>,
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
        let encryption_key = match std::env::var("APP_ENCRYPTION_KEY") {
            Ok(value) if !value.trim().is_empty() => decode_key(&value)?,
            _ => [0u8; 32],
        };
        let app_env = std::env::var("APP_ENV").unwrap_or("development".into());
        if app_env == "production" && encryption_key == [0u8; 32] {
            anyhow::bail!("APP_ENCRYPTION_KEY is required in production");
        }
        let s3 = match (
            std::env::var("S3_BUCKET"),
            std::env::var("S3_ACCESS_KEY_ID"),
            std::env::var("S3_SECRET_ACCESS_KEY"),
        ) {
            (Ok(bucket), Ok(access_key), Ok(secret_key))
                if !bucket.is_empty() && !access_key.is_empty() && !secret_key.is_empty() =>
            {
                Some(storage::S3Settings {
                    endpoint: std::env::var("S3_ENDPOINT").ok().filter(|v| !v.is_empty()),
                    region: std::env::var("S3_REGION").unwrap_or("us-east-1".into()),
                    bucket,
                    access_key,
                    secret_key,
                })
            }
            _ => None,
        };
        let smtp = match (std::env::var("SMTP_HOST"), std::env::var("SMTP_FROM")) {
            (Ok(host), Ok(from)) if !host.is_empty() && !from.is_empty() => {
                Some(mail::SmtpSettings {
                    host,
                    port: std::env::var("SMTP_PORT")
                        .unwrap_or("587".into())
                        .parse::<u16>()?,
                    username: std::env::var("SMTP_USERNAME")
                        .ok()
                        .filter(|v| !v.is_empty()),
                    password: std::env::var("SMTP_PASSWORD")
                        .ok()
                        .filter(|v| !v.is_empty()),
                    from,
                    tls: std::env::var("SMTP_TLS")
                        .unwrap_or("true".into())
                        .eq_ignore_ascii_case("true"),
                })
            }
            _ => None,
        };
        Ok(Self {
            origin: origin.clone(),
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
            app_base_url: std::env::var("APP_BASE_URL").unwrap_or(origin),
            app_env,
            encryption_key,
            s3,
            smtp,
        })
    }
}

fn decode_key(value: &str) -> anyhow::Result<[u8; 32]> {
    let trimmed = value.trim();
    // A 64-character hex key is also valid base64, so prefer hex when it is unambiguous.
    let raw = if trimmed.len() == 64 && trimmed.chars().all(|c| c.is_ascii_hexdigit()) {
        hex::decode(trimmed)
            .map_err(|_| anyhow::anyhow!("APP_ENCRYPTION_KEY must be base64 or hex"))?
    } else {
        base64::engine::general_purpose::STANDARD
            .decode(trimmed)
            .or_else(|_| hex::decode(trimmed))
            .map_err(|_| anyhow::anyhow!("APP_ENCRYPTION_KEY must be base64 or hex"))?
    };
    anyhow::ensure!(raw.len() == 32, "APP_ENCRYPTION_KEY must be 32 bytes");
    let mut key = [0u8; 32];
    key.copy_from_slice(&raw);
    Ok(key)
}

#[cfg(test)]
mod key_tests {
    use super::decode_key;
    use base64::Engine;

    #[test]
    fn accepts_hex_and_base64_keys() {
        let hex_key = "11".repeat(32);
        assert_eq!(decode_key(&hex_key).unwrap(), [0x11; 32]);
        let base64_key = base64::engine::general_purpose::STANDARD.encode([0x22; 32]);
        assert_eq!(decode_key(&base64_key).unwrap(), [0x22; 32]);
    }
}

type LoginLimits = Arc<Mutex<HashMap<String, (u32, Instant)>>>;
#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Arc<Config>,
    pub http: reqwest::Client,
    pub login_limits: LoginLimits,
    pub storage: Arc<dyn storage::Storage>,
    pub mailer: Arc<dyn mail::Mailer>,
    pub twofa: Arc<twofa::TwoFactor>,
    pub realtime: tokio::sync::broadcast::Sender<serde_json::Value>,
}
impl AppState {
    pub fn new(db: PgPool, config: Config) -> Self {
        let storage: Arc<dyn storage::Storage> = match &config.s3 {
            Some(settings) => Arc::new(storage::S3Storage::new(settings)),
            None => Arc::new(storage::MemoryStorage::default()),
        };
        let mailer: Arc<dyn mail::Mailer> = match &config.smtp {
            Some(settings) => match mail::SmtpMailer::new(settings) {
                Ok(mailer) => Arc::new(mailer),
                Err(error) => {
                    tracing::error!(error=%error, "SMTP configuration is invalid; using memory mailer");
                    Arc::new(mail::MemoryMailer::default())
                }
            },
            None => Arc::new(mail::MemoryMailer::default()),
        };
        let twofa = Arc::new(twofa::TwoFactor::new(config.encryption_key));
        let (realtime, _) = tokio::sync::broadcast::channel(256);
        Self {
            db,
            config: Arc::new(config),
            http: reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(20))
                .build()
                .expect("HTTP client"),
            login_limits: Arc::new(Mutex::new(HashMap::new())),
            storage,
            mailer,
            twofa,
            realtime,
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
    let limited = Router::new()
        .route(
            "/api/health",
            get(|| async { axum::Json(serde_json::json!({"status":"ok","chain_id":11155111})) }),
        )
        .route("/ws", get(realtime::ws))
        .route("/api/auth/register", post(auth::register))
        .route("/api/auth/login", post(auth::login))
        .route("/api/auth/logout", post(auth::logout))
        .route("/api/auth/me", get(auth::me))
        .route("/api/auth/verify-email", post(auth::verify_email))
        .route(
            "/api/auth/resend-verification",
            post(auth::resend_verification),
        )
        .route("/api/auth/forgot-password", post(auth::forgot_password))
        .route("/api/auth/reset-password", post(auth::reset_password))
        .route("/api/auth/2fa/verify", post(auth::two_factor_verify))
        .route("/api/public/stats", get(system::public_stats))
        .route("/api/token/info", get(system::token_info))
        .route("/api/my/profile", put(auth::update_profile))
        .route("/api/my/password", put(auth::update_password))
        .route("/api/my/2fa/status", get(auth::two_factor_status))
        .route("/api/my/2fa/setup", post(auth::two_factor_setup))
        .route("/api/my/2fa/enable", post(auth::two_factor_enable))
        .route("/api/my/2fa/disable", post(auth::two_factor_disable))
        .route("/api/my/sessions", get(auth::my_sessions))
        .route("/api/my/sessions/{id}", delete(auth::revoke_session))
        .route("/api/my/login-history", get(auth::login_history))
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
        .route("/api/courses/recommended", get(courses::recommended))
        .route("/api/search", get(search::search))
        .route("/api/categories", get(admin::categories))
        .route(
            "/api/courses/{id}",
            get(courses::detail).put(courses::update),
        )
        .route("/api/courses/{id}/publish", post(courses::publish))
        .route("/api/courses/{id}/price", put(courses::update_price))
        .route("/api/courses/{id}/cover", put(courses::set_cover))
        .route(
            "/api/courses/{id}/sections",
            get(sections::list).post(sections::create),
        )
        .route("/api/courses/{id}/sections/reorder", put(sections::reorder))
        .route(
            "/api/sections/{id}",
            put(sections::update).delete(sections::remove),
        )
        .route("/api/courses/{id}/lessons", post(courses::add_lesson))
        .route(
            "/api/lessons/{id}",
            get(learning::lesson)
                .put(courses::edit_lesson)
                .delete(courses::delete_lesson),
        )
        .route("/api/lessons/{id}/section", post(courses::assign_section))
        .route("/api/lessons/{id}/complete", post(learning::complete))
        .route(
            "/api/lessons/{id}/resources",
            get(resources::list).post(resources::create),
        )
        .route(
            "/api/resources/{id}",
            put(resources::update).delete(resources::remove),
        )
        .route(
            "/api/lessons/{id}/note",
            get(notes::get_note)
                .put(notes::put_note)
                .delete(notes::delete_note),
        )
        .route(
            "/api/lessons/{id}/bookmark",
            get(notes::bookmark_status)
                .post(notes::add_bookmark)
                .delete(notes::remove_bookmark),
        )
        .route("/api/my/notes", get(notes::my_notes))
        .route("/api/my/bookmarks", get(notes::my_bookmarks))
        .route(
            "/api/courses/{id}/questions",
            get(courses::questions).post(courses::add_question),
        )
        .route(
            "/api/questions/{id}",
            put(courses::edit_question).delete(courses::delete_question),
        )
        .route(
            "/api/courses/{id}/discussions",
            get(discussions::list_discussions).post(discussions::create_discussion),
        )
        .route(
            "/api/discussions/{id}",
            get(discussions::discussion_detail).delete(discussions::delete_discussion),
        )
        .route("/api/discussions/{id}/answers", post(discussions::answer))
        .route("/api/discussions/{id}/resolve", post(discussions::resolve))
        .route(
            "/api/courses/{id}/announcements",
            get(discussions::list_announcements).post(discussions::create_announcement),
        )
        .route(
            "/api/announcements/{id}",
            delete(discussions::delete_announcement),
        )
        .route(
            "/api/my/system-announcements",
            get(discussions::my_system_announcements),
        )
        .route(
            "/api/courses/{id}/assignments",
            get(assignments::list_for_course).post(assignments::create),
        )
        .route(
            "/api/assignments/{id}",
            get(assignments::detail)
                .put(assignments::update)
                .delete(assignments::remove),
        )
        .route("/api/assignments/{id}/submit", post(assignments::submit))
        .route(
            "/api/assignments/{id}/submissions",
            get(assignments::submissions),
        )
        .route("/api/submissions/{id}/grade", put(assignments::grade))
        .route("/api/my/assignments", get(assignments::my_assignments))
        .route("/api/courses/{id}/enroll", post(learning::enroll))
        .route(
            "/api/courses/{id}/quiz",
            get(learning::quiz).post(learning::submit),
        )
        .route("/api/courses/{id}/quiz/review", get(learning::review))
        .route("/api/courses/{id}/students", get(learning::students))
        .route("/api/my/transcript", get(learning::transcript))
        .route("/api/courses/{id}/grades", get(learning::gradebook))
        .route(
            "/api/courses/{id}/grades/export",
            get(learning::gradebook_csv),
        )
        .route(
            "/api/courses/{id}/reviews",
            get(reviews::list)
                .post(reviews::upsert)
                .delete(reviews::delete),
        )
        .route("/api/reviews/{id}/reply", put(reviews::reply))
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
        .route(
            "/api/certificates/{id}/revocation-request",
            post(certificates::request_revocation),
        )
        .route("/api/certificates/{id}/pdf", get(certificates::pdf))
        .route("/api/verify/{id}", get(certificates::verify))
        .route("/api/instructors/{id}", get(portfolio::instructor))
        .route("/api/public/portfolio/{slug}", get(portfolio::portfolio))
        .route("/api/manage/overview", get(courses::overview))
        .route("/api/manage/certificates", get(certificates::manage))
        .route("/api/manage/system", get(system::health))
        .route("/api/manage/scanner", get(scanner::health))
        .route("/api/chain-events", get(scanner::events))
        .route("/api/manage/jobs", get(system::jobs))
        .route("/api/manage/analytics", get(system::analytics))
        .route("/api/manage/revenue", get(commerce::revenue))
        .route("/api/manage/revenue/export", get(commerce::revenue_csv))
        .route(
            "/api/manage/coupons",
            get(commerce::list_coupons).post(commerce::create_coupon),
        )
        .route(
            "/api/manage/coupons/{id}",
            put(commerce::update_coupon).delete(commerce::delete_coupon),
        )
        .route("/api/courses/{id}/coupon", post(commerce::preview))
        .route("/api/my/badges", get(badges::mine))
        .route("/api/my/streak", get(badges::streak))
        .route("/api/admin/users", get(auth::users))
        .route("/api/admin/users/{id}", put(auth::update_user))
        .route("/api/admin/audit", get(auth::audit))
        .route("/api/admin/audit/export", get(auth::audit_export))
        .route("/api/admin/categories", post(admin::create_category))
        .route(
            "/api/admin/categories/{name}",
            put(admin::update_category).delete(admin::delete_category),
        )
        .route("/api/admin/courses/pending", get(admin::pending_courses))
        .route("/api/admin/courses/{id}/review", post(admin::review_course))
        .route(
            "/api/admin/announcements",
            get(admin::system_announcements).post(admin::create_system_announcement),
        )
        .route(
            "/api/admin/announcements/{id}/toggle",
            post(admin::toggle_system_announcement),
        )
        .route(
            "/api/admin/certificates/batch",
            post(admin::batch_certificates),
        )
        .route("/api/admin/certificates/batches", get(admin::batches))
        .route(
            "/api/admin/revocations",
            get(certificates::revocation_requests),
        )
        .route(
            "/api/admin/revocations/{id}",
            post(certificates::review_revocation),
        )
        .layer(RequestBodyLimitLayer::new(256 * 1024));
    let uploads = Router::new()
        .route("/api/uploads", post(uploads::upload))
        .route("/api/files", get(uploads::presign))
        .layer(axum::extract::DefaultBodyLimit::max(26 * 1024 * 1024));
    limited
        .merge(uploads)
        .layer(middleware::from_fn_with_state(
            state.clone(),
            auth::check_origin,
        ))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
