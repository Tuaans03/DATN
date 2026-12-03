# API v2 — nhóm endpoint mở rộng

Tất cả endpoint nằm dưới `/api`; xác thực bằng cookie `edu_session`. Quyền được kiểm tra ở Rust, không dựa vào giao diện.

## Học tập

| Method | Path | Quyền |
| --- | --- | --- |
| GET/POST | `/courses/{id}/sections` | Công khai / chủ quản |
| PUT | `/courses/{id}/cover` | Chủ quản |
| PUT | `/courses/{id}/sections/reorder` | Chủ quản |
| PUT/DELETE | `/sections/{id}` | Chủ quản |
| POST | `/lessons/{id}/section` | Chủ quản |
| GET/POST | `/lessons/{id}/resources` | Người đã ghi danh / chủ quản |
| PUT/DELETE | `/resources/{id}` | Chủ quản |
| GET/PUT/DELETE | `/lessons/{id}/note` | Người học đã ghi danh |
| GET/POST/DELETE | `/lessons/{id}/bookmark` | Người học đã ghi danh |
| GET | `/my/notes`, `/my/bookmarks` | Người học |

## Hỏi đáp & thông báo

| Method | Path | Quyền |
| --- | --- | --- |
| GET/POST | `/courses/{id}/discussions` | Người đã ghi danh / chủ quản |
| GET/DELETE | `/discussions/{id}` | Người đã ghi danh / chủ quản |
| POST | `/discussions/{id}/answers` | Người đã ghi danh / chủ quản |
| POST | `/discussions/{id}/resolve` | Tác giả / chủ quản / admin |
| GET/POST | `/courses/{id}/announcements` | Công khai / chủ quản |
| GET | `/my/system-announcements` | Đăng nhập |

## Kiểm tra & bài tập

| Method | Path | Quyền |
| --- | --- | --- |
| GET/POST | `/courses/{id}/quiz` | Người học; GET tạo/trả phiên thi, POST nộp |
| GET | `/courses/{id}/quiz/review?attempt_id=` | Người học |
| GET/POST | `/courses/{id}/assignments` | Người đã ghi danh / chủ quản |
| GET/PUT/DELETE | `/assignments/{id}` | Chủ quản / người học |
| POST | `/assignments/{id}/submit` | Người học |
| GET | `/assignments/{id}/submissions` | Chủ quản |
| PUT | `/submissions/{id}/grade` | Chủ quản |
| GET | `/my/assignments`, `/my/transcript` | Người học |
| GET | `/courses/{id}/grades`, `/courses/{id}/grades/export` | Chủ quản |

## Tài khoản & bảo mật

| Method | Path | Quyền |
| --- | --- | --- |
| POST | `/auth/verify-email`, `/auth/resend-verification` | Công khai / đăng nhập |
| POST | `/auth/forgot-password`, `/auth/reset-password` | Công khai |
| POST | `/auth/2fa/verify` | Challenge |
| GET/POST | `/my/2fa/status`, `/my/2fa/setup`, `/my/2fa/enable`, `/my/2fa/disable` | Đăng nhập |
| GET | `/my/sessions`, `/my/login-history` | Đăng nhập |
| DELETE | `/my/sessions/{id}` | Đăng nhập |
| POST | `/uploads`, GET `/files?key=` | Đăng nhập / quyền tệp |
| GET | `/ws?after=` | WebSocket, cookie |
| GET | `/chain-events?after&limit` | Giảng viên / admin |
| GET | `/manage/scanner` | Giảng viên / admin |

## Thương mại & quản trị

| Method | Path | Quyền |
| --- | --- | --- |
| GET/POST | `/manage/coupons` | Giảng viên / admin |
| PUT/DELETE | `/manage/coupons/{id}` | Chủ tạo / admin |
| POST | `/courses/{id}/coupon` | Người học |
| GET | `/manage/revenue`, `/manage/revenue/export` | Giảng viên / admin |
| GET | `/admin/courses/pending` | Admin |
| POST | `/admin/courses/{id}/review` | Admin |
| GET/POST | `/admin/categories` | Công khai / admin |
| PUT/DELETE | `/admin/categories/{name}` | Admin |
| GET/POST | `/admin/announcements` | Admin |
| POST | `/admin/announcements/{id}/toggle` | Admin |
| POST | `/admin/certificates/batch`, GET `/admin/certificates/batches` | Admin |
| GET/POST | `/admin/revocations`, `/admin/revocations/{id}` | Admin |
| POST | `/certificates/{id}/revocation-request` | Giảng viên / admin |
| GET | `/certificates/{id}/pdf` | Chủ sở hữu / chủ quản |
| GET | `/instructors/{id}`, `/public/portfolio/{slug}` | Công khai |
| GET | `/my/badges`, `/my/streak` | Đăng nhập |
