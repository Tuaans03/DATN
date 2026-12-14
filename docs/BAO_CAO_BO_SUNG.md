# Báo cáo bổ sung trước buổi bảo vệ

Tài liệu này đối chiếu 3 file đã đọc:

- `BaoCao_DATN_NguyenQuocTuan_hoan_chinh.pdf` — 129 trang.
- `CNTT_2021601564_NguyenQuocTuan_Poster.pdf`.
- `CNTT_2021601564_NguyenQuocTuan_Slide.pptx` — 15 slide + speaker notes.

Mục tiêu: chỉ ra phần logic còn thiếu, chốt kịch bản demo và thống nhất env khi đẩy lên VPS.

## 1. Kết luận nhanh

Ba file mô tả đúng kiến trúc và phần lớn chức năng đang có. Các điểm **lệch giữa báo cáo và bản deploy** đã được xử lý trong ngày:

| Hạng mục | Trước | Hiện tại |
| --- | --- | --- |
| Số khóa học | Báo cáo: 9; VPS: 5 | **9 khóa** |
| Số bài học | Báo cáo: 81; VPS: 51 | **81 bài** |
| Video | Báo cáo: 25; VPS: 5 | **30 video** (nhiều hơn báo cáo) |
| Chứng chỉ | VPS: 1 valid | **7 bản ghi**: 2 valid + 5 revoked, có thể demo cả hai |
| Menu theo role | Giảng viên vẫn thấy màn học viên | Đã lọc đúng role |
| Tìm kiếm | Phải gõ rồi bấm Tìm | Mở lên hiện tất cả, gõ tới đâu lọc tới đó |
| Thu hồi | Giảng viên thu hồi trực tiếp | Giảng viên gửi đề nghị, **admin duyệt mới revoke** |
| Command Palette | Vẫn chứa link học viên cho teacher | Đã lọc theo role + thêm link quản trị |

## 2. Logic/chức năng còn thiếu hoặc chưa đồng bộ

### P0 — ảnh hưởng trực tiếp buổi demo

1. **S3 và SMTP đã bật**
   - SMTP Gmail đã cấu hình và test gửi thành công tới `nguyenquoctuan.work@gmail.com` (worker báo `sent`).
   - S3 Cloudflare R2 đã cấu hình bucket `edubchain-media`; upload ảnh qua API trả URL presigned và tải lại được (HTTP 200).
   - Có thể demo upload avatar/cover/tài nguyên; email verification hoạt động với địa chỉ thật.

2. **`student@edubchain.local` đang bật 2FA**
   - Đăng nhập sẽ trả `two_factor_required`.
   - Dùng `demo.learner@edubchain.local / DemoLearner@2026` cho luồng học viên.
   - Chỉ dùng `student` khi có mã TOTP.

3. **Số liệu trong báo cáo và VPS**
   - Báo cáo ghi 9 khóa/81 bài/25 video. VPS hiện 9/81/30.
   - Báo cáo ghi 3 chứng chỉ. VPS hiện 7 bản ghi (2 valid, 5 revoked) sau các lần test.
   - Khi trình bày nên nói “bộ dữ liệu demo hiện có 9 khóa, 81 bài, 30 video; một số chứng chỉ test đã thu hồi”, tránh đọc số cũ.

4. **S3 presigned URL cần host public**
   - Nếu dùng MinIO nội bộ `minio:9000`, trình duyệt không mở được URL presigned.
   - Cần endpoint S3 public (ví dụ `https://s3.domain`) hoặc chấp nhận tắt upload như hiện tại.

### P1 — nên bổ sung nếu hội đồng hỏi hoặc có thời gian

5. **Replay notification khi WSS mất kết nối**
   - Hiện chỉ replay `chain_event` theo `after=<id>`; notification bị lỡ trong lúc mất mạng không được replay thành toast.
   - Badge/tổng số vẫn đúng khi tải lại trang nhờ API notification.
   - Đề xuất: thêm cursor notification hoặc lưu `last_notification_id` và replay tương tự chain event.

6. **Trang chủ của giảng viên/admin vẫn là trang học viên**
   - Giảng viên đăng nhập vào `/` thấy dashboard học tập trống; phải tự bấm `/manage`.
   - Đề xuất: redirect teacher → `/manage`, admin → `/admin`, hoặc render dashboard theo role.

7. **Chưa có màn chi tiết người dùng cho admin**
   - Hiện có bảng tài khoản + modal đổi role/khóa.
   - Nếu bị hỏi “xem chi tiết user”, cần thêm modal/page: phiên đăng nhập, lịch sử login, khóa học đã ghi danh, chứng chỉ, audit của user.

8. **Outbox chưa bump gas/thay nonce**
   - Giao dịch kẹt có thể chặn các job sau. Đây là hạn chế đã ghi trong báo cáo.
   - Đề xuất: theo dõi nonce, thay thế giao dịch cùng nonce với gas cao hơn, hoặc chuyển job sang `failed` sau timeout.

9. **Scanner mới rewind 12 block**
   - Đủ cho demo Sepolia nhưng chưa xử lý reorg sâu.
   - Đề xuất: cấu hình `SCANNER_REORG_DEPTH`, lưu block hash theo từng block hoặc dùng finality của RPC.

10. **Chưa có E2E tự động trong CI và chưa test tải**
    - Đã ghi trong mục Hạn chế của báo cáo.
    - Có thể bổ sung Playwright + GitHub Actions; load test bằng k6.

### P2 — đã ghi rõ trong báo cáo, không cần làm trước buổi bảo vệ

- KMS/HSM, multisig, EIP-1271, khôi phục ví.
- Antivirus cho tệp, rate limit phân tán, backup tự động, giám sát 24/7.
- Rich text editor, upload video trực tiếp, livestream, mobile app, AI chấm tự luận.
- Dark mode, i18n, PWA, test Safari/Firefox.
- Revenue share, refund, subscription, thanh toán đa token.

## 3. Kịch bản demo đề xuất (12–15 phút)

### Chuẩn bị trước 5 phút

Mở sẵn các tab:

1. Web: `https://163-223-211-178.sslip.io`
2. Health: `https://163-223-211-178.sslip.io/api/health`
3. Admin: `/admin`
4. Teacher: `/manage`
5. Valid certificate: `/verify/1a6436bc-d8ed-4479-8fcb-a9de6ac10870`
6. Revoked certificate: `/verify/96f857c3-f3fe-4fac-a8e0-900eab457308`

Tài khoản:

```text
Học viên demo: demo.learner@edubchain.local / DemoLearner@2026
Giảng viên:    teacher@edubchain.local / EduBchain@2026
Quản trị:      admin@edubchain.local / EduBchain@2026
```

Không dùng `student@edubchain.local` trong demo vì tài khoản này bật 2FA.

### Cảnh 1 — Tổng quan, catalog, tìm kiếm (2 phút)

1. Mở trang chủ: 9 khóa, 81 bài, 61 lượt ghi danh; card có ảnh bìa, giảng viên, rating.
2. Mở `/courses`: 9 khóa, 4 giảng viên chính + 2 giảng viên mới cho UI/UX và Data/AI; có khóa free và khóa trả phí 99/149/199/249 EDU.
3. Mở `/search`:
   - Mở lên đã hiện **9 khóa, 81 bài, 6 giảng viên**.
   - Gõ `solidity`: 1 khóa + 5 bài.
   - Gõ `chung chi`: lọc ngay các khóa có mô tả chứng chỉ, không cần bấm Tìm.
   - Gõ không dấu vẫn khớp có dấu.
4. Nhấn `Ctrl/Cmd + K`: Command Palette hiện link theo role, gõ `manage` hoặc `solidity`.

### Cảnh 2 — Chi tiết khóa học và học tập (2 phút)

1. Mở “Nhập môn Blockchain”:
   - 3 bài, 3 câu hỏi, 4.7★, có announcement và Q&A giảng viên trả lời.
2. Đăng nhập `demo.learner` ở tab riêng.
3. `/learning`: mở bài, video YouTube, đánh dấu hoàn thành, ghi chú/bookmark.
4. Mở `/transcript`: tiến độ, điểm quiz, chứng chỉ.
5. Nói rõ: quiz chấm ở Rust, snapshot câu hỏi, tối đa 5 lượt, timer; bài tập/S3 đã có code nhưng VPS đang tắt S3.

### Cảnh 3 — Giảng viên (2 phút)

1. Đăng nhập `teacher`, mở `/manage`:
   - 3 khóa của giảng viên (Blockchain, Nhập môn, Thuyết trình), 19 học viên, 6 chứng chỉ đã ghi nhận.
2. `/manage/revenue`: 796 EDU, 4 lượt mua, biểu đồ 3 tháng.
3. `/manage/analytics`: 19 học viên, 28 lượt ghi danh, 86% tỉ lệ đạt.
4. `/manage/system`: RPC, issuer, worker heartbeat, scanner hơn 30 event, feed on-chain.
5. Nếu còn thời gian: mở trình soạn khóa học, show chương/bài/câu hỏi; không tạo mới.

### Cảnh 4 — Chứng chỉ hợp lệ và đã thu hồi (3 phút)

1. Mở `/certificates` của `demo.learner`: chứng chỉ `1a6436bc-d8ed-4479-8fcb-a9de6ac10870`, trạng thái confirmed.
2. Bấm tải PDF: có QR, tên, khóa, điểm, mã, ví, tx.
3. Mở `/verify/1a6436bc-d8ed-4479-8fcb-a9de6ac10870` ở tab ẩn danh:
   - `valid`, digest khớp, owner đúng ví, `locked=true`.
4. Mở `/verify/96f857c3-f3fe-4fac-a8e0-900eab457308`:
   - `revoked`, vẫn còn NFT trong ví, vẫn locked, có tx revoke.
5. Giải thích: dữ liệu chi tiết ở PostgreSQL; on-chain chỉ có digest, mã, ví, thời điểm, trạng thái. Sửa DB sẽ làm digest lệch → `tampered`.

### Cảnh 5 — Quy trình thu hồi có admin duyệt (2 phút)

1. Giảng viên `/manage`: chứng chỉ confirmed → **Gửi thu hồi** → nhập lý do.
2. Hệ thống báo “đang chờ admin duyệt”; chưa có giao dịch on-chain.
3. Đăng nhập admin → `/admin/revocations`: thấy đề nghị.
4. Bấm **Từ chối** để giữ chứng chỉ demo; giải thích nếu **Duyệt** thì worker mới gửi revoke.
5. Nhấn mạnh: giảng viên gọi trực tiếp API revoke sẽ bị `403`; chỉ admin được thu hồi trực tiếp.

### Cảnh 6 — Quản trị, scanner, WSS (1 phút)

1. `/admin`: 27 tài khoản (2 admin, 6 giảng viên, 19 học viên), 1 tài khoản bị khóa, audit log 15 sự kiện trải theo ngày.
2. `/manage/system`: scanner heartbeat, block đã quét, 21 event on-chain.
3. WSS: mở chuông thông báo; giải thích `pg_notify` → Rust `/ws` → badge/toast, có replay chain event khi reconnect.
4. Kết luận: hệ thống chạy thật trên Sepolia; S3 (Cloudflare R2) và SMTP Gmail đã bật và test thành công.

### Phương án B — test E2E thật 3 role

Chỉ chạy khi có thời gian và chấp nhận dùng gas Sepolia:

```bash
cd "/Users/24h/Documents/vs code/DATN"
SEED_API_URL=https://163-223-211-178.sslip.io \
SEED_ORIGIN=https://163-223-211-178.sslip.io \
npm run test:role-tx
```

Script tạo 2 học viên mới, mint 2 NFT, sau đó:

- Admin thu hồi trực tiếp chứng chỉ A.
- Giảng viên gửi đề nghị thu hồi chứng chỉ B.
- Admin duyệt đề nghị B; worker gửi revoke.
- Kiểm tra `/verify` cả A và B chuyển `revoked`; NFT vẫn trong ví, `locked=true`.

Không dùng chứng chỉ demo `1a6436...` cho nhánh duyệt nếu muốn giữ nó valid.

### Phương án dự phòng

- RPC/Sepolia lỗi: dùng ảnh trong báo cáo và trang `/manage/system` (scanner đã index event cũ), không thao tác mint mới.
- Mạng chậm: bỏ phần quiz/PDF, tập trung catalog, verify valid/revoked, admin duyệt thu hồi.
- Nếu admin/teacher login lỗi: dùng lại tab đã đăng nhập từ trước; không đăng xuất hàng loạt.
- Không bấm upload/S3 hoặc đăng ký mới trong demo.

## 4. Env đẩy lên server

### 4.1. Env backend `/opt/edubchain/be.env`

```env
DATABASE_URL=postgres://edubchain:<POSTGRES_PASSWORD>@db:5432/edubchain
BIND_ADDRESS=0.0.0.0:8080
FRONTEND_ORIGIN=https://163-223-211-178.sslip.io
COOKIE_SECURE=true
RUST_LOG=edu_bchain_api=info,tower_http=warn
SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
CHAIN_ID=11155111
CONTRACT_ADDRESS=0xf5Be3bb63c113c0976d05A82CE4D6Fa46253B7bc
ISSUER_PRIVATE_KEY=<private-key-issuer>
CHAIN_CONFIRMATIONS=2
DEMO_PASSWORD=EduBchain@2026
TRUSTED_CONTRACT_ADDRESSES=0xc3c448F306E95133Eb9863627de55D3DE2Cbbe4E
TOKEN_ADDRESS=0xf2eCf86615F48799165282f94A919EC3c378e6Aa
TREASURY_ADDRESS=0x7F27BDe4B3C9A322fC2FC8626B7c6341576603c2
APP_BASE_URL=https://163-223-211-178.sslip.io
APP_ENCRYPTION_KEY=<base64-32-byte-hoặc-64-hex>
APP_ENV=production
SCANNER_BACKFILL_BLOCKS=2000
```

Env compose `/opt/edubchain/.env`:

```env
POSTGRES_PASSWORD=<random>
FRONTEND_ORIGIN=https://163-223-211-178.sslip.io
APP_BASE_URL=https://163-223-211-178.sslip.io
COOKIE_SECURE=true
APP_ENV=production
```

### 4.2. S3/SMTP tùy chọn

```env
S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
S3_REGION=auto
S3_BUCKET=edubchain-media
S3_ACCESS_KEY_ID=<R2_ACCESS_KEY>
S3_SECRET_ACCESS_KEY=<R2_SECRET_KEY>

SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM=no-reply@edubchain.local
SMTP_TLS=true
```

Lưu ý Gmail/Google Workspace:

- Code dùng `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_TLS=true`, không dùng `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`.
- Phải dùng **App Password 16 ký tự** (bỏ khoảng trắng), không dùng mật khẩu đăng nhập Google thường.
- `SMTP_FROM` phải trùng tài khoản Gmail gửi.
- Nếu Gmail trả `535 5.7.8 Username and Password not accepted`, App Password đã sai/hết hiệu lực hoặc tài khoản chưa bật 2-Step Verification.

Lưu ý:

- Với Cloudflare R2: `S3_REGION=auto`, endpoint dạng `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`; presigned URL truy cập trực tiếp được.
- Với MinIO nội bộ: phải expose endpoint public, không dùng `http://minio:9000`.
- Nếu endpoint S3 không public hoặc SMTP sai App Password, upload/email sẽ lỗi; để trống thì app vẫn chạy nhưng upload trả 503 và email nằm outbox.
- `APP_ENCRYPTION_KEY` phải là 32 byte base64 hoặc 64 ký tự hex. Nếu dùng hex, bản BE mới đã hỗ trợ.

### 4.3. Frontend

Không cần `NEXT_PUBLIC_WS_URL` trên production. Compose đặt `API_URL=http://be:8080`; frontend tự dùng `wss://<host>/ws`.

### 4.4. Cập nhật env trên server

```bash
ssh root@163.223.211.178
cd /opt/edubchain
cp be.env be.env.bak
nano be.env
docker compose up -d --force-recreate be scanner
docker compose logs --tail=50 be
docker compose logs --tail=30 scanner
```

Không sửa `/etc/nginx/sites-available/senaai`, không restart/xóa service `senaai`. Chỉ vhost `edubchain` và stack `/opt/edubchain` thuộc đồ án.

### 4.5. Kiểm tra sau deploy

```bash
curl -s https://163-223-211-178.sslip.io/api/health
curl -s -b cookie.txt https://163-223-211-178.sslip.io/api/manage/scanner
curl -s https://163-223-211-178.sslip.io/api/verify/1a6436bc-d8ed-4479-8fcb-a9de6ac10870
curl -s https://163-223-211-178.sslip.io/api/verify/96f857c3-f3fe-4fac-a8e0-900eab457308
```

## 5. Câu hỏi hội đồng có thể hỏi

- **Vì sao không đưa toàn bộ dữ liệu lên chain?** Dữ liệu học tập/PII ở PostgreSQL/S3; chain chỉ lưu digest, mã, ví, thời điểm, trạng thái để giảm chi phí và bảo vệ dữ liệu.
- **Làm sao biết chứng chỉ bị sửa?** Tính lại canonical payload + Keccak-256, so với digest trên hợp đồng; lệch → `tampered`.
- **Thu hồi có xóa NFT không?** Không. NFT vẫn trong ví, vẫn locked; trạng thái revoked đổi metadata/verify.
- **Ai được thu hồi?** Admin thu hồi trực tiếp; giảng viên gửi đề nghị, admin duyệt, worker mới gửi giao dịch.
- **Nếu RPC lỗi?** Verify trả `unavailable`, không kết luận valid; outbox giữ job/raw tx để retry.
- **S3 dùng gì?** Cloudflare R2 bucket `edubchain-media`; API ký presigned URL, trình duyệt tải trực tiếp; không dùng MinIO nội bộ trên VPS.
- **Điểm mạnh so với Web2?** Bằng chứng on-chain có thể đối chiếu độc lập, phát hiện sửa digest và trạng thái thu hồi.
