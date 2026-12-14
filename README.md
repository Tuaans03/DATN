# Edu-Bchain

**Xây dựng nền tảng học trực tuyến Edu-Bchain ứng dụng công nghệ Blockchain.**

Source gồm Next.js + TypeScript, API Rust (Axum + SQLx), PostgreSQL và Smart Contract Solidity. Mạng đích duy nhất là **Ethereum Sepolia, chain ID 11155111**.

## Demo trực tuyến

- Web: <https://163-223-211-178.sslip.io>
- Health: <https://163-223-211-178.sslip.io/api/health>
- WSS: `wss://163-223-211-178.sslip.io/ws`
- Tài khoản seed: `admin@edubchain.local`, `teacher@edubchain.local`, `student@edubchain.local` (mật khẩu do người triển khai đặt trong `DEMO_PASSWORD`).

Hạ tầng demo chạy cùng Nginx với một ứng dụng khác; chỉ thêm vhost riêng, không sửa ứng dụng cũ. Hướng dẫn tại [deploy/PROD.md](deploy/PROD.md).

## Chức năng hiện có

- Đăng ký, đăng nhập bằng phiên HttpOnly; phân quyền quản trị viên, giảng viên, người học.
- Tìm kiếm khóa học, ghi danh, học bài, đánh dấu tiến độ, kiểm tra trắc nghiệm; chấm điểm ở Rust, tối đa 5 lượt thi.
- Quản lý khóa học, bài học và câu hỏi; xuất bản/ẩn khóa học, theo dõi học viên. Khóa nội dung khi đã có người ghi danh.
- Chứng chỉ NFT ERC-721 khóa chuyển nhượng theo ERC-5192; liên kết ví người học bằng chữ ký, mint khi đủ điều kiện; hàng đợi PostgreSQL lưu giao dịch đã ký trước khi phát lên mạng, phục hồi sau khởi động lại.
- Xác minh công khai bằng mã hoặc QR, đối chiếu Keccak-256 với dữ liệu hợp đồng; hỗ trợ thu hồi chứng chỉ, tải bằng chứng JSON và in/lưu PDF qua trình duyệt.
- Quản trị tài khoản, cấp vai trò, khóa tài khoản và xem nhật ký.
- Hồ sơ cá nhân, đổi mật khẩu và luân chuyển phiên đăng nhập.
- Thông báo in-app: liên kết ví, yêu cầu cấp, xác nhận, thu hồi, giao dịch thất bại.
- Đánh giá khóa học 1–5 sao, phân bố điểm, danh sách nhận xét và cập nhật đánh giá của chính mình.
- Danh sách khóa học yêu thích, lưu/bỏ lưu và hiển thị rating trên card khóa học.
- Khóa học trả phí bằng token **EDU** (ERC-20 trên Sepolia); backend xác minh giao dịch chuyển token tới treasury trước khi ghi danh.
- Giảng viên có thể cập nhật học phí token của khóa đã xuất bản mà không sửa nội dung.
- Xem lại đáp án sau khi đạt hoặc hết 5 lượt thi, dựa trên snapshot đã lưu.
- Dashboard phân tích đào tạo: quy mô khóa, tỷ lệ đạt, chứng chỉ, ghi danh theo tháng.
- Thống kê công khai trên trang chủ và nhúng video YouTube/Vimeo an toàn.
- Bảng vận hành: chain/contract/issuer balance, worker heartbeat, hàng đợi giao dịch, retry job thất bại.
- Phân trang danh sách quản trị, lọc nhật ký, xuất CSV audit, toast/skeleton và cải thiện responsive.
- **v2:** chương học, tài nguyên S3, ghi chú/bookmark, hỏi đáp, thông báo khóa học, gợi ý và tìm kiếm toàn cục.
- **v2:** ngân hàng câu hỏi nhiều loại, random/timer, bài tập nộp tệp, sổ điểm/transcript và xuất CSV.
- **v2:** hồ sơ giảng viên, doanh thu, duyệt khóa học, danh mục, coupon, batch chứng chỉ, PDF có QR.
- **v2:** portfolio công khai, badge/streak, 2FA TOTP, xác minh email/reset mật khẩu, quản lý phiên, SMTP outbox.
- **v2:** WebSocket `/ws` đẩy notification/chain event realtime; scanner read-only quét `eth_getLogs`, đối soát chứng chỉ và chạy như service backup.
- **v2:** lộ trình học tập `/pathway`, bảng lệnh nhanh `Ctrl/Cmd+K`, skip link, WCAG AA và tối ưu responsive tới 390 px.
- **v2:** bộ dữ liệu 9 khóa học/81 bài học/25 video YouTube và script `test:role-tx` kiểm thử end-to-end đến giao dịch Sepolia cho học viên, giảng viên, admin.
- Script kiểm tra môi trường an toàn, tạo chứng chỉ demo Sepolia và bộ kịch bản demo/bảo vệ.

Không tạo giao dịch hoặc chứng chỉ Blockchain giả khi chưa cấu hình hợp đồng/ví. Nội dung khóa học và tài khoản demo được seed cục bộ; không phải dữ liệu của sinh viên thật.

## Cấu trúc

```text
SC/       Solidity, compiler, kiểm thử EVM, triển khai, kiểm tra env và demo Sepolia
BE/       Rust API, worker giao dịch, migrations và integration tests
FE/       Next.js App Router, giao diện tiếng Việt, proxy cùng origin
docs/     Hướng dẫn, API/OpenAPI, kiến trúc, demo và kết quả kiểm chứng
scripts/  Script chạy local và tiện ích
compose.yaml  PostgreSQL + API + web cho môi trường local/container
Makefile  Lệnh tắt cho các thao tác thường dùng
```

## Yêu cầu môi trường

- Node.js 22 LTS và npm.
- Rust stable hiện hành, Cargo, thành phần rustfmt (`rustup component add rustfmt`). Nếu Rust đã cài nhưng terminal chưa nhận `cargo`, chạy `source "$HOME/.cargo/env"`.
- PostgreSQL 16+ hoặc Docker để chạy dịch vụ `db` trong `compose.yaml`.
- RPC Sepolia và ví có ETH thử nghiệm khi sử dụng tính năng ghi Blockchain.

## Chạy nhanh

Nếu `BE/.env` và `FE/.env.local` đã tồn tại, giữ cấu hình đang dùng thay vì sao chép đè các file mẫu.

Chạy các lệnh từ thư mục dự án. Nếu đã có PostgreSQL đang chiếm cổng 5432, dùng instance đó và tạo database riêng, không bật thêm container trùng cổng.

Cách nhanh sau khi đã có `BE/.env` và `FE/.env.local`:

```sh
make seed   # lần đầu
make dev    # DB + API + web
```

Triển khai demo lên VPS dùng chung (Nginx sẵn có, không đụng app khác): xem [deploy/PROD.md](deploy/PROD.md).

Hoặc chạy toàn bộ bằng container:

```sh
# Cần BE/.env và FE/.env.local trước khi chạy compose
docker compose build
docker compose run --rm be edu-bchain-api seed   # lần đầu, tạo tài khoản/khóa học demo
docker compose up -d
```

Luôn mở web bằng **http://localhost:3000** để khớp `FRONTEND_ORIGIN`; không dùng `127.0.0.1` trừ khi đổi biến môi trường tương ứng.

### 1. PostgreSQL

```sh
docker compose up -d db
```

Hoặc tự tạo database `edubchain` và một tài khoản có quyền kết nối/tạo bảng. Sửa `DATABASE_URL` theo tài khoản của máy bạn.

### 2. Backend

```sh
cd BE
cp .env.example .env
# Sửa DATABASE_URL trong .env trước khi chạy.
cargo run -- seed
cargo run
```

Migrations tự chạy lúc khởi động. `seed` là lệnh riêng, không tự thêm tài khoản demo mỗi lần chạy API. Seed không ghi đè tài khoản/khóa học đã tồn tại.

Tạo thêm bộ khóa học demo đầy đủ (4 khóa, mỗi khóa 12 bài + 6 câu hỏi) và hoạt động học thực tế:

```sh
# Từ thư mục gốc, khi API đang chạy
npm run seed:courses
npm run seed:course-activity
npm run seed:reviews
npm run seed:diverse   # 4 khóa mới, 30 bài, 25 video YouTube + tài khoản demo.learner không 2FA
make seed-realistic   # ảnh bìa, 4 giảng viên, chương học, đánh giá và Q&A
```

`make seed-realistic` đọc `be.env`/`BE/.env` để kết nối PostgreSQL; chạy lại nhiều lần vẫn idempotent.

Cấp chứng chỉ thật cho 4 khóa mới (tùy chọn, dùng ETH Sepolia):

```sh
RUN_SEPOLIA_TESTS=1 npm run mint:course-certificates
```

API: `http://127.0.0.1:8080/api/health`.

### 3. Frontend — terminal khác

```sh
cd FE
cp .env.example .env.local
npm ci
npm run dev
```

Mở **http://localhost:3000**. Dùng đúng origin này vì backend mặc định kiểm tra `FRONTEND_ORIGIN=http://localhost:3000`. Nếu đổi port/domain, cập nhật biến tương ứng và khởi động lại.

### 4. Tài khoản demo

Sau khi seed với `DEMO_PASSWORD=EduBchain@2026`:

| Vai trò | Email | Mật khẩu demo |
| --- | --- | --- |
| Quản trị viên | admin@edubchain.local | EduBchain@2026 |
| Giảng viên | teacher@edubchain.local | EduBchain@2026 |
| Người học (có 2FA) | student@edubchain.local | EduBchain@2026 |
| Học viên demo không 2FA | `demo.learner@edubchain.local` | `DemoLearner@2026` |
| Học viên NFT demo | `demo-nft-<timestamp>@edubchain.local` | `DemoNft@2026` |

`student@edubchain.local` đang bật 2FA; dùng `demo.learner@edubchain.local` cho demo live hoặc tắt 2FA trước khi bảo vệ. Tài khoản demo này được tạo bởi `npm run seed:diverse`.

Chỉ dùng các tài khoản này để chạy đồ án cục bộ. Tài khoản tự đăng ký luôn là người học. Quản trị viên có thể cấp quyền giảng viên. Học viên NFT demo được tạo bởi `npm run demo:certificate`; xem email chính xác trong `SC/deployments/demo-certificate.json`.

## Kết nối Sepolia

Xem đầy đủ tại [docs/SEPOLIA.md](docs/SEPOLIA.md). Các bước chính:

```sh
cd SC
npm ci
cp .env.example .env
# Tự cấu hình SEPOLIA_RPC_URL và DEPLOYER_PRIVATE_KEY trong SC/.env.
npm test
npm run deploy:sepolia
```

Sau khi triển khai, tự điền `CONTRACT_ADDRESS`, `SEPOLIA_RPC_URL`, `ISSUER_PRIVATE_KEY` trong `BE/.env`, rồi khởi động lại backend. Ví backend phải có quyền issuer trong hợp đồng và đủ ETH thử nghiệm. Không đưa khóa riêng vào frontend hay gửi khóa riêng cho người khác.

**Đã nâng cấp lên Soulbound NFT và kiểm thử Sepolia công khai.** Registry hiện tại: [`0xf5Be3bb63c113c0976d05A82CE4D6Fa46253B7bc`](https://sepolia.etherscan.io/address/0xf5Be3bb63c113c0976d05A82CE4D6Fa46253B7bc). `SC/.env` và `BE/.env` đã cập nhật. Test mint NFT → kiểm tra ví sở hữu/metadata/khóa chuyển nhượng → thu hồi đạt. [Bằng chứng NFT](docs/SEPOLIA_NFT_DEPLOYMENT.json). Registry v1 vẫn nằm trong danh sách tin cậy để xác minh chứng chỉ cũ; chứng chỉ cũ không tự chuyển thành NFT.

**Bằng chứng mới ngày 03/12/2026**

- Chứng chỉ kiểm thử Sepolia: `cd049d04-9c77-4f7e-9078-d3422f7cfc0c`.
- Mint: [`0xf4bae64e…b519a9e`](https://sepolia.etherscan.io/tx/0xf4bae64eedab07c2335ac9d8ac6106cb0f9a1e115de4cb89c993e9a91b519a9e).
- Revoke: [`0x15bfecc4…a7fb3ad`](https://sepolia.etherscan.io/tx/0x15bfecc4dbcd399c1693fc47e0fc23c9233c91c59168e8769ff0ce373a7fb3ad).
- Luồng đầy đủ: học → chấm điểm → yêu cầu → mint → xác minh → phát hiện sửa dữ liệu → restart → thu hồi.

**Bằng chứng mới ngày 23/11/2026**

- Chứng chỉ **valid** trong DB demo: `4ca9aace-7f1b-459e-948d-f5e200cadbd4`.
- Mint: [0xc0c3bd4c…3b648c](https://sepolia.etherscan.io/tx/0xc0c3bd4c9e890672109687a7a2770f75ed7722e6560d110ca108d862413b648c).
- Chứng chỉ **revoked** trong DB demo: `1a3448fe-0fbe-488f-bc26-93eab91494e3`.
- Revoke demo: [0xcdfd4929…781fbc](https://sepolia.etherscan.io/tx/0xcdfd49290e494245aa5701c24b92878d6c8bcee1691235e1d5dc96a89f781fbc).
- E2E trình duyệt đầy đủ (đăng ký → học → thi → ví → cấp → thu hồi): chứng chỉ `2fe74f40-afd9-409b-b969-3f8f905bad71`.
- Mint E2E: [0x2acc7e1e…02ec20](https://sepolia.etherscan.io/tx/0x2acc7e1edadb8cb11ff5f956cbfd26050ade36fc47b109c544429a5c3502ec20).
- Revoke E2E: [0x02554ed0…2c0e53](https://sepolia.etherscan.io/tx/0x02554ed0857b21d90f227eb2bf25bfe4be09e4f2baf5e3bb5b081d53b62c0e53).
- Batch 4 khóa mới: 4 mint + 1 revoke, 3 chứng chỉ valid và 1 revoked. Báo cáo: [COURSE_CERTIFICATES_2026-11-23.json](docs/COURSE_CERTIFICATES_2026-11-23.json).
- Token EDU: [`0xf2eCf86615F48799165282f94A919EC3c378e6Aa`](https://sepolia.etherscan.io/address/0xf2eCf86615F48799165282f94A919EC3c378e6Aa), deploy tx [0x3f33f9f5…5c2c84](https://sepolia.etherscan.io/tx/0x3f33f9f58b5b790c4f5661dab9fd336cf0888aa5b5346ba052558e9b995c2c84), bản ghi [COURSE_TOKEN_2026-11-23.json](docs/COURSE_TOKEN_2026-11-23.json).
- Paid course E2E: học viên trả **20 EDU** cho khóa DApp, backend xác minh giao dịch, ghi danh và cấp chứng chỉ. Thanh toán: [0xce059958…e21933](https://sepolia.etherscan.io/tx/0xce059958b38d3aecd648d1d14fe0cd45530bf16b57470cf62ce75205ebe21933). Mint: [0x44e67bb4…162a76](https://sepolia.etherscan.io/tx/0x44e67bb414d5717544917810f3978d5197946556fe62336c0174caf9fc162a76). Báo cáo: [PAID_COURSE_2026-11-23.json](docs/PAID_COURSE_2026-11-23.json).
- Smoke test mint + revoke: [SEPOLIA_NFT_SMOKE_2026-11-23.json](docs/SEPOLIA_NFT_SMOKE_2026-11-23.json), lần chạy lại: [SEPOLIA_NFT_SMOKE_2026-11-23_RERUN.json](docs/SEPOLIA_NFT_SMOKE_2026-11-23_RERUN.json).
- Mint test: [0x899e15f6…1dedec2](https://sepolia.etherscan.io/tx/0x899e15f6edb8c17f2a2f67717adee37a063fdcc35b0bc640cc51ef4fb1dedec2).
- Revoke test: [0x0f37007d…3e1d94](https://sepolia.etherscan.io/tx/0x0f37007ddc760c6b05374f816e727747a5d8d7b716b91f24559ca584913e1d94).

## Nhận chứng chỉ NFT

1. Đăng nhập người học, mở “Chứng chỉ của tôi” hoặc trang khóa học đã ghi danh.
2. Chọn “Kết nối & ký xác nhận ví”, chọn Sepolia trong MetaMask/ví Ethereum tương thích, đọc và ký thông điệp liên kết. Website không yêu cầu private key của học viên.
3. Học xong và thi đạt, bấm yêu cầu cấp chứng chỉ. Ví issuer của backend trả gas mint.
4. Trang xác minh hiển thị `tokenId`, ví sở hữu, trạng thái khóa và ảnh NFT lấy từ metadata on-chain. Có thể nhập contract/token ID thủ công vào ví nếu ví chưa tự nhận NFT testnet.
5. Thu hồi làm chứng chỉ mất hiệu lực, giữ NFT trong ví và cập nhật metadata sang REVOKED.

Ví nhận được cố định khi đã có yêu cầu NFT. Chỉ hỗ trợ ví EOA ký EIP-191; ví hợp đồng EIP-1271 và khôi phục ví bị mất chưa nằm trong phạm vi.

## Kiểm thử và build

```sh
# Kiểm tra env/chain an toàn, không in private key
cd SC && npm run check:env

# Từ SC/
npm test
npm run compile

# Từ BE/ — tài khoản DB cần quyền CREATEDB cho sqlx::test
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/edubchain_test cargo test --locked
cargo fmt --check

# Từ FE/
npm run typecheck
npm run build
npm start

# Từ thư mục gốc, sau khi cài SC dependencies và tạo database test riêng
TEST_DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/edubchain_flow_test npm run test:chain-flow

# Bổ sung dữ liệu khóa học đa dạng (idempotent)
npm run seed:diverse

# E2E đến giao dịch Sepolia thật; chỉ chạy khi có API + issuer được cấu hình
SEED_API_URL=https://your-demo SEED_ORIGIN=https://your-demo DEMO_PASSWORD=... npm run test:role-tx

# Hoặc dùng Makefile
make test
make check

# Paid course E2E trên Sepolia (faucet ETH + EDU, thanh toán token, cấp chứng chỉ)
cd SC && RUN_SEPOLIA_TESTS=1 npm run paid-course-demo
```

`test:chain-flow` cần Cargo trong PATH, tự khởi động/dừng EVM và API test, dùng ví ngẫu nhiên chỉ tồn tại trong bộ test. Tên database bắt buộc chứa `_test`. Bộ test thêm dữ liệu và seed tài khoản demo vào database test, không xóa dữ liệu. Không trỏ đến database đang sử dụng để trình diễn. Nếu `cargo` không trong PATH, đặt `CARGO=/đường/dẫn/tới/cargo`.

CI tại `.github/workflows/ci.yml` chạy build, unit/integration tests và luồng Blockchain cục bộ. Kết quả kiểm tra trong phiên làm việc được ghi tại [docs/KIEM_THU.md](docs/KIEM_THU.md).

## Tài liệu source

- [Chứng chỉ NFT, giao dịch Sepolia và kết quả kiểm thử hiện hành](docs/NFT.md)
- [Kịch bản demo và câu hỏi phản biện](docs/DEMO.md)
- [Vận hành, kiểm tra sức khỏe và xử lý sự cố](docs/VAN_HANH.md)
- [Threat model và giới hạn bảo mật](docs/THREAT_MODEL.md)
- [OpenAPI 3.1](docs/openapi.yaml)
- [E2E giao diện tới Smart Contract, transaction và ảnh](docs/E2E_SEPOLIA.md)
- [Thiết kế và ERD](docs/KIEN_TRUC.md)
- [Danh sách API và quy tắc dữ liệu](docs/API.md)
- [Triển khai Sepolia, cấp quyền issuer, xác minh độc lập](docs/SEPOLIA.md)
- [Phạm vi theo yêu cầu giảng viên](docs/PHAM_VI_DO_AN.md)
- [Chức năng mở rộng v2](docs/V2_FEATURES.md)
- [Nhóm API v2](docs/API_V2.md)
- [Realtime WSS và chain scanner](docs/REALTIME_SCANNER.md)
- [Đối chiếu báo cáo, kịch bản demo và env trước bảo vệ](docs/BAO_CAO_BO_SUNG.md)

Đây là source phục vụ đồ án, chưa phải hệ thống vận hành thương mại. Các giới hạn cụ thể như ví cấp tập trung, giao dịch kẹt gas, nội dung video qua liên kết và cách ghi nhận tiến độ được trình bày trong tài liệu kiến trúc.
