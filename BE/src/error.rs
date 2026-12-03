use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;
#[derive(Debug)]
pub struct ApiError(pub StatusCode, pub String);
pub type Result<T> = std::result::Result<T, ApiError>;
impl ApiError {
    pub fn bad(s: impl Into<String>) -> Self {
        Self(StatusCode::BAD_REQUEST, s.into())
    }
    pub fn forbidden() -> Self {
        Self(
            StatusCode::FORBIDDEN,
            "Bạn không có quyền thực hiện thao tác này.".into(),
        )
    }
    pub fn forbidden_msg(s: impl Into<String>) -> Self {
        Self(StatusCode::FORBIDDEN, s.into())
    }
    pub fn unauthorized() -> Self {
        Self(StatusCode::UNAUTHORIZED, "Vui lòng đăng nhập lại.".into())
    }
    pub fn not_found() -> Self {
        Self(StatusCode::NOT_FOUND, "Không tìm thấy dữ liệu.".into())
    }
    pub fn unavailable(s: impl Into<String>) -> Self {
        Self(StatusCode::SERVICE_UNAVAILABLE, s.into())
    }
}
impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({"error":self.1}))).into_response()
    }
}
impl From<sqlx::Error> for ApiError {
    fn from(e: sqlx::Error) -> Self {
        if matches!(e, sqlx::Error::RowNotFound) {
            return Self::not_found();
        }
        if let sqlx::Error::Database(ref d) = e {
            if d.is_unique_violation() {
                return Self(StatusCode::CONFLICT, "Dữ liệu đã tồn tại.".into());
            }
        }
        tracing::error!(error=%e,"database operation failed");
        Self(
            StatusCode::INTERNAL_SERVER_ERROR,
            "Không thể xử lý dữ liệu. Vui lòng thử lại.".into(),
        )
    }
}
