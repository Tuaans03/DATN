# Threat model Edu-Bchain

Tài liệu ngắn gọn cho phạm vi đồ án. Đây không phải audit bảo mật độc lập.

## 1. Tài sản

- Tài khoản và phiên đăng nhập.
- Nội dung khóa học, bài học, đề kiểm tra và đáp án đúng.
- Kết quả thi, tiến độ và chứng chỉ.
- Private key của ví issuer.
- Quyền issuer/owner của Smart Contract.
- Tính toàn vẹn của bằng chứng on-chain.

## 2. Tác nhân

- Người học hợp lệ.
- Người học tò mò hoặc gian lận thi.
- Giảng viên không thuộc khóa học.
- Quản trị viên.
- Kẻ tấn công có tài khoản hoặc không có tài khoản.
- Người vận hành ví issuer.
- Nhà cung cấp RPC.
- Chủ hợp đồng hoặc issuer độc hại.

## 3. Ranh giới tin cậy

```text
Browser (không tin cậy)
  │ cookie + same-origin
Next.js proxy (tin cậy một phần, server-only API_URL)
  │ HTTP nội bộ
Rust API (tin cậy logic nghiệp vụ)
  ├── PostgreSQL (nguồn dữ liệu)
  ├── Outbox worker (giữ private key)
  └── Sepolia RPC (bên ngoài, dữ liệu công khai)
        └── CertificateRegistry (bằng chứng on-chain)
```

## 4. Mối đe dọa và biện pháp

| Mối đe dọa | Tác động | Biện pháp hiện có | Tồn dư |
| --- | --- | --- | --- |
| Credential stuffing / brute force | Chiếm tài khoản | Argon2id, rate limit 10/phút, cookie HttpOnly | Rate limit trong RAM, chưa phân tán |
| Đánh cắp session | Mạo danh người dùng | cookie HttpOnly, SameSite=Lax, hết hạn 12h, DB chỉ lưu hash | Chưa có 2FA |
| CSRF | Thao tác ngoài ý muốn | Kiểm tra Origin cho mutation, SameSite | Thiếu Origin được phép cho CLI |
| Leo thang quyền | Student gọi API quản trị | Kiểm tra role ở Rust, test âm | Admin có quyền lớn |
| Sửa nội dung khóa đã publish | Thay đổi đề/đáp án | Khóa sau publish/ghi danh, row lock | Không có versioning nội dung |
| Gian lận thi | Điểm không trung thực | Chấm ở server, không trả đáp án, snapshot | Không chống gian lận có giám sát |
| Sửa DB chứng chỉ | Làm giả chứng chỉ | So hash payload với chain, trusted registry | DB admin vẫn có thể phá dữ liệu trước khi cấp |
| Thay registry độc hại | Tự tạo bằng chứng giả | `TRUSTED_CONTRACT_ADDRESSES`, kiểm tra chain ID | Danh sách tin cậy do người vận hành quản lý |
| Lộ private key issuer | Cấp/thu hồi tùy ý | Key chỉ ở BE, không xuống FE | Chưa có KMS/HSM/multisig |
| RPC giả hoặc lỗi | Xác minh sai | Kiểm tra chain ID/bytecode, trả `unavailable` | Phụ thuộc nhà cung cấp RPC |
| Reorg chuỗi | DB lệch chain | Chờ confirmations, đọc lại receipt/block canonical | Không theo dõi reorg sâu |
| Giao dịch kẹt | Hàng đợi dừng | Lưu raw tx, retry, cảnh báo job | Chưa tự bump gas/thay nonce |
| Rò rỉ PII on-chain | Mất quyền riêng tư | Không lưu tên/email/điểm on-chain; learner_ref theo từng chứng chỉ | Payload công khai khi có mã chứng chỉ |
| Đọc thông báo người khác | Lộ thông tin nội bộ | API lọc theo `user_id`; đánh dấu/đọc người khác trả 404 | Thông báo chứa tiêu đề khóa/chứng chỉ của chính người dùng |
| Phishing / mất ví | Mất quyền nhận NFT | Không yêu cầu private key, ký thông điệp | Chưa có khôi phục ví/EIP-1271 |
| XSS | Đánh cắp phiên | React escapes mặc định, cookie HttpOnly | Cần CSP khi triển khai công khai |
| Lộ file `.env` | Mất key/RPC | `.gitignore`, `.dockerignore`, không commit | Cần quyền file và secret manager |

## 5. Nguyên tắc thiết kế bảo mật

1. Không tin dữ liệu từ trình duyệt; mọi kiểm tra ở Rust.
2. Không đưa secret vào frontend hoặc tài liệu.
3. Blockchain chỉ là bằng chứng; không thay thế kiểm soát truy cập DB.
4. Không kết luận hợp lệ nếu chưa đọc được chain hoặc registry không tin cậy.
5. Ghi giao dịch đã ký trước khi broadcast; không coi timeout là thất bại.
6. Mọi thay đổi quyền và thu hồi đều có audit log.
7. Giới hạn phạm vi và ghi rõ điểm tin cậy còn lại.

## 6. Việc cần làm khi triển khai công khai

- HTTPS, HSTS, CSP, cookie Secure.
- KMS/HSM hoặc multisig cho ví issuer.
- Rate limit phân tán, CAPTCHA cho đăng ký nếu cần.
- Email xác minh, quên mật khẩu, 2FA cho admin.
- Giám sát, cảnh báo số dư/nonce/job kẹt.
- Backup PostgreSQL, kiểm thử phục hồi.
- Audit bên ngoài và kiểm thử tải.
