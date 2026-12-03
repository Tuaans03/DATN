# Realtime WSS và chain scanner backup

## Thành phần

- `/ws` — WebSocket trong Rust API; xác thực bằng cookie `edu_session`, kiểm tra `Origin`.
- `chain_events` — event on-chain đã index; `chain_cursor` — block cuối đã quét; `scanner_status` — heartbeat.
- `edu-bchain-api scanner` — process read-only, không giữ private key, chạy riêng và `restart: always`.
- PostgreSQL `LISTEN/NOTIFY`:
  - `edubchain_notifications` do trigger trên bảng `notifications` phát.
  - `edubchain_events` do scanner phát.
- Rust `realtime::listener` nhận notify và broadcast tới các WebSocket đang mở.

## Chạy local

```bash
# API có WSS + listener
cd BE && cargo run

# Scanner riêng (terminal khác), cùng DB/RPC/contract
cd BE && SCANNER_BACKFILL_BLOCKS=2000 cargo run -- scanner
```

Frontend local cần:

```env
NEXT_PUBLIC_WS_URL=ws://127.0.0.1:8080/ws
```

Production để trống; frontend dùng `wss://<host>/ws` qua Caddy.

## Deploy VPS dùng chung

Xem [deploy/PROD.md](../deploy/PROD.md). Nếu 80/443 đã có Nginx của app khác, thêm `deploy/nginx-edubchain.conf` và dùng certbot; không chạy Caddy và không sửa app cũ.

## Caddy

```caddyfile
demo.example.com {
  handle /ws* { reverse_proxy 127.0.0.1:8080 }
  handle /api/* { reverse_proxy 127.0.0.1:3000 }
  handle { reverse_proxy 127.0.0.1:3000 }
}
```

`FRONTEND_ORIGIN` và `APP_BASE_URL` phải là `https://demo.example.com`; đặt `COOKIE_SECURE=true`.

## Kiểm tra

```bash
curl -s http://127.0.0.1:8080/api/manage/scanner -b cookie.txt
# mở DevTools → Network → WS → /ws
```

- Notification mới → badge/toast cập nhật ngay.
- `/manage/system` có card scanner: block cuối, số event, heartbeat, lỗi gần nhất.
- Scanner phát hiện reorg: lùi 12 block, xóa event phía sau, quét lại.
- Scanner đối soát chứng chỉ `queued/submitted → confirmed` và `confirmed/revocation_pending → revoked` từ event on-chain.

## Giới hạn

- Scanner là backup/observability; outbox worker vẫn là nguồn gửi giao dịch.
- Nếu nhiều API instance, mỗi instance có listener riêng; WSS vẫn hoạt động nhờ `pg_notify`.
- Chưa có SSE fallback; nếu môi trường chặn WebSocket cần bổ sung.
