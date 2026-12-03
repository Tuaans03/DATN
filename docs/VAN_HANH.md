# Vận hành Edu-Bchain

Tài liệu dành cho chạy local, kiểm tra sức khỏe, xử lý hàng đợi giao dịch và chuẩn bị triển khai.

## 1. Thành phần và cổng

| Thành phần | Cổng mặc định | Kiểm tra |
| --- | --- | --- |
| PostgreSQL | 5432 | `pg_isready` hoặc `docker compose ps db` |
| Rust API | 8080 | `curl http://127.0.0.1:8080/api/health` |
| Next.js | 3000 | `http://localhost:3000` |
| Sepolia RPC | HTTPS | `cd SC && npm run check:env` |

Frontend phải mở bằng `http://localhost:3000` để khớp `FRONTEND_ORIGIN`. Nếu đổi domain, cập nhật `FRONTEND_ORIGIN`, `COOKIE_SECURE`, cấu hình HTTPS và khởi động lại API.

## 2. Kiểm tra sức khỏe

### Public health

```sh
curl http://127.0.0.1:8080/api/health
```

Chỉ trả trạng thái API và chain ID; dùng cho load balancer/uptime.

### Manager health

Đăng nhập instructor/admin, mở **/manage/system** hoặc gọi:

```sh
curl -b cookie.txt http://127.0.0.1:8080/api/manage/system
```

Các chỉ số cần xem:

- `chain.chain_id = 11155111`.
- `chain.code_bytes > 0`.
- `chain.owner` và `chain.issuer.authorized`.
- `chain.issuer.balance_eth` đủ trả gas.
- `worker.age_seconds` ≤ 15–30 giây.
- `stats.jobs_pending`, `stats.jobs_failed`.
- `config.trusted_registries`.

### Env/chain CLI

```sh
cd SC
npm run check:env
```

Script chỉ in host RPC, địa chỉ ví, chain ID, block, bytecode, owner, quyền issuer, số dư; không in private key hay API key.

## 3. Chạy local

```sh
docker compose up -d db
cd BE && cargo run -- seed && cargo run
cd FE && npm run dev
```

Hoặc:

```sh
make seed
make dev
```

Nếu dùng PostgreSQL cài sẵn, tạo database riêng và cập nhật `DATABASE_URL`; không bật container trùng cổng 5432.

## 4. Hàng đợi giao dịch

Luồng:

```text
queued → submitted → done
   │          │
   └──────────┴──► failed
```

- Worker chỉ chạy khi có `SEPOLIA_RPC_URL`, `CONTRACT_ADDRESS`, `ISSUER_PRIVATE_KEY`.
- Worker giữ advisory lock trên connection riêng; chỉ một worker ghi giao dịch cho mỗi database.
- Raw transaction và hash được commit trước khi broadcast.
- Lỗi RPC tạm thời: giữ job, ghi `last_error`, retry sau 20 giây.
- Transaction revert: `failed`; sửa nguyên nhân rồi dùng nút “Thử lại”.
- Job đầu hàng đợi chưa xong có thể chặn job sau để bảo toàn thứ tự nonce.

### Khi job kẹt

1. Mở `/manage/system`, xem `last_error`, `attempts`, `tx_hash`.
2. Tra transaction hash trên Sepolia Etherscan.
3. Nếu chưa có receipt: kiểm tra RPC, gas price, số dư ví.
4. Nếu đã có receipt thành công nhưng DB chưa cập nhật: kiểm tra worker heartbeat và log.
5. Nếu transaction revert: sửa quyền issuer/đầu vào, sau đó thử lại.
6. Không sửa trạng thái DB để giả lập thành công.

### Nonce conflict

- Không dùng chung ví issuer với công cụ khác.
- Đối chiếu `eth_getTransactionCount(..., "pending")` với giao dịch ngoài hệ thống.
- Không tự thay nonce nếu chưa hiểu giao dịch đang pending.

## 5. Đổi contract registry

1. Hoàn tất toàn bộ job `queued/submitted` của contract cũ.
2. Deploy contract mới bằng file deployment riêng.
3. Thêm địa chỉ cũ vào `TRUSTED_CONTRACT_ADDRESSES`.
4. Cập nhật `CONTRACT_ADDRESS` trong `BE/.env`, `SC/.env`.
5. Cấp quyền issuer cho ví backend nếu owner khác.
6. Khởi động lại API và kiểm tra `/manage/system`.
7. Chạy smoke test trên testnet.

Không cập nhật đè file deployment cũ; giữ lịch sử.

## 6. Backup và phục hồi

```sh
# Backup logic
pg_dump "$DATABASE_URL" -Fc -f edubchain-$(date +%F).dump

# Phục hồi vào database mới
createdb edubchain_restore
pg_restore -d edubchain_restore edubchain-$(date +%F).dump
```

Không backup private key vào repository. Nếu dùng `.env` local, bảo vệ quyền file và không chia sẻ.

## 7. Triển khai container

```sh
cp BE/.env.example BE/.env      # điền cấu hình thật
cp FE/.env.example FE/.env.local
docker compose build
docker compose run --rm be edu-bchain-api seed
docker compose up -d
```

- `BE/.env` được nạp qua `env_file`; `DATABASE_URL` được override để trỏ service `db`.
- `FE` nhận `API_URL=http://be:8080`.
- Đặt reverse proxy/HTTPS phía trước; bật `COOKIE_SECURE=true`.
- Không public PostgreSQL ra Internet.

## 8. Sự cố thường gặp

| Triệu chứng | Kiểm tra |
| --- | --- |
| 403 khi đăng nhập từ trình duyệt | Sai origin; dùng `http://localhost:3000` hoặc sửa `FRONTEND_ORIGIN` |
| 503 khi yêu cầu chứng chỉ | Thiếu `CONTRACT_ADDRESS` hoặc registry không hợp lệ |
| Worker không heartbeat | Thiếu RPC/contract/key, API không chạy, advisory lock bị giữ |
| Issuer unauthorized | Chạy `set-issuer` bằng owner hoặc dùng đúng ví |
| Job submitted mãi | Mạng chậm, gas thấp, nonce kẹt; tra Etherscan |
| Verify `unavailable` | RPC lỗi hoặc chưa đủ confirmations; thử lại sau |
| Verify `untrusted_registry` | Contract không nằm trong danh sách tin cậy |
| Verify `tampered` | Dữ liệu DB bị sửa hoặc payload/digest không khớp |

## 9. Checklist trước demo/bảo vệ

- [ ] `npm run check:env` báo chain 11155111, issuer authorized, số dư > 0.
- [ ] `/manage/system` báo worker heartbeat mới.
- [ ] Có ít nhất một chứng chỉ valid trong DB demo.
- [ ] Trang verify valid hiển thị đúng NFT owner/locked.
- [ ] Có một chứng chỉ revoked để demo thu hồi.
- [ ] Đã chạy `make test` hoặc các lệnh kiểm thử tương đương.
- [ ] Đã chạy `test:chain-flow` local.
- [ ] Đã lưu ảnh chụp và transaction hash vào `docs/`.
- [ ] Không có `.env` hoặc private key trong tài liệu/slide.

## Token EDU và khóa trả phí

- `TOKEN_ADDRESS` và `TREASURY_ADDRESS` nằm trong `BE/.env`; token phải có bytecode và đúng chain 11155111.
- Học viên cần:
  - Ví đã liên kết bằng chữ ký.
  - Đủ EDU để trả học phí.
  - Một ít ETH Sepolia để trả gas cho giao dịch token.
- Nếu giao dịch thanh toán chưa đủ xác nhận, backend trả lỗi “cần thêm xác nhận”; chờ thêm rồi gửi lại cùng `payment_tx_hash`.
- Mỗi transaction hash chỉ dùng một lần; không sửa `course_payments` để dùng lại.
- Faucet demo: `cd SC && node scripts/paid-course-demo.mjs` cần `RUN_SEPOLIA_TESTS=1`; script tự gửi ETH + EDU và chạy toàn bộ luồng.
- Token EDU là testnet, không có giá trị thật.
