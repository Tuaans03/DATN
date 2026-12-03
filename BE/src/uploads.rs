use crate::{
    AppState,
    auth::User,
    error::{ApiError, Result},
};
use axum::{
    Json,
    extract::{Multipart, Query, State},
};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

#[derive(Deserialize)]
pub struct UploadQuery {
    pub purpose: String,
}

#[derive(Deserialize)]
pub struct PresignQuery {
    pub key: String,
}

fn extension(name: &str) -> Option<String> {
    name.rsplit_once('.')
        .map(|(_, ext)| ext.to_lowercase())
        .filter(|ext| {
            matches!(
                ext.as_str(),
                "pdf"
                    | "ppt"
                    | "pptx"
                    | "doc"
                    | "docx"
                    | "zip"
                    | "png"
                    | "jpg"
                    | "jpeg"
                    | "webp"
                    | "txt"
                    | "md"
                    | "csv"
            )
        })
}

fn rule(purpose: &str) -> Option<(&'static str, usize, bool)> {
    match purpose {
        "avatar" => Some(("avatar", 2 * 1024 * 1024, true)),
        "cover" => Some(("cover", 5 * 1024 * 1024, true)),
        "resource" => Some(("resource", 20 * 1024 * 1024, false)),
        "assignment" => Some(("assignment", 15 * 1024 * 1024, false)),
        "template_logo" => Some(("template", 2 * 1024 * 1024, true)),
        _ => None,
    }
}

fn is_image(bytes: &[u8]) -> bool {
    bytes.starts_with(&[0x89, b'P', b'N', b'G'])
        || bytes.starts_with(&[0xFF, 0xD8, 0xFF])
        || (bytes.len() > 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP")
}

pub async fn upload(
    State(s): State<AppState>,
    u: User,
    Query(q): Query<UploadQuery>,
    mut multipart: Multipart,
) -> Result<Json<Value>> {
    let (prefix, max_size, image_only) =
        rule(&q.purpose).ok_or_else(|| ApiError::bad("Mục đích upload không hợp lệ."))?;
    let mut saved: Option<(String, Vec<u8>, String)> = None;
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|_| ApiError::bad("Dữ liệu upload không hợp lệ."))?
    {
        if field.name() != Some("file") {
            continue;
        }
        let filename = field.file_name().unwrap_or("tep-tin").to_owned();
        let ext = extension(&filename)
            .ok_or_else(|| ApiError::bad("Định dạng tệp không được hỗ trợ."))?;
        let content_type = field
            .content_type()
            .map(str::to_owned)
            .unwrap_or_else(|| "application/octet-stream".into());
        let bytes = field
            .bytes()
            .await
            .map_err(|_| ApiError::bad("Không đọc được tệp tải lên."))?;
        if bytes.is_empty() {
            return Err(ApiError::bad("Tệp tải lên đang rỗng."));
        }
        if bytes.len() > max_size {
            return Err(ApiError::bad(format!(
                "Tệp vượt quá giới hạn {} MB.",
                max_size / 1024 / 1024
            )));
        }
        if image_only && !is_image(&bytes) {
            return Err(ApiError::bad("Tệp này phải là ảnh PNG, JPEG hoặc WebP."));
        }
        saved = Some((ext, bytes.to_vec(), content_type));
        break;
    }
    let (ext, bytes, content_type) =
        saved.ok_or_else(|| ApiError::bad("Hãy chọn một tệp để tải lên."))?;
    if !s.storage.configured() {
        return Err(ApiError::unavailable(
            "Chưa cấu hình S3. Hãy đặt S3_BUCKET, S3_ACCESS_KEY_ID và S3_SECRET_ACCESS_KEY.",
        ));
    }
    let key = format!("{prefix}/{}/{}.{}", u.id, Uuid::new_v4().simple(), ext);
    s.storage
        .put(&key, bytes, &content_type)
        .await
        .map_err(|error| {
            tracing::error!(error=%error, "S3 upload failed");
            ApiError::unavailable("Không thể lưu tệp lên S3.")
        })?;
    let url = s
        .storage
        .presign_get(&key, 3600)
        .await
        .map_err(|_| ApiError::unavailable("Không thể tạo liên kết tệp."))?;
    sqlx::query("INSERT INTO audit_logs(actor_id,action,details) VALUES($1,'file.uploaded',$2)")
        .bind(u.id)
        .bind(json!({"key":key,"purpose":q.purpose}))
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"key":key,"url":url,"expires_in":3600})))
}

pub async fn presign(
    State(s): State<AppState>,
    u: Option<User>,
    Query(q): Query<PresignQuery>,
) -> Result<Json<Value>> {
    let allowed = ["avatar/", "cover/", "resource/", "template/"];
    if !allowed.iter().any(|prefix| q.key.starts_with(prefix)) {
        return Err(ApiError::forbidden());
    }
    if q.key.starts_with("avatar/") && u.is_none() {
        return Err(ApiError::unauthorized());
    }
    if !s.storage.configured() {
        return Err(ApiError::unavailable("Chưa cấu hình S3."));
    }
    let url = s
        .storage
        .presign_get(&q.key, 3600)
        .await
        .map_err(|_| ApiError::not_found())?;
    Ok(Json(json!({"url":url,"expires_in":3600})))
}
