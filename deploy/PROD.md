# Deploy demo lên VPS

Mục tiêu: chạy DB + Rust API + scanner + Next.js sau Nginx có sẵn, **không sửa ứng dụng khác** trên cùng server.

## 1. Kiểm tra tài nguyên trước khi build

```sh
nproc
free -h
df -h /
docker --version
docker compose version
ss -tlnp | grep -E ':(80|443|3000|8080|5432)\b'
```

Khuyến nghị tối thiểu: 2 vCPU, 2 GB RAM, 8 GB trống. Nếu RAM ≤ 2 GB, tạo swap trước khi build:

```sh
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

Không build khi ứng dụng cũ đang dùng gần hết RAM; build Rust/Next có thể spike 1.5–2 GB.

## 2. Chuẩn bị thư mục và biến môi trường

```sh
mkdir -p /opt/edubchain && cd /opt/edubchain
# copy deploy/compose.prod.yaml -> compose.yaml, deploy/be.env.example -> be.env
cp deploy/be.env.example be.env
chmod 600 be.env
```

Sửa `be.env` tối thiểu:

```env
DATABASE_URL=postgres://edubchain:CHANGE_ME@db:5432/edubchain
SEPOLIA_RPC_URL=...
CONTRACT_ADDRESS=0xf5Be3bb63c113c0976d05A82CE4D6Fa46253B7bc
ISSUER_PRIVATE_KEY=...
CHAIN_ID=11155111
CHAIN_CONFIRMATIONS=2
DEMO_PASSWORD=...
APP_ENCRYPTION_KEY=<32-byte hex>
APP_ENV=production
COOKIE_SECURE=true
FRONTEND_ORIGIN=https://163-223-211-178.sslip.io
APP_BASE_URL=https://163-223-211-178.sslip.io
```

Tạo key:

```sh
openssl rand -hex 32
```

Đặt `POSTGRES_PASSWORD` trong `.env` cạnh `compose.yaml` (compose đọc biến này):

```env
POSTGRES_PASSWORD=<random>
DEMO_DOMAIN=163-223-211-178.sslip.io
FRONTEND_ORIGIN=https://163-223-211-178.sslip.io
APP_BASE_URL=https://163-223-211-178.sslip.io
COOKIE_SECURE=true
APP_ENV=production
```

## 3. Build và chạy

```sh
cd /opt/edubchain
# Images đã được build sẵn ở máy khác và load vào server:
# docker load < edubchain-be.tar; docker load < edubchain-fe.tar
docker compose up -d db
docker compose run --rm be edu-bchain-api seed
docker compose up -d be scanner fe
docker compose ps
curl -s http://127.0.0.1:8080/api/health
```

Kiểm tra scanner:

```sh
curl -s -b /tmp/admin.cookie http://127.0.0.1:8080/api/manage/scanner
```

## 4. Nginx + TLS (khi 80/443 đã có app khác)

Không chạy service `caddy` nếu Nginx đang giữ 80/443. Thêm vhost riêng:

```sh
# 1. Bật vhost HTTP tạm để certbot giải challenge.
cp deploy/nginx-edubchain-http.conf /etc/nginx/sites-available/edubchain
ln -sf /etc/nginx/sites-available/edubchain /etc/nginx/sites-enabled/edubchain
nginx -t && systemctl reload nginx

# 2. Xin cert (webroot dùng chung với app cũ).
certbot certonly --webroot -w /var/www/letsencrypt \
  -d 163-223-211-178.sslip.io --non-interactive --agree-tos \
  --register-unsafely-without-email

# 3. Thay bằng vhost HTTPS đầy đủ, route /ws thẳng Rust API.
cp deploy/nginx-edubchain.conf /etc/nginx/sites-available/edubchain
nginx -t && systemctl reload nginx
```

Nếu Nginx của app cũ dùng `sites-enabled`, có thể đặt file vào `/etc/nginx/sites-available` và symlink; chỉ reload, không restart toàn bộ.

Kiểm tra:

```sh
curl -sI https://163-223-211-178.sslip.io/
curl -s https://163-223-211-178.sslip.io/api/health
```

WebSocket: mở DevTools → Network → WS → `/ws`; hoặc:

```sh
node -e "const WebSocket=require('ws');const w=new WebSocket('wss://163-223-211-178.sslip.io/ws',{headers:{Cookie:process.env.COOKIE}});w.on('open',()=>console.log('OPEN'));w.on('message',m=>console.log(String(m).slice(0,120)));setTimeout(()=>process.exit(0),5000)"
```

## 5. Nếu dùng Caddy thay Nginx

Chỉ khi 80/443 trống:

```sh
DEMO_DOMAIN=163-223-211-178.sslip.io docker compose --profile prod up -d caddy
```

Caddy tự xin cert và route `/ws` thẳng về `be:8080`.

## 6. Rollback

```sh
cd /opt/edubchain
docker compose down
rm -f /etc/nginx/conf.d/edubchain.conf
nginx -t && systemctl reload nginx
```

Lệnh trên chỉ dừng stack Edu-Bchain; không restart/xóa app cũ. Không dùng `docker system prune -a` trên server dùng chung.
