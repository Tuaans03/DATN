use crate::{
    AppState,
    auth::{self, User},
    courses,
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::header,
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Utc};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

#[derive(Deserialize)]
pub struct CouponInput {
    pub code: String,
    pub course_id: Option<Uuid>,
    pub discount_type: String,
    pub discount_value: i32,
    pub max_uses: Option<i32>,
    pub starts_at: Option<DateTime<Utc>>,
    pub expires_at: Option<DateTime<Utc>>,
    pub active: Option<bool>,
}

fn validate_coupon(r: &CouponInput) -> Result<String> {
    let code = r.code.trim().to_uppercase();
    if code.len() < 3
        || code.len() > 30
        || !code.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return Err(ApiError::bad(
            "Mã giảm giá gồm 3–30 ký tự chữ, số hoặc dấu gạch ngang.",
        ));
    }
    if !["percent", "fixed"].contains(&r.discount_type.as_str()) {
        return Err(ApiError::bad("Loại giảm giá không hợp lệ."));
    }
    if r.discount_type == "percent" && !(1..=100).contains(&r.discount_value) {
        return Err(ApiError::bad("Giảm giá phần trăm phải từ 1 đến 100."));
    }
    if r.discount_type == "fixed" && !(1..=1_000_000).contains(&r.discount_value) {
        return Err(ApiError::bad(
            "Giảm giá cố định phải từ 1 đến 1.000.000 EDU.",
        ));
    }
    if r.max_uses.is_some_and(|v| v < 0) {
        return Err(ApiError::bad("Số lượt dùng không hợp lệ."));
    }
    if let (Some(start), Some(end)) = (r.starts_at, r.expires_at) {
        if end <= start {
            return Err(ApiError::bad(
                "Thời gian kết thúc phải sau thời gian bắt đầu.",
            ));
        }
    }
    Ok(code)
}

pub async fn list_coupons(State(s): State<AppState>, u: User) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let admin = u.role == "admin";
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT cp.id,cp.code,cp.course_id,c.title AS course_title,cp.discount_type,
                 cp.discount_value,cp.max_uses,cp.used_count,cp.starts_at,cp.expires_at,cp.active,cp.created_at
          FROM coupons cp LEFT JOIN courses c ON c.id=cp.course_id
          WHERE $1 OR c.instructor_id=$2 OR cp.course_id IS NULL AND $1
          ORDER BY cp.created_at DESC
        ) t",
    )
    .bind(admin)
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub async fn create_coupon(
    State(s): State<AppState>,
    u: User,
    Json(r): Json<CouponInput>,
) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let code = validate_coupon(&r)?;
    if let Some(course_id) = r.course_id {
        courses::owns(&s, &u, course_id).await?;
    } else if u.role != "admin" {
        return Err(ApiError::forbidden());
    }
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO coupons(id,code,course_id,discount_type,discount_value,max_uses,starts_at,expires_at,active,created_by)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    )
    .bind(id)
    .bind(code)
    .bind(r.course_id)
    .bind(&r.discount_type)
    .bind(r.discount_value)
    .bind(r.max_uses.unwrap_or(0))
    .bind(r.starts_at)
    .bind(r.expires_at)
    .bind(r.active.unwrap_or(true))
    .bind(u.id)
    .execute(&s.db)
    .await
    .map_err(|e| {
        if matches!(&e, sqlx::Error::Database(d) if d.is_unique_violation()) {
            ApiError::bad("Mã giảm giá đã tồn tại.")
        } else {
            e.into()
        }
    })?;
    Ok(Json(json!({"id":id})))
}

pub async fn update_coupon(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
    Json(r): Json<CouponInput>,
) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let row: Option<(Option<Uuid>, Uuid)> =
        sqlx::query_as("SELECT course_id,created_by FROM coupons WHERE id=$1")
            .bind(id)
            .fetch_optional(&s.db)
            .await?;
    let (course_id, creator) = row.ok_or_else(ApiError::not_found)?;
    if u.role != "admin" && creator != u.id {
        return Err(ApiError::forbidden());
    }
    if let Some(course_id) = course_id {
        courses::owns(&s, &u, course_id).await?;
    }
    let code = validate_coupon(&r)?;
    sqlx::query(
        "UPDATE coupons SET code=$2,course_id=$3,discount_type=$4,discount_value=$5,max_uses=$6,
         starts_at=$7,expires_at=$8,active=$9 WHERE id=$1",
    )
    .bind(id)
    .bind(code)
    .bind(r.course_id.or(course_id))
    .bind(&r.discount_type)
    .bind(r.discount_value)
    .bind(r.max_uses.unwrap_or(0))
    .bind(r.starts_at)
    .bind(r.expires_at)
    .bind(r.active.unwrap_or(true))
    .execute(&s.db)
    .await?;
    Ok(Json(json!({"ok":true})))
}

pub async fn delete_coupon(
    State(s): State<AppState>,
    u: User,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let row: Option<(Option<Uuid>, Uuid)> =
        sqlx::query_as("SELECT course_id,created_by FROM coupons WHERE id=$1")
            .bind(id)
            .fetch_optional(&s.db)
            .await?;
    let (course_id, creator) = row.ok_or_else(ApiError::not_found)?;
    if u.role != "admin" && creator != u.id {
        return Err(ApiError::forbidden());
    }
    if let Some(course_id) = course_id {
        courses::owns(&s, &u, course_id).await?;
    }
    sqlx::query("DELETE FROM coupons WHERE id=$1")
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

#[derive(Deserialize)]
pub struct CouponQuoteInput {
    pub code: String,
}

pub struct CouponQuote {
    pub coupon_id: Uuid,
    pub price: i64,
    pub discount: i64,
    pub final_price: i64,
}

pub async fn quote(
    s: &AppState,
    course_id: Uuid,
    user_id: Uuid,
    code: &str,
) -> Result<CouponQuote> {
    let price: i64 = sqlx::query_scalar("SELECT price_tokens FROM courses WHERE id=$1")
        .bind(course_id)
        .fetch_one(&s.db)
        .await?;
    if price <= 0 {
        return Err(ApiError::bad("Khóa học miễn phí không cần mã giảm giá."));
    }
    let row: Option<(
        Uuid,
        String,
        i32,
        i32,
        i32,
        Option<DateTime<Utc>>,
        Option<DateTime<Utc>>,
        bool,
    )> = sqlx::query_as(
        "SELECT id,discount_type,discount_value,max_uses,used_count,starts_at,expires_at,active
             FROM coupons WHERE code=$1 AND (course_id IS NULL OR course_id=$2)",
    )
    .bind(code.trim().to_uppercase())
    .bind(course_id)
    .fetch_optional(&s.db)
    .await?;
    let (id, kind, value, max_uses, used_count, starts_at, expires_at, active) =
        row.ok_or_else(|| ApiError::bad("Mã giảm giá không hợp lệ."))?;
    if !active {
        return Err(ApiError::bad("Mã giảm giá đã bị tắt."));
    }
    let now = Utc::now();
    if starts_at.is_some_and(|start| start > now) {
        return Err(ApiError::bad("Mã giảm giá chưa bắt đầu."));
    }
    if expires_at.is_some_and(|end| end < now) {
        return Err(ApiError::bad("Mã giảm giá đã hết hạn."));
    }
    if max_uses > 0 && used_count >= max_uses {
        return Err(ApiError::bad("Mã giảm giá đã hết lượt sử dụng."));
    }
    let redeemed: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM coupon_redemptions WHERE coupon_id=$1 AND user_id=$2)",
    )
    .bind(id)
    .bind(user_id)
    .fetch_one(&s.db)
    .await?;
    if redeemed {
        return Err(ApiError::bad("Bạn đã sử dụng mã giảm giá này."));
    }
    let discount = if kind == "percent" {
        price * value as i64 / 100
    } else {
        value as i64
    }
    .min(price);
    Ok(CouponQuote {
        coupon_id: id,
        price,
        discount,
        final_price: price - discount,
    })
}

pub async fn preview(
    State(s): State<AppState>,
    u: User,
    Path(course_id): Path<Uuid>,
    Json(r): Json<CouponQuoteInput>,
) -> Result<Json<Value>> {
    let quote = quote(&s, course_id, u.id, &r.code).await?;
    Ok(Json(json!({
        "code": r.code.trim().to_uppercase(),
        "original_price": quote.price,
        "discount": quote.discount,
        "final_price": quote.final_price
    })))
}

#[derive(Deserialize)]
pub struct RevenueQuery {
    pub from: Option<DateTime<Utc>>,
    pub to: Option<DateTime<Utc>>,
}

pub async fn revenue(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<RevenueQuery>,
) -> Result<Json<Value>> {
    auth::manager(&u)?;
    let admin = u.role == "admin";
    let rows: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT c.id,c.title,u.name AS instructor_name,
                 count(p.id) AS payments,
                 COALESCE(sum(p.amount_tokens),0)::bigint AS tokens,
                 COALESCE(sum(p.discount_tokens),0)::bigint AS discounts,
                 COALESCE(sum(p.original_price_tokens),0)::bigint AS gross_tokens
          FROM course_payments p
          JOIN courses c ON c.id=p.course_id JOIN users u ON u.id=c.instructor_id
          WHERE ($1 OR c.instructor_id=$2)
            AND ($3::timestamptz IS NULL OR p.created_at >= $3)
            AND ($4::timestamptz IS NULL OR p.created_at <= $4)
          GROUP BY c.id,c.title,u.name ORDER BY tokens DESC
        ) t",
    )
    .bind(admin)
    .bind(u.id)
    .bind(q.from)
    .bind(q.to)
    .fetch_all(&s.db)
    .await?;
    let monthly: Vec<Value> = sqlx::query_scalar(
        "SELECT row_to_json(t) FROM (
          SELECT to_char(date_trunc('month',p.created_at),'YYYY-MM') AS month,
                 count(*) AS payments,COALESCE(sum(p.amount_tokens),0)::bigint AS tokens
          FROM course_payments p JOIN courses c ON c.id=p.course_id
          WHERE $1 OR c.instructor_id=$2
          GROUP BY 1 ORDER BY 1
        ) t",
    )
    .bind(admin)
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    let totals: Value = sqlx::query_scalar(
        "SELECT json_build_object(
          'payments',count(*),
          'tokens',COALESCE(sum(p.amount_tokens),0)::bigint,
          'discounts',COALESCE(sum(p.discount_tokens),0)::bigint
        ) FROM course_payments p JOIN courses c ON c.id=p.course_id
        WHERE $1 OR c.instructor_id=$2",
    )
    .bind(admin)
    .bind(u.id)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(
        json!({"totals":totals,"courses":rows,"monthly":monthly}),
    ))
}

pub async fn revenue_csv(State(s): State<AppState>, u: User) -> Result<Response> {
    auth::manager(&u)?;
    let admin = u.role == "admin";
    let rows: Vec<(String, String, String, i64, i64, i64, DateTime<Utc>)> = sqlx::query_as(
        "SELECT c.title,u.name,p.payer_address,p.amount_tokens,p.discount_tokens,
                COALESCE(p.original_price_tokens,0),p.created_at
         FROM course_payments p JOIN courses c ON c.id=p.course_id JOIN users u ON u.id=c.instructor_id
         WHERE $1 OR c.instructor_id=$2 ORDER BY p.created_at DESC LIMIT 5000",
    )
    .bind(admin)
    .bind(u.id)
    .fetch_all(&s.db)
    .await?;
    let mut csv = String::from("course,instructor,payer,amount,discount,original,created_at\n");
    for row in rows {
        csv.push_str(&format!(
            "\"{}\",\"{}\",\"{}\",{},{},{},\"{}\"\n",
            row.0.replace('"', "\"\""),
            row.1.replace('"', "\"\""),
            row.2,
            row.3,
            row.4,
            row.5,
            row.6.to_rfc3339()
        ));
    }
    Ok((
        [
            (header::CONTENT_TYPE, "text/csv; charset=utf-8"),
            (
                header::CONTENT_DISPOSITION,
                "attachment; filename=\"edubchain-revenue.csv\"",
            ),
        ],
        csv,
    )
        .into_response())
}
