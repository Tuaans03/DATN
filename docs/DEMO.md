# Kịch bản demo Edu-Bchain

Tài liệu này dùng cho buổi bảo vệ hoặc kiểm tra sản phẩm tại máy local. Mọi giao dịch blockchain trong kịch bản dùng **Ethereum Sepolia** và ETH thử nghiệm.

## 1. Chuẩn bị

```sh
# Từ thư mục dự án
docker compose up -d db
cd BE && cargo run -- seed && cargo run
# Terminal khác, từ thư mục gốc
npm run seed:courses
npm run seed:course-activity
npm run seed:reviews
cd FE && npm run dev
```

Mở **http://localhost:3000** (dùng `localhost`, không dùng `127.0.0.1`, để khớp `FRONTEND_ORIGIN`).

Kiểm tra nhanh môi trường và chain:

```sh
cd SC
npm run check:env
```

Lệnh này chỉ in địa chỉ ví, chain ID, block, số dư, quyền issuer và trạng thái hợp đồng; không in private key.

Tài khoản demo:

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị viên | admin@edubchain.local | `EduBchain@2026` |
| Giảng viên | teacher@edubchain.local | `EduBchain@2026` |
| Người học (có 2FA) | student@edubchain.local | `EduBchain@2026` |
| Học viên demo không 2FA | `demo.learner@edubchain.local` | `DemoLearner@2026` |
| Học viên NFT demo (valid) | `demo-nft-1795417017436@edubchain.local` | `DemoNft@2026` |
| Học viên NFT demo (revoked) | `demo-nft-1795417482224@edubchain.local` | `DemoNft@2026` |

> `student@edubchain.local` đang bật 2FA nên khi đăng nhập sẽ hỏi mã TOTP. Dùng tài khoản `demo.learner@edubchain.local` cho demo live, hoặc tắt 2FA trước khi bảo vệ. Tài khoản demo đã xác minh email, không 2FA; có thể ghi danh khóa học để minh họa pathway.
>
> Demo VPS hiện chưa cấu hình S3: upload ảnh bìa/avatar sẽ trả 503. Các phần S3/MinIO trong báo cáo là kiểm thử local; khi demo upload, chạy API với MinIO local hoặc cấu hình S3 trên VPS.

Hai tài khoản demo NFT được tạo bởi `npm run demo:certificate`; email thay đổi nếu chạy lại script. Xem mã chính xác trong `SC/deployments/demo-certificate.json` và `SC/deployments/demo-certificate-revoked.json`.

> Các mã chứng chỉ và email demo bên dưới thuộc database local `edubchain_datn` của lượt kiểm chứng 23/11/2026. Nếu dùng database mới, hãy chạy `RUN_SEPOLIA_TESTS=1 npm run demo:certificate` (và thêm `-- --revoke`) để tạo cặp chứng chỉ mới; mã sẽ khác nhưng luồng demo giữ nguyên.

## 1.1. Bộ khóa học demo đầy đủ

`npm run seed:courses` tạo 4 khóa đã xuất bản, mỗi khóa 12 bài và 6 câu hỏi:

| Khóa học | Danh mục | Cấp độ | Điểm đạt |
| --- | --- | --- | --- |
| Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh | Blockchain | Cơ bản | 70 |
| Solidity thực chiến: Viết Smart Contract an toàn | Lập trình | Trung cấp | 75 |
| Xây dựng DApp với Next.js và Ethereum | Web3 | Trung cấp | 75 |
| Bảo mật Web3 và quản lý tài sản số | Bảo mật | Nâng cao | 80 |

`npm run seed:course-activity` thêm hoạt động học thực tế: ghi danh, hoàn thành một phần/toàn bộ bài, một lượt đạt 100/100 và một lượt 50/100 để dashboard có dữ liệu đa dạng. Tài khoản `student@edubchain.local` đã hoàn thành 12/12 khóa Blockchain căn bản và đạt 100/100. Nếu chưa chạy `demo:certificate`, script tự bỏ qua hai tài khoản demo NFT chưa tồn tại.

## 2. Kịch bản 10 phút

### Phần 1 — Tổng quan và phân quyền (1 phút)

1. Mở trang chủ, giới thiệu 3 vai trò.
2. Đăng nhập `student@edubchain.local`.
3. Mở “Khóa học của tôi”, chỉ hiển thị khóa đã ghi danh.
4. Đăng xuất, đăng nhập `admin@edubchain.local`.
5. Mở “Sức khỏe hệ thống”: chain ID, block, hợp đồng, số dư issuer, quyền issuer, worker heartbeat, hàng đợi.

### Phần 2 — Học và thi (2 phút)

1. Đăng nhập `student@edubchain.local`.
2. Mở khóa “Nhập môn Blockchain”.
3. Hoàn thành các bài học.
4. Làm bài kiểm tra cuối khóa, nhận điểm và số lượt còn lại.
5. Bấm “Xem lại đáp án” để đối chiếu đáp án đúng và lựa chọn của mình.
6. Quay lại khóa học, thấy tiến độ và điểm cao nhất.

### Phần 3 — Ví và chứng chỉ NFT (3 phút)

1. Mở “Chứng chỉ của tôi”.
2. Bấm “Kết nối & ký xác nhận ví”. Nếu dùng MetaMask:
   - Chọn mạng Sepolia.
   - Ký thông điệp liên kết, không cần ETH.
3. Hoàn thành bài và thi đạt.
4. Bấm “Yêu cầu cấp chứng chỉ”.
5. Chờ worker ghi giao dịch; bấm “Cập nhật trạng thái”.
6. Trạng thái chuyển `queued → submitted → confirmed`.
7. Mở trang xác minh: trạng thái “Xác minh hợp lệ”, transaction hash, owner NFT, token ID, khóa chuyển nhượng, ảnh NFT từ metadata on-chain.

### Phần 4 — Xác minh công khai (2 phút)

1. Mở `/verify` khi chưa đăng nhập.
2. Nhập mã chứng chỉ hợp lệ:
   `4ca9aace-7f1b-459e-948d-f5e200cadbd4`
3. Chỉ ra:
   - Hash Keccak-256 trùng khớp.
   - Regisry tin cậy.
   - NFT thuộc đúng ví, `locked=true`.
   - Link Etherscan của giao dịch mint.
4. Tải bằng chứng JSON, mở nội dung payload.
5. Bấm in/lưu PDF.
6. Chia sẻ QR.

### Phần 5 — Chống sửa dữ liệu và thu hồi (2 phút)

1. Giảng viên đăng nhập, mở “Quản lý đào tạo”.
2. Chỉ ra chứng chỉ đã xác nhận, bấm “Gửi thu hồi” và nhập lý do.
3. Đăng nhập admin, mở “Thu hồi chứng chỉ”, chỉ ra đề nghị đang chờ và bấm “Duyệt”.
4. Mở sẵn chứng chỉ đã thu hồi để đối chiếu:
   - Certificate: `1a3448fe-0fbe-488f-bc26-93eab91494e3`
   - Mint: [0x50c6a889…fc2edb](https://sepolia.etherscan.io/tx/0x50c6a889b4cbf13dcea58143c794c09ea068acb405d382734459b62e86fc2edb)
   - Revoke: [0xcdfd4929…781fbc](https://sepolia.etherscan.io/tx/0xcdfd49290e494245aa5701c24b92878d6c8bcee1691235e1d5dc96a89f781fbc)
5. Trang verify hiển thị “Đã thu hồi”, NFT vẫn thuộc ví và vẫn locked; metadata chuyển REVOKED.
6. Giải thích: dữ liệu DB bị sửa sẽ bị phát hiện vì hash payload không khớp; registry ngoài danh sách tin cậy bị từ chối.

### Phần 6 — Vận hành (1 phút)

1. Mở “Sức khỏe hệ thống”.
2. Chỉ ra worker heartbeat, số dư issuer, job pending/failed.
3. Giải thích outbox: raw transaction được lưu trước khi broadcast; restart không mất giao dịch.
4. Nếu có job failed, bấm “Thử lại” sau khi sửa nguyên nhân.

### Phần 7 — Thông báo và phân tích (1 phút)

1. Bấm chuông thông báo trên thanh trên cùng; chỉ ra thông báo chưa đọc và liên kết đến chứng chỉ.
2. Mở “Thông báo” để xem toàn bộ, đánh dấu đã đọc.
3. Mở “Phân tích đào tạo”: tổng khóa, học viên, chứng chỉ, tỷ lệ đạt, biểu đồ theo khóa/tháng.
4. Quay lại trang chủ, chỉ ra dải thống kê công khai (khóa, bài, học viên, chứng chỉ).
5. Đăng nhập admin, mở khóa nháp “Bản nháp minh họa xuất bản” → bài “Video minh họa nhúng” để thấy iframe YouTube/Vimeo và liên kết mở tab mới.
6. Trong “Người dùng & nhật ký”, bấm “Xuất CSV” để tải nhật ký audit.

### Phần 8 — Đánh giá và yêu thích (1 phút)

1. Mở khóa “Blockchain căn bản”, chỉ ra rating 4.5/5, 2 đánh giá, phân bố điểm và nhận xét.
2. Bấm trái tim **Lưu khóa học**, mở “Khóa học đã lưu” để thấy khóa vừa lưu.
3. Gửi một đánh giá 5 sao kèm nhận xét; average và danh sách cập nhật ngay.
4. Bấm **Bỏ lưu** trong trang yêu thích để kiểm tra trạng thái rỗng.

### Phần 9 — Khóa học trả phí bằng token EDU (2 phút)

1. Mở khóa “Xây dựng DApp với Next.js và Ethereum” (20 EDU) hoặc “Bảo mật Web3” (30 EDU).
2. Chỉ ra giá token, địa chỉ token và treasury.
3. Kết nối ví Sepolia đã liên kết; ví cần có EDU và một ít ETH Sepolia để trả gas.
4. Bấm **Mua khóa học · 20 EDU**; ký giao dịch `transfer` trong ví; chờ 2 xác nhận.
5. Backend đọc receipt, xác minh event `Transfer` từ ví học viên tới treasury với số lượng đủ; sau đó ghi danh.
6. Nếu ví thiếu EDU hoặc ETH, giao diện báo lỗi rõ ràng và không ghi danh.

Thông tin token hiện tại:

- Token EDU: `0xf2eCf86615F48799165282f94A919EC3c378e6Aa`
- Treasury: `0x7F27BDe4B3C9A322fC2FC8626B7c6341576603c2`
- Chain ID: 11155111

Có thể chạy toàn bộ luồng thanh toán + cấp chứng chỉ bằng script:

```sh
cd SC
RUN_SEPOLIA_TESTS=1 npm run paid-course-demo
# Hoặc từ thư mục gốc: make paid-course-demo
```

Script faucet 0.002 ETH và 100 EDU cho ví test, học viên chuyển 20 EDU, backend xác minh, ghi danh và cấp chứng chỉ. Báo cáo: `SC/deployments/paid-course-demo.json`, bản công khai: [PAID_COURSE_2026-11-23.json](PAID_COURSE_2026-11-23.json).

## 3. Tạo chứng chỉ demo mới

Chỉ chạy khi ví issuer còn ETH Sepolia:

```sh
cd SC
RUN_SEPOLIA_TESTS=1 npm run demo:certificate
# Hoặc từ thư mục gốc: make demo-cert / make demo-cert-revoked
```

Script sẽ:

- Đăng ký học viên demo mới.
- Liên kết ví testnet ngẫu nhiên.
- Ghi danh khóa “Nhập môn Blockchain”.
- Hoàn thành bài, thi đạt.
- Yêu cầu cấp NFT và chờ xác nhận.
- In mã chứng chỉ, ví nhận, token ID, transaction hash.

Script không thu hồi chứng chỉ vừa tạo. Kết quả được lưu trong `SC/deployments/demo-certificate.json`.

Để cấp chứng chỉ cho cả 4 khóa mới (4 mint + 1 revoke, dùng nhiều ETH testnet hơn):

```sh
cd SC
RUN_SEPOLIA_TESTS=1 npm run mint:course-certificates
# Hoặc từ thư mục gốc: make mint-course-certificates
```

Báo cáo nằm ở `SC/deployments/course-certificates.json`; bản lưu công khai trong `docs/COURSE_CERTIFICATES_2026-11-23.json`. Sau batch, DB demo có 7 chứng chỉ trên 5 khóa: 4 confirmed, 3 revoked.

## 4. Kiểm thử Sepolia đầy đủ

Lệnh này mint **và thu hồi** một chứng chỉ mới, dùng database test riêng:

```sh
cd SC
RUN_SEPOLIA_TESTS=1 npm run test:sepolia
```

Bằng chứng lần chạy gần nhất:

- Certificate: `cc1923da-96ec-4f88-92a3-3ae86c669a8a`
- Mint: [0x899e15f6…1dedec2](https://sepolia.etherscan.io/tx/0x899e15f6edb8c17f2a2f67717adee37a063fdcc35b0bc640cc51ef4fb1dedec2)
- Revoke: [0x0f37007d…3e1d94](https://sepolia.etherscan.io/tx/0x0f37007ddc760c6b05374f816e727747a5d8d7b716b91f24559ca584913e1d94)
- Báo cáo: [SEPOLIA_NFT_SMOKE_2026-11-23.json](SEPOLIA_NFT_SMOKE_2026-11-23.json)

## 5. Câu hỏi phản biện thường gặp

**Vì sao không lưu toàn bộ chứng chỉ on-chain?**
Dữ liệu cá nhân, điểm và nội dung học không nên công khai vĩnh viễn. Chain giữ hash và trạng thái; DB giữ dữ liệu nghiệp vụ.

**Vì sao dùng NFT soulbound?**
Chứng chỉ gắn với người học, không chuyển nhượng. ERC-5192 công bố rõ tính chất khóa.

**Nếu issuer bị lộ khóa?**
Đây là điểm tin cậy còn lại. Hướng nâng cấp: KMS/HSM, multisig, giới hạn quyền, theo dõi bất thường.

**Nếu RPC lỗi?**
Trang xác minh trả `unavailable`, không kết luận hợp lệ. Worker giữ job và raw transaction để retry.

**Nếu người học mất ví?**
Phiên bản hiện tại chưa có quy trình khôi phục. Không bán hoặc chuyển chứng chỉ; cần thiết kế lại định danh ví.

**Vì sao không dùng IPFS?**
Metadata và SVG được sinh trực tiếp trong `tokenURI`, giảm phụ thuộc dịch vụ ngoài và phù hợp phạm vi đồ án.

## 6. Dọn dẹp

```sh
# Dừng server đang chạy bằng Ctrl+C
# Dừng database nếu không dùng nữa
docker compose stop db
```

Không xóa database demo nếu còn cần bằng chứng. Database test có thể giữ lại để tra cứu.

## Dữ liệu khóa học mở rộng (08/12/2026)

Chạy `npm run seed:diverse` để bổ sung 4 khóa học: UI/UX thực chiến, Phân tích dữ liệu học tập, AI ứng dụng trong giáo dục và Thuyết trình bảo vệ đồ án. Bộ dữ liệu có 30 bài, 20 câu hỏi và 25 video YouTube; tổng catalogue demo là 9 khóa/81 bài.

## Kiểm thử giao dịch theo vai trò

Chạy `npm run test:role-tx` với API đang hoạt động và cấu hình Sepolia. Script tạo học viên mới, xác minh email qua admin, liên kết ví bằng chữ ký EIP-191, học/quiz, yêu cầu chứng chỉ; sau đó admin thu hồi trực tiếp và giảng viên đề nghị thu hồi để admin duyệt. Kết quả mong đợi: 2 mint tx + 2 revoke tx, `/verify` chuyển từ `valid` sang `revoked`.

## Checklist trước bảo vệ (08/12/2026)

- Đăng nhập thử `demo.learner@edubchain.local` / `DemoLearner@2026` (không 2FA); không dùng `student@edubchain.local` nếu chưa có mã TOTP.
- Kiểm tra `/manage/system`: chain ID 11155111, issuer authorized, worker heartbeat, queue trống.
- Chạy `cd SC && npm run check:env` để kiểm tra contract/issuer mà không in private key.
- Không demo upload ảnh bìa/avatar trên VPS nếu S3 chưa cấu hình; dùng local MinIO hoặc bỏ qua bước này.
- Mở sẵn `/verify` với một chứng chỉ valid/revoked; chuẩn bị tx hash trong `docs/ROLE_TX_2026-12-08.json`.
- Nếu demo `test:role-tx`, nhớ đây là giao dịch thật trên Sepolia và sẽ tạo thêm user/chứng chỉ; chỉ chạy khi có ETH testnet.
