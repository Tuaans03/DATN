# Edu-Bchain v2 — chức năng mở rộng

Phiên bản v2 bổ sung các chức năng học tập, kiểm tra, quản trị, chứng chỉ và hạ tầng. Source vẫn giữ tương thích với dữ liệu cũ nhờ migration có version và giá trị mặc định.

## Học tập

- Chương học (`course_sections`), gán bài vào chương, sắp xếp thứ tự.
- Tài nguyên bài học: liên kết HTTPS hoặc tệp S3 (`lesson_resources`).
- Ghi chú cá nhân và bookmark (`lesson_notes`, `lesson_bookmarks`).
- Hỏi đáp khóa học (`course_discussions`, `discussion_answers`), giảng viên trả lời, resolve.
- Thông báo khóa học (`course_announcements`) + notification.
- Gợi ý khóa học theo lịch sử/wishlist.
- Tìm kiếm toàn cục khóa học, bài học, giảng viên.

## Kiểm tra & bài tập

- Ngân hàng câu hỏi: `type` (single/multiple/true_false), `difficulty`, `topic`, `explanation`, `correct_indices`.
- Cấu hình quiz: `quiz_question_count`, `quiz_time_limit_minutes`, `randomize_questions`, `randomize_options`.
- Phiên thi (`quiz_attempt_sessions`) chống tạo song song; timer, tự nộp, random đề/đáp án.
- Xem lại đáp án theo từng `attempt_id`.
- Bài tập (`assignments`, `assignment_submissions`), nộp văn bản/tệp S3, chấm điểm, phản hồi.
- Sổ điểm/transcript và xuất CSV.

## Giảng viên & quản trị

- Hồ sơ giảng viên công khai (`bio`, `headline`, `avatar_key`, slug).
- Doanh thu EDU theo khóa/tháng, xuất CSV.
- Quy trình duyệt khóa học `draft → pending → approved/rejected`.
- Quản lý danh mục (`categories`), bulk publish/unpublish/delete.
- Mã giảm giá (`coupons`, `coupon_redemptions`) theo khóa/toàn hệ thống.
- Thông báo hệ thống (`system_announcements`).
- Đề nghị thu hồi chứng chỉ (`certificate_revocation_requests`) và duyệt.
- Batch cấp chứng chỉ bằng CSV (`certificate_batches`).

## Chứng chỉ & bảo mật

- Template chứng chỉ (`certificate_templates`), PDF có QR.
- Portfolio công khai opt-in (`public_slug`, `portfolio_public`).
- Badge/streak (`user_badges`).
- 2FA TOTP (`totp_secret_enc`, `totp_enabled`, `totp_recovery_hashes`).
- Xác minh email, quên/đặt lại mật khẩu (`auth_tokens`).
- Quản lý phiên/thiết bị (`sessions.user_agent/ip/last_seen`), lịch sử đăng nhập (`login_events`).
- S3 presigned URL, SMTP outbox (`email_outbox`).

## Migration

`0007_learning_expansion` → `0014_two_factor_columns`. Migration 0014 tách cột 2FA để tránh lỗi khi nâng cấp database cũ.

## Biến môi trường mới

Xem `BE/.env.example`:

- `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_TLS`.
- `APP_BASE_URL`, `APP_ENCRYPTION_KEY`, `APP_ENV`.

## Kiểm thử

- `cargo test --locked` tại `BE/`: 10 integration test + 2 unit test.
- `npm test` tại `SC/`: 3 test EVM.
- `npm run typecheck`, `npm run build` tại `FE/`.
- `TEST_DATABASE_URL=... npm run test:chain-flow`: luồng API → EVM → xác minh.
- Kiểm thử thủ công: S3/MinIO, SMTP/Mailpit, 2FA, PDF, giao diện.

## Giới hạn

Chưa có KMS/HSM, multisig, bump gas, EIP-1271, antivirus, rate limit phân tán, automated E2E đầy đủ. Các mục này nằm trong hướng phát triển và được nêu trong báo cáo.
