use edu_bchain_api::{AppState, Config, app, chain, mail, realtime, scanner, seed};
use sqlx::postgres::PgPoolOptions;
#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "edu_bchain_api=info,tower_http=info".into()),
        )
        .init();
    let database_url = std::env::var("DATABASE_URL")
        .map_err(|_| anyhow::anyhow!("DATABASE_URL is required; copy .env.example to .env"))?;
    let db = PgPoolOptions::new()
        .max_connections(10)
        .connect(&database_url)
        .await?;
    sqlx::migrate!("./migrations").run(&db).await?;
    if std::env::args().nth(1).as_deref() == Some("seed") {
        seed::run(&db).await?;
        return Ok(());
    }
    let state = AppState::new(db, Config::from_env()?);
    if std::env::args().nth(1).as_deref() == Some("scanner") {
        scanner::run(state).await?;
        return Ok(());
    }
    let worker_state = state.clone();
    tokio::spawn(async move {
        if let Err(e) = chain::worker(worker_state).await {
            tracing::error!(error=%e,"Blockchain worker stopped");
        }
    });
    let mail_state = state.clone();
    tokio::spawn(async move {
        mail::worker(mail_state.db.clone(), mail_state.mailer.clone()).await;
    });
    let realtime_state = state.clone();
    tokio::spawn(async move {
        realtime::listener(realtime_state).await;
    });
    let bind = std::env::var("BIND_ADDRESS").unwrap_or("127.0.0.1:8080".into());
    let listener = tokio::net::TcpListener::bind(&bind).await?;
    tracing::info!(address=%bind,"Edu-Bchain API ready");
    axum::serve(listener, app(state))
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await?;
    Ok(())
}
