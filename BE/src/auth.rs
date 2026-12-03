use crate::{
    AppState,
    error::{ApiError, Result},
    twofa::TwoFactor,
};
use argon2::{
    Argon2, PasswordHasher, PasswordVerifier,
    password_hash::{PasswordHash, SaltString, rand_core::OsRng},
};
use axum::{
    Json,
    extract::{FromRequestParts, Path, Query, Request, State},
    http::{HeaderMap, StatusCode, header, request::Parts},
    middleware::Next,
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use sqlx::PgPool;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct User {
    pub id: Uuid,
    pub email: String,
    pub name: String,
    pub role: String,
    pub active: bool,
    pub email_verified: bool,
    pub bio: Option<String>,
    pub headline: Option<String>,
    pub avatar_key: Option<String>,
    pub public_slug: Option<String>,
    pub portfolio_public: bool,
    pub totp_enabled: bool,
}
impl FromRequestParts<AppState> for User {
    type Rejection = ApiError;
    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self> {
        let token = session_token(&parts.headers).ok_or_else(ApiError::unauthorized)?;
        sqlx::query_as::<_,User>("SELECT u.id,u.email,u.name,u.role,u.active,u.email_verified,u.bio,u.headline,u.avatar_key,u.public_slug,u.portfolio_public,u.totp_enabled FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active")
   .bind(token_hash(&token)).fetch_optional(&state.db).await?.ok_or_else(ApiError::unauthorized)
    }
}
pub fn require_verified(u: &User) -> Result<()> {
    if u.email_verified {
        Ok(())
    } else {
        Err(ApiError::forbidden_msg(
            "Hãy xác minh email trước khi thực hiện thao tác này.",
        ))
    }
}
pub fn token_hash(s: &str) -> String {
    hex::encode(Sha256::digest(s.as_bytes()))
}
fn session_token(h: &HeaderMap) -> Option<String> {
    h.get(header::COOKIE)?
        .to_str()
        .ok()?
        .split(';')
        .find_map(|v| v.trim().strip_prefix("edu_session=").map(str::to_owned))
}
pub async fn check_origin(State(s): State<AppState>, req: Request, next: Next) -> Result<Response> {
    if !matches!(
        *req.method(),
        axum::http::Method::GET | axum::http::Method::HEAD | axum::http::Method::OPTIONS
    ) {
        if let Some(origin) = req.headers().get(header::ORIGIN) {
            if origin.to_str().ok() != Some(s.config.origin.as_str()) {
                return Err(ApiError::forbidden());
            }
        }
    }
    Ok(next.run(req).await)
}
pub fn manager(u: &User) -> Result<()> {
    if u.role == "admin" || u.role == "instructor" {
        Ok(())
    } else {
        Err(ApiError::forbidden())
    }
}
pub fn admin(u: &User) -> Result<()> {
    if u.role == "admin" {
        Ok(())
    } else {
        Err(ApiError::forbidden())
    }
}
pub fn student(u: &User) -> Result<()> {
    if u.role == "student" {
        Ok(())
    } else {
        Err(ApiError::bad("Chức năng này dành cho tài khoản người học."))
    }
}
pub fn text(s: &str, min: usize, max: usize, label: &str) -> Result<String> {
    let v = s.trim();
    if v.chars().count() < min || v.chars().count() > max {
        return Err(ApiError::bad(format!(
            "{label} cần từ {min} đến {max} ký tự."
        )));
    }
    Ok(v.to_owned())
}
fn email(s: &str) -> Result<String> {
    let e = s.trim().to_lowercase();
    if e.len() > 254
        || e.contains(char::is_whitespace)
        || !e.contains('@')
        || e.starts_with('@')
        || e.ends_with('@')
    {
        return Err(ApiError::bad("Email không hợp lệ."));
    }
    Ok(e)
}
pub fn hash_password(password: &str) -> anyhow::Result<String> {
    Ok(Argon2::default()
        .hash_password(password.as_bytes(), &SaltString::generate(&mut OsRng))
        .map_err(|e| anyhow::anyhow!("{e}"))?
        .to_string())
}
#[derive(Deserialize)]
pub struct Credentials {
    pub email: String,
    pub password: String,
}
#[derive(Deserialize)]
pub struct Registration {
    pub email: String,
    pub password: String,
    pub name: String,
}
#[derive(Deserialize)]
pub struct PageQuery {
    pub page: Option<i64>,
    pub limit: Option<i64>,
}
impl PageQuery {
    pub fn bounds(&self) -> (i64, i64, i64) {
        let page = self.page.unwrap_or(1).max(1);
        let limit = self.limit.unwrap_or(20).clamp(1, 100);
        (page, limit, (page - 1) * limit)
    }
}
#[derive(Deserialize)]
pub struct ProfileUpdate {
    pub name: String,
    pub bio: Option<String>,
    pub headline: Option<String>,
    pub avatar_key: Option<String>,
    pub public_slug: Option<String>,
    pub portfolio_public: Option<bool>,
}
#[derive(Deserialize)]
pub struct PasswordUpdate {
    pub current_password: String,
    pub new_password: String,
}
fn rate_limit(s: &AppState, key: String) -> Result<()> {
    let mut map = s
        .login_limits
        .lock()
        .map_err(|_| ApiError::unavailable("Hãy thử lại."))?;
    map.retain(|_, (_, t)| t.elapsed().as_secs() < 60);
    if map.len() > 10000 {
        return Err(ApiError(
            StatusCode::TOO_MANY_REQUESTS,
            "Vui lòng thử lại sau.".into(),
        ));
    }
    let entry = map.entry(key).or_insert((0, std::time::Instant::now()));
    entry.0 += 1;
    if entry.0 > 10 {
        return Err(ApiError(
            StatusCode::TOO_MANY_REQUESTS,
            "Quá nhiều lần thử. Hãy đợi 60 giây.".into(),
        ));
    }
    Ok(())
}
fn client_meta(headers: &HeaderMap) -> (Option<String>, Option<String>) {
    let agent = headers
        .get(header::USER_AGENT)
        .and_then(|v| v.to_str().ok())
        .map(|v| v.chars().take(300).collect::<String>());
    let ip = headers
        .get("x-forwarded-for")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(',').next())
        .map(|v| v.trim().chars().take(64).collect::<String>());
    (agent, ip)
}
async fn make_session(
    s: &AppState,
    u: User,
    headers: &HeaderMap,
) -> Result<(HeaderMap, Json<User>)> {
    let token = format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple());
    let (agent, ip) = client_meta(headers);
    sqlx::query("DELETE FROM sessions WHERE expires_at<now()")
        .execute(&s.db)
        .await?;
    sqlx::query("INSERT INTO sessions(id,token_hash,user_id,expires_at,user_agent,ip) VALUES($1,$2,$3,now()+interval '12 hours',$4,$5)")
        .bind(Uuid::new_v4())
        .bind(token_hash(&token))
        .bind(u.id)
        .bind(agent)
        .bind(ip)
        .execute(&s.db)
        .await?;
    let secure = if s.config.secure_cookie {
        "; Secure"
    } else {
        ""
    };
    let mut headers = HeaderMap::new();
    headers.insert(
        header::SET_COOKIE,
        format!("edu_session={token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200{secure}")
            .parse()
            .unwrap(),
    );
    Ok((headers, Json(u)))
}
async fn record_login(
    s: &AppState,
    user_id: Option<Uuid>,
    email: &str,
    success: bool,
    headers: &HeaderMap,
) {
    let (agent, ip) = client_meta(headers);
    let _ = sqlx::query(
        "INSERT INTO login_events(user_id,email,success,ip,user_agent) VALUES($1,$2,$3,$4,$5)",
    )
    .bind(user_id)
    .bind(email)
    .bind(success)
    .bind(ip)
    .bind(agent)
    .execute(&s.db)
    .await;
}
pub async fn issue_token(
    db: &PgPool,
    user_id: Uuid,
    kind: &str,
    ttl_seconds: i64,
) -> anyhow::Result<String> {
    let raw = format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple());
    sqlx::query(
        "INSERT INTO auth_tokens(token_hash,user_id,kind,expires_at)
         VALUES($1,$2,$3,now()+make_interval(secs=>$4))",
    )
    .bind(token_hash(&raw))
    .bind(user_id)
    .bind(kind)
    .bind(ttl_seconds)
    .execute(db)
    .await?;
    Ok(raw)
}
pub async fn consume_token(db: &PgPool, raw: &str, kind: &str) -> anyhow::Result<Option<Uuid>> {
    let user_id: Option<Uuid> = sqlx::query_scalar(
        "UPDATE auth_tokens SET used_at=now()
         WHERE token_hash=$1 AND kind=$2 AND used_at IS NULL AND expires_at>now()
         RETURNING user_id",
    )
    .bind(token_hash(raw))
    .bind(kind)
    .fetch_optional(db)
    .await?;
    Ok(user_id)
}
async fn send_verification(s: &AppState, user: &User) -> anyhow::Result<()> {
    let token = issue_token(&s.db, user.id, "verify_email", 24 * 3600).await?;
    let url = format!(
        "{}/verify-email?token={}",
        s.config.app_base_url.trim_end_matches('/'),
        token
    );
    let html = crate::mail::layout(
        "Xác minh email của bạn",
        "Chào bạn, hãy xác minh địa chỉ email để mở khóa ghi danh, thanh toán và yêu cầu chứng chỉ.",
        &format!(
            r#"<p style="line-height:1.7;color:#4b5568">Liên kết có hiệu lực trong 24 giờ. Nếu bạn không tạo tài khoản Edu-Bchain, hãy bỏ qua email này.</p><p style="font-size:12px;color:#8b93a7;word-break:break-all">{url}</p>"#
        ),
        Some(("Xác minh email", &url)),
    );
    crate::mail::enqueue(
        &s.db,
        &user.email,
        "Xác minh email Edu-Bchain",
        &html,
        &format!("Xác minh email Edu-Bchain: {url}"),
    )
    .await?;
    Ok(())
}
async fn send_reset(s: &AppState, user: &User) -> anyhow::Result<()> {
    let token = issue_token(&s.db, user.id, "reset_password", 3600).await?;
    let url = format!(
        "{}/reset-password?token={}",
        s.config.app_base_url.trim_end_matches('/'),
        token
    );
    let html = crate::mail::layout(
        "Đặt lại mật khẩu",
        "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản Edu-Bchain của bạn.",
        &format!(
            r#"<p style="line-height:1.7;color:#4b5568">Liên kết có hiệu lực trong 60 phút và chỉ dùng một lần. Nếu bạn không yêu cầu, hãy bỏ qua email này; mật khẩu hiện tại vẫn giữ nguyên.</p><p style="font-size:12px;color:#8b93a7;word-break:break-all">{url}</p>"#
        ),
        Some(("Đặt lại mật khẩu", &url)),
    );
    crate::mail::enqueue(
        &s.db,
        &user.email,
        "Đặt lại mật khẩu Edu-Bchain",
        &html,
        &format!("Đặt lại mật khẩu Edu-Bchain: {url}"),
    )
    .await?;
    Ok(())
}
pub async fn register(
    State(s): State<AppState>,
    headers: HeaderMap,
    Json(r): Json<Registration>,
) -> Result<(HeaderMap, Json<User>)> {
    let email = email(&r.email)?;
    rate_limit(&s, format!("register:{email}"))?;
    let name = text(&r.name, 2, 100, "Họ tên")?;
    if r.password.len() < 10 || r.password.len() > 128 {
        return Err(ApiError::bad("Mật khẩu cần từ 10 đến 128 byte."));
    }
    let hash = tokio::task::spawn_blocking(move || hash_password(&r.password))
        .await
        .map_err(|_| ApiError::unavailable("Không thể tạo tài khoản."))?
        .map_err(|_| ApiError::unavailable("Không thể tạo tài khoản."))?;
    let u=sqlx::query_as::<_,User>("INSERT INTO users(id,email,name,password_hash,email_verified) VALUES($1,$2,$3,$4,false) RETURNING id,email,name,role,active,email_verified,bio,headline,avatar_key,public_slug,portfolio_public,totp_enabled").bind(Uuid::new_v4()).bind(email).bind(name).bind(hash).fetch_one(&s.db).await?;
    if let Err(error) = send_verification(&s, &u).await {
        tracing::warn!(error=%error, "cannot enqueue verification email");
    }
    record_login(&s, Some(u.id), &u.email, true, &headers).await;
    make_session(&s, u, &headers).await
}
pub async fn login(
    State(s): State<AppState>,
    headers: HeaderMap,
    Json(r): Json<Credentials>,
) -> Result<Response> {
    let email = email(&r.email)?;
    rate_limit(&s, format!("login:{email}"))?;
    if r.password.len() > 128 {
        record_login(&s, None, &email, false, &headers).await;
        return Err(ApiError::unauthorized());
    }
    let row: Option<(Uuid, String)> =
        sqlx::query_as("SELECT id,password_hash FROM users WHERE email=$1 AND active")
            .bind(&email)
            .fetch_optional(&s.db)
            .await?;
    let (id, hash) = if let Some(row) = row {
        row
    } else {
        // Pay the password hashing cost for unknown accounts, too.
        let dummy = "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRmb3JkdW1teQ$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
        (Uuid::nil(), dummy.to_owned())
    };
    let valid = tokio::task::spawn_blocking(move || {
        PasswordHash::new(&hash).ok().is_some_and(|h| {
            Argon2::default()
                .verify_password(r.password.as_bytes(), &h)
                .is_ok()
        })
    })
    .await
    .unwrap_or(false);
    if !valid || id.is_nil() {
        record_login(&s, None, &email, false, &headers).await;
        return Err(ApiError(
            StatusCode::UNAUTHORIZED,
            "Email hoặc mật khẩu không đúng.".into(),
        ));
    }
    let u = sqlx::query_as::<_, User>(
        "SELECT id,email,name,role,active,email_verified,bio,headline,avatar_key,public_slug,portfolio_public,totp_enabled FROM users WHERE id=$1 AND active",
    )
    .bind(id)
    .fetch_one(&s.db)
    .await?;
    if u.totp_enabled {
        let challenge = issue_token(&s.db, u.id, "2fa", 300)
            .await
            .map_err(|_| ApiError::unavailable("Không thể tạo thử thách 2FA."))?;
        record_login(&s, Some(u.id), &u.email, false, &headers).await;
        return Ok(Json(json!({
            "two_factor_required": true,
            "challenge_id": challenge
        }))
        .into_response());
    }
    record_login(&s, Some(u.id), &u.email, true, &headers).await;
    let (cookie, user) = make_session(&s, u, &headers).await?;
    Ok((cookie, user).into_response())
}
pub async fn logout(State(s): State<AppState>, h: HeaderMap) -> Result<(HeaderMap, Json<Value>)> {
    if let Some(token) = session_token(&h) {
        sqlx::query("DELETE FROM sessions WHERE token_hash=$1")
            .bind(token_hash(&token))
            .execute(&s.db)
            .await?;
    }
    let mut h = HeaderMap::new();
    let secure = if s.config.secure_cookie {
        "; Secure"
    } else {
        ""
    };
    h.insert(
        header::SET_COOKIE,
        format!("edu_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0{secure}")
            .parse()
            .unwrap(),
    );
    Ok((h, Json(json!({"ok":true}))))
}
pub async fn me(u: User) -> Json<User> {
    Json(u)
}
pub async fn update_profile(
    State(s): State<AppState>,
    u: User,
    Json(r): Json<ProfileUpdate>,
) -> Result<Json<User>> {
    let name = text(&r.name, 2, 100, "Họ tên")?;
    let bio = r
        .bio
        .map(|v| text(&v, 0, 2000, "Giới thiệu"))
        .transpose()?
        .filter(|v| !v.is_empty());
    let headline = r
        .headline
        .map(|v| text(&v, 0, 160, "Tiêu đề"))
        .transpose()?
        .filter(|v| !v.is_empty());
    let avatar_key = r
        .avatar_key
        .map(|v| text(&v, 0, 300, "Ảnh đại diện"))
        .transpose()?
        .filter(|v| !v.is_empty());
    let public_slug = match r.public_slug {
        Some(value) => {
            let value = value.trim().to_lowercase();
            if value.is_empty() {
                Some(None)
            } else {
                if value.len() < 3
                    || value.len() > 40
                    || !value.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
                {
                    return Err(ApiError::bad(
                        "Đường dẫn hồ sơ chỉ gồm chữ thường, số và dấu gạch ngang (3–40 ký tự).",
                    ));
                }
                Some(Some(value))
            }
        }
        None => None,
    };
    let updated = sqlx::query_as::<_, User>(
        "UPDATE users SET name=$2,
          bio=COALESCE($3,bio),
          headline=COALESCE($4,headline),
          avatar_key=COALESCE($5,avatar_key),
          public_slug=COALESCE($6,public_slug),
          portfolio_public=COALESCE($7,portfolio_public)
         WHERE id=$1
         RETURNING id,email,name,role,active,email_verified,bio,headline,avatar_key,public_slug,portfolio_public,totp_enabled",
    )
    .bind(u.id)
    .bind(&name)
    .bind(bio)
    .bind(headline)
    .bind(avatar_key)
    .bind(public_slug.flatten())
    .bind(r.portfolio_public)
    .fetch_one(&s.db)
    .await
    .map_err(|e| {
        if matches!(&e, sqlx::Error::Database(d) if d.is_unique_violation()) {
            ApiError::bad("Đường dẫn hồ sơ đã được người khác sử dụng.")
        } else {
            e.into()
        }
    })?;
    sqlx::query(
        "INSERT INTO audit_logs(actor_id,action,details) VALUES($1,'user.profile_updated',$2)",
    )
    .bind(u.id)
    .bind(json!({"name":name}))
    .execute(&s.db)
    .await?;
    Ok(Json(updated))
}
pub async fn update_password(
    State(s): State<AppState>,
    u: User,
    headers: HeaderMap,
    Json(r): Json<PasswordUpdate>,
) -> Result<(HeaderMap, Json<User>)> {
    if r.new_password.len() < 10 || r.new_password.len() > 128 {
        return Err(ApiError::bad("Mật khẩu mới cần từ 10 đến 128 byte."));
    }
    if r.new_password == r.current_password {
        return Err(ApiError::bad("Mật khẩu mới phải khác mật khẩu hiện tại."));
    }
    let hash: String = sqlx::query_scalar("SELECT password_hash FROM users WHERE id=$1")
        .bind(u.id)
        .fetch_one(&s.db)
        .await?;
    let current = r.current_password.clone();
    let valid = tokio::task::spawn_blocking(move || {
        PasswordHash::new(&hash).ok().is_some_and(|h| {
            Argon2::default()
                .verify_password(current.as_bytes(), &h)
                .is_ok()
        })
    })
    .await
    .unwrap_or(false);
    if !valid {
        return Err(ApiError::bad("Mật khẩu hiện tại không đúng."));
    }
    let new_password = r.new_password.clone();
    let new_hash = tokio::task::spawn_blocking(move || hash_password(&new_password))
        .await
        .map_err(|_| ApiError::unavailable("Không thể đổi mật khẩu."))?
        .map_err(|_| ApiError::unavailable("Không thể đổi mật khẩu."))?;
    let mut tx = s.db.begin().await?;
    sqlx::query("UPDATE users SET password_hash=$2 WHERE id=$1")
        .bind(u.id)
        .bind(&new_hash)
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM sessions WHERE user_id=$1")
        .bind(u.id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action) VALUES($1,'user.password_changed')")
        .bind(u.id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    let fresh = sqlx::query_as::<_, User>(
        "SELECT id,email,name,role,active,email_verified,bio,headline,avatar_key,public_slug,portfolio_public,totp_enabled FROM users WHERE id=$1",
    )
    .bind(u.id)
    .fetch_one(&s.db)
    .await?;
    make_session(&s, fresh, &headers).await
}
pub async fn users(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<PageQuery>,
) -> Result<Json<Value>> {
    admin(&u)?;
    let (page, limit, offset) = q.bounds();
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT id,email,name,role,active,email_verified,bio,headline,avatar_key,public_slug,totp_enabled,created_at FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2) t").bind(limit).bind(offset).fetch_all(&s.db).await?;
    let total: i64 = sqlx::query_scalar("SELECT count(*) FROM users")
        .fetch_one(&s.db)
        .await?;
    Ok(Json(
        json!({"items":rows,"total":total,"page":page,"limit":limit}),
    ))
}
#[derive(Deserialize)]
pub struct UserUpdate {
    pub role: String,
    pub active: bool,
    #[serde(default)]
    pub email_verified: Option<bool>,
}
pub async fn update_user(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<UserUpdate>,
) -> Result<Json<Value>> {
    admin(&u)?;
    if id == u.id {
        return Err(ApiError::bad(
            "Không thay đổi quyền hoặc khóa chính tài khoản quản trị đang dùng.",
        ));
    }
    if !["student", "instructor", "admin"].contains(&r.role.as_str()) {
        return Err(ApiError::bad("Vai trò không hợp lệ."));
    }
    let mut tx = s.db.begin().await?;
    let existing: String = sqlx::query_scalar("SELECT role FROM users WHERE id=$1 FOR UPDATE")
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
    if existing == "admin" {
        return Err(ApiError::bad(
            "Không thay đổi quản trị viên khác qua chức năng này.",
        ));
    }
    sqlx::query(
        "UPDATE users SET role=$2,active=$3,email_verified=COALESCE($4,email_verified) WHERE id=$1",
    )
    .bind(id)
    .bind(&r.role)
    .bind(r.active)
    .bind(r.email_verified)
    .execute(&mut *tx)
    .await?;
    sqlx::query("DELETE FROM sessions WHERE user_id=$1")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,'user.updated',$2,$3)",
    )
    .bind(u.id)
    .bind(id)
    .bind(json!({"role":r.role,"active":r.active}))
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
#[derive(Deserialize)]
pub struct AuditQuery {
    pub page: Option<i64>,
    pub limit: Option<i64>,
    pub action: Option<String>,
}
pub async fn audit(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<AuditQuery>,
) -> Result<Json<Value>> {
    admin(&u)?;
    let page = q.page.unwrap_or(1).max(1);
    let limit = q.limit.unwrap_or(20).clamp(1, 100);
    let offset = (page - 1) * limit;
    let action = q
        .action
        .map(|a| a.trim().chars().take(80).collect::<String>())
        .filter(|a| !a.is_empty());
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT a.id,a.action,a.entity_id,a.details,a.created_at,u.name AS actor FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id WHERE ($1::text IS NULL OR a.action ILIKE '%'||$1||'%') ORDER BY a.id DESC LIMIT $2 OFFSET $3) t").bind(action.as_deref()).bind(limit).bind(offset).fetch_all(&s.db).await?;
    let total: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM audit_logs a WHERE ($1::text IS NULL OR a.action ILIKE '%'||$1||'%')",
    )
    .bind(action.as_deref())
    .fetch_one(&s.db)
    .await?;
    Ok(Json(
        json!({"items":rows,"total":total,"page":page,"limit":limit}),
    ))
}
#[derive(Deserialize)]
pub struct CsvAuditQuery {
    pub action: Option<String>,
}
#[derive(sqlx::FromRow)]
struct AuditExportRow {
    id: i64,
    action: String,
    actor: Option<String>,
    entity_id: Option<String>,
    details: Value,
    created_at: DateTime<Utc>,
}
fn csv_field(value: &str) -> String {
    format!("\"{}\"", value.replace('"', "\"\""))
}
pub async fn audit_export(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<CsvAuditQuery>,
) -> Result<Response> {
    admin(&u)?;
    let action = q
        .action
        .map(|a| a.trim().chars().take(80).collect::<String>())
        .filter(|a| !a.is_empty());
    let rows: Vec<AuditExportRow> = sqlx::query_as(
        "SELECT a.id,a.action,u.name AS actor,a.entity_id::text AS entity_id,a.details,a.created_at
         FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id
         WHERE ($1::text IS NULL OR a.action ILIKE '%'||$1||'%')
         ORDER BY a.id DESC LIMIT 5000",
    )
    .bind(action.as_deref())
    .fetch_all(&s.db)
    .await?;
    let mut csv = String::from("id,action,actor,entity_id,created_at,details\n");
    for row in rows {
        csv.push_str(&format!(
            "{},{},{},{},{},{}\n",
            row.id,
            csv_field(&row.action),
            csv_field(row.actor.as_deref().unwrap_or("")),
            csv_field(row.entity_id.as_deref().unwrap_or("")),
            csv_field(&row.created_at.to_rfc3339()),
            csv_field(&row.details.to_string())
        ));
    }
    Ok((
        [
            (header::CONTENT_TYPE, "text/csv; charset=utf-8"),
            (
                header::CONTENT_DISPOSITION,
                "attachment; filename=\"edubchain-audit.csv\"",
            ),
        ],
        csv,
    )
        .into_response())
}
impl axum::extract::OptionalFromRequestParts<AppState> for User {
    type Rejection = ApiError;
    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Option<Self>> {
        match <Self as FromRequestParts<AppState>>::from_request_parts(parts, state).await {
            Ok(u) => Ok(Some(u)),
            Err(e) if e.0 == StatusCode::UNAUTHORIZED => Ok(None),
            Err(e) => Err(e),
        }
    }
}

#[derive(Deserialize)]
pub struct TokenInput {
    pub token: String,
}
pub async fn verify_email(
    State(s): State<AppState>,
    Json(r): Json<TokenInput>,
) -> Result<Json<Value>> {
    let user_id = consume_token(&s.db, &r.token, "verify_email")
        .await
        .map_err(|_| ApiError::bad("Liên kết xác minh không hợp lệ."))?
        .ok_or_else(|| ApiError::bad("Liên kết xác minh đã hết hạn hoặc đã dùng."))?;
    sqlx::query("UPDATE users SET email_verified=true WHERE id=$1")
        .bind(user_id)
        .execute(&s.db)
        .await?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action) VALUES($1,'user.email_verified')")
        .bind(user_id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}
pub async fn resend_verification(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    if u.email_verified {
        return Ok(Json(json!({"ok":true,"already_verified":true})));
    }
    send_verification(&s, &u)
        .await
        .map_err(|_| ApiError::unavailable("Không thể gửi email xác minh."))?;
    Ok(Json(json!({"ok":true})))
}
#[derive(Deserialize)]
pub struct ForgotInput {
    pub email: String,
}
pub async fn forgot_password(
    State(s): State<AppState>,
    Json(r): Json<ForgotInput>,
) -> Result<Json<Value>> {
    let email = email(&r.email)?;
    rate_limit(&s, format!("forgot:{email}"))?;
    let user = sqlx::query_as::<_, User>(
        "SELECT id,email,name,role,active,email_verified,bio,headline,avatar_key,public_slug,portfolio_public,totp_enabled
         FROM users WHERE email=$1 AND active",
    )
    .bind(&email)
    .fetch_optional(&s.db)
    .await?;
    if let Some(user) = user {
        let _ = send_reset(&s, &user).await;
    }
    // Always answer the same way to avoid account enumeration.
    Ok(Json(json!({"ok":true})))
}
#[derive(Deserialize)]
pub struct ResetInput {
    pub token: String,
    pub new_password: String,
}
pub async fn reset_password(
    State(s): State<AppState>,
    Json(r): Json<ResetInput>,
) -> Result<Json<Value>> {
    if r.new_password.len() < 10 || r.new_password.len() > 128 {
        return Err(ApiError::bad("Mật khẩu mới cần từ 10 đến 128 byte."));
    }
    let user_id = consume_token(&s.db, &r.token, "reset_password")
        .await
        .map_err(|_| ApiError::bad("Liên kết đặt lại mật khẩu không hợp lệ."))?
        .ok_or_else(|| ApiError::bad("Liên kết đặt lại mật khẩu đã hết hạn hoặc đã dùng."))?;
    let password = r.new_password.clone();
    let hash = tokio::task::spawn_blocking(move || hash_password(&password))
        .await
        .map_err(|_| ApiError::unavailable("Không thể đặt lại mật khẩu."))?
        .map_err(|_| ApiError::unavailable("Không thể đặt lại mật khẩu."))?;
    let mut tx = s.db.begin().await?;
    sqlx::query("UPDATE users SET password_hash=$2 WHERE id=$1")
        .bind(user_id)
        .bind(hash)
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM sessions WHERE user_id=$1")
        .bind(user_id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action) VALUES($1,'user.password_reset')")
        .bind(user_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({"ok":true})))
}
async fn verify_password_hash(s: &AppState, user_id: Uuid, password: &str) -> Result<bool> {
    let hash: String = sqlx::query_scalar("SELECT password_hash FROM users WHERE id=$1")
        .bind(user_id)
        .fetch_one(&s.db)
        .await?;
    let password = password.to_owned();
    Ok(tokio::task::spawn_blocking(move || {
        PasswordHash::new(&hash).ok().is_some_and(|h| {
            Argon2::default()
                .verify_password(password.as_bytes(), &h)
                .is_ok()
        })
    })
    .await
    .unwrap_or(false))
}
#[derive(Deserialize)]
pub struct TwoFactorLogin {
    pub challenge_id: String,
    pub code: String,
}
pub async fn two_factor_verify(
    State(s): State<AppState>,
    headers: HeaderMap,
    Json(r): Json<TwoFactorLogin>,
) -> Result<Response> {
    let user_id: Option<Uuid> = sqlx::query_scalar(
        "SELECT user_id FROM auth_tokens
         WHERE token_hash=$1 AND kind='2fa' AND used_at IS NULL AND expires_at>now()",
    )
    .bind(token_hash(&r.challenge_id))
    .fetch_optional(&s.db)
    .await?;
    let user_id =
        user_id.ok_or_else(|| ApiError::bad("Thử thách 2FA đã hết hạn. Hãy đăng nhập lại."))?;
    if rate_limit(&s, format!("2fa:{user_id}")).is_err() {
        return Err(ApiError(
            StatusCode::TOO_MANY_REQUESTS,
            "Quá nhiều lần thử 2FA. Hãy đợi 60 giây.".into(),
        ));
    }
    let u = sqlx::query_as::<_, User>(
        "SELECT id,email,name,role,active,email_verified,bio,headline,avatar_key,public_slug,portfolio_public,totp_enabled
         FROM users WHERE id=$1 AND active",
    )
    .bind(user_id)
    .fetch_one(&s.db)
    .await?;
    let (secret_enc, recovery): (Option<String>, Value) =
        sqlx::query_as("SELECT totp_secret_enc,totp_recovery_hashes FROM users WHERE id=$1")
            .bind(user_id)
            .fetch_one(&s.db)
            .await?;
    let secret = secret_enc
        .as_deref()
        .and_then(|value| s.twofa.decrypt(value).ok())
        .ok_or_else(|| ApiError::bad("Tài khoản chưa cấu hình 2FA hợp lệ."))?;
    let mut used_recovery = false;
    let valid = if s.twofa.verify(&secret, &r.code) {
        true
    } else {
        let hashes: Vec<String> = recovery
            .as_array()
            .map(|items| {
                items
                    .iter()
                    .filter_map(|v| v.as_str().map(str::to_owned))
                    .collect()
            })
            .unwrap_or_default();
        if let Some(index) = TwoFactor::find_recovery(&hashes, &r.code) {
            let mut next = hashes;
            next.remove(index);
            sqlx::query("UPDATE users SET totp_recovery_hashes=$2 WHERE id=$1")
                .bind(user_id)
                .bind(json!(next))
                .execute(&s.db)
                .await?;
            used_recovery = true;
            true
        } else {
            false
        }
    };
    if !valid {
        return Err(ApiError::bad("Mã xác thực không đúng."));
    }
    sqlx::query("UPDATE auth_tokens SET used_at=now() WHERE token_hash=$1")
        .bind(token_hash(&r.challenge_id))
        .execute(&s.db)
        .await?;
    record_login(&s, Some(user_id), &u.email, true, &headers).await;
    let _ = used_recovery;
    let (cookie, user) = make_session(&s, u, &headers).await?;
    Ok((cookie, user).into_response())
}
pub async fn two_factor_setup(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    if u.totp_enabled {
        return Err(ApiError::bad("2FA đã được bật cho tài khoản này."));
    }
    let secret = TwoFactor::generate_secret();
    let encrypted = s
        .twofa
        .encrypt(&secret)
        .map_err(|_| ApiError::unavailable("Không thể tạo secret 2FA."))?;
    sqlx::query("UPDATE users SET totp_secret_enc=$2,totp_enabled=false WHERE id=$1")
        .bind(u.id)
        .bind(encrypted)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({
        "secret": secret,
        "otpauth_url": s.twofa.otpauth_url(&u.email, &secret)
    })))
}
#[derive(Deserialize)]
pub struct CodeInput {
    pub code: String,
}
pub async fn two_factor_enable(
    State(s): State<AppState>,
    u: User,
    Json(r): Json<CodeInput>,
) -> Result<Json<Value>> {
    if u.totp_enabled {
        return Err(ApiError::bad("2FA đã được bật."));
    }
    let secret_enc: Option<String> =
        sqlx::query_scalar("SELECT totp_secret_enc FROM users WHERE id=$1")
            .bind(u.id)
            .fetch_one(&s.db)
            .await?;
    let secret = secret_enc
        .as_deref()
        .and_then(|value| s.twofa.decrypt(value).ok())
        .ok_or_else(|| ApiError::bad("Hãy bắt đầu thiết lập 2FA trước."))?;
    if !s.twofa.verify(&secret, &r.code) {
        return Err(ApiError::bad("Mã xác thực không đúng."));
    }
    let codes = TwoFactor::recovery_codes();
    let hashes: Vec<String> = codes.iter().map(|c| TwoFactor::hash_recovery(c)).collect();
    sqlx::query("UPDATE users SET totp_enabled=true,totp_recovery_hashes=$2 WHERE id=$1")
        .bind(u.id)
        .bind(json!(hashes))
        .execute(&s.db)
        .await?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action) VALUES($1,'user.2fa_enabled')")
        .bind(u.id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true,"recovery_codes":codes})))
}
#[derive(Deserialize)]
pub struct DisableInput {
    pub password: String,
    pub code: String,
}
pub async fn two_factor_disable(
    State(s): State<AppState>,
    u: User,
    Json(r): Json<DisableInput>,
) -> Result<Json<Value>> {
    if !u.totp_enabled {
        return Err(ApiError::bad("2FA chưa được bật."));
    }
    if !verify_password_hash(&s, u.id, &r.password).await? {
        return Err(ApiError::bad("Mật khẩu không đúng."));
    }
    let secret_enc: Option<String> =
        sqlx::query_scalar("SELECT totp_secret_enc FROM users WHERE id=$1")
            .bind(u.id)
            .fetch_one(&s.db)
            .await?;
    let secret = secret_enc
        .as_deref()
        .and_then(|value| s.twofa.decrypt(value).ok())
        .ok_or_else(|| ApiError::bad("Không đọc được cấu hình 2FA."))?;
    if !s.twofa.verify(&secret, &r.code) {
        return Err(ApiError::bad("Mã xác thực không đúng."));
    }
    sqlx::query("UPDATE users SET totp_enabled=false,totp_secret_enc=NULL,totp_recovery_hashes='[]' WHERE id=$1")
        .bind(u.id)
        .execute(&s.db)
        .await?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action) VALUES($1,'user.2fa_disabled')")
        .bind(u.id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}
pub async fn two_factor_status(u: User) -> Json<Value> {
    Json(json!({"enabled": u.totp_enabled}))
}
pub async fn my_sessions(
    State(s): State<AppState>,
    u: User,
    headers: HeaderMap,
) -> Result<Json<Value>> {
    let current = session_token(&headers).map(|token| token_hash(&token));
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT id,user_agent,ip,created_at,last_seen,expires_at,
                 (token_hash=$2) AS is_current
          FROM sessions WHERE user_id=$1 AND expires_at>now()
          ORDER BY last_seen DESC
        ) t",
    )
    .bind(u.id)
    .bind(current)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}
pub async fn revoke_session(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    let deleted = sqlx::query("DELETE FROM sessions WHERE id=$1 AND user_id=$2")
        .bind(id)
        .bind(u.id)
        .execute(&s.db)
        .await?
        .rows_affected();
    if deleted == 0 {
        return Err(ApiError::not_found());
    }
    Ok(Json(json!({"ok":true})))
}
pub async fn login_history(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT success,ip,user_agent,created_at FROM login_events
          WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30
        ) t",
    )
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}
