use crate::{
    AppState,
    error::{ApiError, Result},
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
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct User {
    pub id: Uuid,
    pub email: String,
    pub name: String,
    pub role: String,
    pub active: bool,
}
impl FromRequestParts<AppState> for User {
    type Rejection = ApiError;
    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self> {
        let token = session_token(&parts.headers).ok_or_else(ApiError::unauthorized)?;
        sqlx::query_as::<_,User>("SELECT u.id,u.email,u.name,u.role,u.active FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active")
   .bind(token_hash(&token)).fetch_optional(&state.db).await?.ok_or_else(ApiError::unauthorized)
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
async fn make_session(s: &AppState, u: User) -> Result<(HeaderMap, Json<User>)> {
    let token = format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple());
    sqlx::query("DELETE FROM sessions WHERE expires_at<now()")
        .execute(&s.db)
        .await?;
    sqlx::query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '12 hours')").bind(token_hash(&token)).bind(u.id).execute(&s.db).await?;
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
pub async fn register(
    State(s): State<AppState>,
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
    let u=sqlx::query_as::<_,User>("INSERT INTO users(id,email,name,password_hash) VALUES($1,$2,$3,$4) RETURNING id,email,name,role,active").bind(Uuid::new_v4()).bind(email).bind(name).bind(hash).fetch_one(&s.db).await?;
    make_session(&s, u).await
}
pub async fn login(
    State(s): State<AppState>,
    Json(r): Json<Credentials>,
) -> Result<(HeaderMap, Json<User>)> {
    let email = email(&r.email)?;
    rate_limit(&s, format!("login:{email}"))?;
    if r.password.len() > 128 {
        return Err(ApiError::unauthorized());
    }
    let row: Option<(Uuid, String)> =
        sqlx::query_as("SELECT id,password_hash FROM users WHERE email=$1 AND active")
            .bind(email)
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
        return Err(ApiError(
            StatusCode::UNAUTHORIZED,
            "Email hoặc mật khẩu không đúng.".into(),
        ));
    }
    let u = sqlx::query_as::<_, User>(
        "SELECT id,email,name,role,active FROM users WHERE id=$1 AND active",
    )
    .bind(id)
    .fetch_one(&s.db)
    .await?;
    make_session(&s, u).await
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
    let updated = sqlx::query_as::<_, User>(
        "UPDATE users SET name=$2 WHERE id=$1 RETURNING id,email,name,role,active",
    )
    .bind(u.id)
    .bind(&name)
    .fetch_one(&s.db)
    .await?;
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
    make_session(&s, u).await
}
pub async fn users(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<PageQuery>,
) -> Result<Json<Value>> {
    admin(&u)?;
    let (page, limit, offset) = q.bounds();
    let rows:Vec<Value>=sqlx::query_scalar("SELECT row_to_json(t) FROM (SELECT id,email,name,role,active,created_at FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2) t").bind(limit).bind(offset).fetch_all(&s.db).await?;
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
    sqlx::query("UPDATE users SET role=$2,active=$3 WHERE id=$1")
        .bind(id)
        .bind(&r.role)
        .bind(r.active)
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
