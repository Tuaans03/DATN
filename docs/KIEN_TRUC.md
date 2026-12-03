> Cập nhật NFT: thiết kế hiện hành được bổ sung ở mục cuối. Những mô tả không có NFT bên dưới chỉ áp dụng registry v1 trước nâng cấp.

# Kiến trúc source Edu-Bchain

## Thành phần

```mermaid
flowchart LR
    Browser[Next.js UI] -->|cookie cùng origin| Proxy[Next.js Route Handler]
    Proxy -->|REST| API[Rust Axum]
    API --> PG[(PostgreSQL)]
    Worker[Rust outbox worker] --> PG
    Worker -->|ký, gửi, tra receipt| RPC[Sepolia JSON-RPC]
    API -->|đọc chứng chỉ| RPC
    RPC --> Registry[Solidity CertificateRegistry]
```

Frontend không truy cập private key hoặc kết nối PostgreSQL. `FE/src/app/api/[...path]/route.ts` là proxy giới hạn đường dẫn; base URL chỉ lấy từ môi trường server, không từ người gọi.

Rust chia theo module auth, courses, learning, certificates, chain, seed và error. SQLx dùng query có bind parameter; migrations chạy khi API khởi động. Course row lock tuần tự hóa thao tác soạn/xuất bản/ghi danh. Enrollment row lock tuần tự hóa lượt thi và yêu cầu cấp theo người học/khóa học.

## ERD

```mermaid
erDiagram
    users ||--o{ sessions : authenticates
    users ||--o{ courses : teaches
    users ||--o{ enrollments : enrolls
    courses ||--o{ enrollments : accepts
    courses ||--o{ lessons : contains
    courses ||--o{ questions : examines
    users ||--o{ lesson_progress : completes
    lessons ||--o{ lesson_progress : tracks
    users ||--o{ quiz_attempts : submits
    courses ||--o{ quiz_attempts : assesses
    users ||--o{ certificates : earns
    courses ||--o{ certificates : certifies
    certificates ||--o{ blockchain_jobs : queues
    users ||--o{ audit_logs : acts
```

Trạng thái publish và số học viên được kiểm tra trong cùng khóa hàng khóa học khi thay đổi nội dung. Sau khi có enrollment, không thay đổi đề hoặc bài dù đã ẩn khóa. Điểm và ngưỡng đạt tại thời điểm thi nằm trong snapshot để phục vụ đối chiếu.

## Ranh giới Blockchain

PostgreSQL giữ tài khoản, khóa học, bài giảng, câu hỏi, kết quả và bản chụp chứng chỉ. Solidity giữ `bytes32 id`, `bytes32 digest`, `address issuer`, `uint64 issuedAt`, `bool revoked`.

Không lưu tên, email hoặc điểm trực tiếp on-chain. Tên khóa, điểm, thời gian cấp và mã tham chiếu người học nằm trong payload ngoài chuỗi; trang xác minh công khai payload khi có mã chứng chỉ. Đây không phải mô hình ẩn danh tuyệt đối. Learner_ref được SHA-256 từ certificate ID và user UUID, thay đổi giữa các chứng chỉ để tránh công khai một mã học viên ổn định.

Blockchain giúp đối chiếu tính toàn vẹn bằng chứng đã ghi nhận; không bảo đảm người học thực sự đọc bài hoặc chất lượng nội dung giảng dạy. Quyền của issuer và quy trình đánh giá đầu vào vẫn là các điểm tin cậy.

## Chuẩn hóa payload phiên bản 1

Chuỗi JSON UTF-8 không có khoảng trắng, thứ tự trường cố định:

1. version: số nguyên 1.
2. certificate_id: UUID chữ thường.
3. learner_ref: SHA-256 hex chữ thường của `certificate_id:user_id`.
4. course_id: UUID chữ thường.
5. course_title: tiêu đề chụp khi tạo chứng chỉ, giữ nguyên Unicode.
6. score: số nguyên.
7. issued_at: UTC chính xác giây, dạng `YYYY-MM-DDTHH:mm:ssZ`.
8. chain_id: 11155111.
9. contract_address: địa chỉ hex chữ thường.

Digest = Keccak-256 của đúng các byte UTF-8 trên. **Không thay bằng SHA3-256 NIST.** Chain key = Keccak-256 UTF-8 của `edu-bchain:certificate:UUID`. `SC/scripts/test-flow.mjs` kiểm tra độc lập bằng ethers.js để tránh chỉ kiểm thử hàm hash với chính nó.

Backend dựng lại payload từ các trường chụp, so với chuỗi đã lưu và digest; đồng thời yêu cầu registry nằm trong danh sách tin cậy từ môi trường. Nếu ai đó đổi dữ liệu và trỏ sang hợp đồng tự tạo, không được kết luận hợp lệ chỉ vì hợp đồng đó trả đúng hash.

## Outbox và vòng đời giao dịch

```mermaid
sequenceDiagram
    participant L as Người học
    participant A as Rust API
    participant D as PostgreSQL
    participant W as Worker
    participant E as Sepolia
    L->>A: Yêu cầu cấp chứng chỉ
    A->>D: Lock enrollment, kiểm tra điều kiện
    A->>D: Commit certificate + outbox
    W->>D: Lấy advisory lock cho signer worker
    W->>E: Kiểm tra chain, bytecode, nonce, gas
    W->>W: Ký giao dịch
    W->>D: Commit raw transaction + hash
    W->>E: Tra hash hoặc broadcast đúng raw transaction
    W->>E: Kiểm tra receipt, canonical block, số xác nhận
    W->>D: Commit confirmed + audit event
    L->>A: Mở trang xác minh
    A->>E: Đọc registry ở latest và block đủ xác nhận
    A-->>L: Kết luận đối chiếu
```

Worker giữ một PostgreSQL advisory lock trên connection riêng để các instance cùng database không ký song song. Job đầu chưa hoàn tất được xử lý trước; lỗi tạm thời giữ nguyên raw transaction và retry sau 20 giây. Việc có transaction hash chưa có nghĩa đã được đưa vào block.

Receipt chỉ được chấp nhận nếu block hash khớp block ở cùng height và đủ xác nhận. Transaction revert chuyển failed; lỗi RPC không bị xem là revert. Trang xác minh đọc chain lại mỗi lần, nên trạng thái DB confirmed không thay thế bằng chứng chain.

Trong bản hiện tại, worker mất connection/advisory lock thì dừng và log lỗi; cần khởi động lại API để tái tạo worker. Job trong DB vẫn còn. Không có tự nâng gas, thay nonce hoặc thay thế giao dịch kẹt. Một giao dịch kẹt có thể chặn hàng đợi; dùng ví signer riêng và theo dõi tiến trình là yêu cầu vận hành.

## Phân quyền

- Student không gọi được API quản lý; instructor chỉ quản lý khóa học mình; admin quản lý tổng thể.
- Tự đăng ký luôn là student, không nhận role từ request.
- Đáp án đúng chỉ xuất hiện ở API quản lý và snapshot backend. Bài thi người học không nhận correct_index.
- Thu hồi là một tác vụ có lý do và nhật ký; hiệu lực cuối cùng căn cứ hợp đồng.
- Solidity phân quyền theo địa chỉ ví, độc lập vai trò tài khoản web. Backend signer đại diện đơn vị cấp; không phải mỗi học viên sở hữu một NFT.
- Raw transaction đã ký không phải private key, nhưng vẫn là dữ liệu vận hành có thể được broadcast; không công khai bảng blockchain_jobs.

## Giới hạn phạm vi

- Khóa học miễn phí; không thanh toán, NFT, token, IPFS hoặc upload/tự lưu video.
- Không có email xác minh/khôi phục mật khẩu; không chống gian lận thi có giám sát.
- Nội dung bài là văn bản thuần; video mở qua liên kết HTTPS. Không có trình soạn thảo HTML rich text.
- Tiến độ là đánh dấu do người học chủ động; không đo thời gian học thật.
- Giới hạn 5 lượt thi và khóa nội dung sau ghi danh là quy tắc cố định của phiên bản này.
- Không tự cấp lại chứng chỉ đã thu hồi; tạo khóa học phiên bản mới nếu thay nội dung đánh giá.
- Danh sách quản lý có giới hạn số bản ghi, chưa có phân trang đầy đủ cho quy mô lớn.
- Ví ký nằm trong biến môi trường backend, chưa tích hợp KMS/HSM, multisig hay cơ chế phê duyệt nhiều bên.
- Chưa có theo dõi reorg nền sau khi đã confirmed; trang xác minh luôn đọc lại chain, DB có thể cần đối soát vận hành khi reorg sâu.
- HTTPS, backup, email thật, giám sát và hardening triển khai công khai cần bổ sung theo hạ tầng thực tế. Phạm vi hiện tại tập trung source phục vụ đồ án.

Tham khảo kỹ thuật: [Next.js App Router](https://nextjs.org/docs/app), [Axum](https://docs.rs/axum/latest/axum/), [SQLx](https://docs.rs/sqlx/latest/sqlx/), [Solidity](https://docs.soliditylang.org/en/latest/).

## Kiến trúc Soulbound NFT hiện hành

- `CertificateRegistry` kế thừa ERC721 và Ownable2Step của OpenZeppelin Contracts 5.0.2; compiler Solidity 0.8.38, target Shanghai. Phiên bản package được pin trong lockfile.
- `issue(bytes32 id,bytes32 digest,address recipient)` mint `tokenId=uint256(id)` vào ví đã chứng minh quyền sở hữu. Emit ERC-721 Transfer từ zero, ERC-5192 Locked và CertificateIssued trong cùng giao dịch.
- `_update` từ chối mọi thay đổi chủ sở hữu của token đã mint; approvals bị vô hiệu. Không có hàm mở khóa, chuyển ví hoặc burn công khai.
- `revoke` đánh dấu mất hiệu lực và phát MetadataUpdate; token vẫn thuộc người học, vẫn locked. tokenURI trả metadata JSON/Base64 kèm ảnh SVG/Base64 từ trạng thái hợp đồng, không phụ thuộc IPFS hoặc máy chủ ảnh.
- `user_wallets` lưu ví đã xác minh; `wallet_challenges` chứa nonce/thông điệp một lần có hạn. Thông điệp có cấu trúc domain/URI/account/chain/nonce/time như SIWE nhưng dùng cho liên kết tài khoản đã đăng nhập; hiện chỉ hỗ trợ EOA/EIP-191, không tuyên bố hỗ trợ EIP-1271.
- Migrations thêm `recipient_address` nullable vào certificates để giữ payload v1 bất biến. Payload v2 thêm ví nhận ở cuối; backend snapshot ví khi tạo outbox.
- Worker chọn calldata 3 tham số cho NFT; calldata v1 vẫn được giữ cho tác vụ cũ, nhưng worker chỉ xử lý registry trùng cấu hình hiện tại. Hoàn tất hàng đợi cũ trước đổi contract.
- Xác minh NFT đối chiếu hash + supportsInterface + ownerOf + locked; không dùng chỉ ảnh NFT hoặc quyền sở hữu để kết luận hiệu lực.
- Địa chỉ ví/chủ sở hữu NFT là thông tin công khai. Ví là danh tính tài khoản Blockchain, không tự chứng minh danh tính thực ngoài đời. Mất ví/chuyển tài khoản không được giải quyết bằng cách bán/chuyển chứng chỉ; phiên bản hiện tại chưa có quy trình phục hồi.

Chuẩn tham chiếu: [ERC-721](https://eips.ethereum.org/EIPS/eip-721), [ERC-5192](https://eips.ethereum.org/EIPS/eip-5192), [EIP-4361](https://eips.ethereum.org/EIPS/eip-4361), [OpenZeppelin ERC721](https://docs.openzeppelin.com/contracts/5.x/api/token/erc721).

## Vận hành và quan sát hiện hành

- `worker_status` là bản ghi một dòng, cập nhật `last_seen`, `issuer`, `last_processed_at`, `last_job_id`, `last_error` mỗi vòng worker. Heartbeat quá 60 giây được xem là bất thường.
- `GET /manage/system` tổng hợp chain ID, block, bytecode, owner, số dư/quyền issuer, nonce pending, worker heartbeat và bộ đếm hàng đợi. Endpoint chỉ đọc, không ký giao dịch.
- `GET /manage/jobs` trả job giao dịch kèm học viên/khóa học, trạng thái, số lần thử, lỗi gần nhất và transaction hash; instructor chỉ thấy job thuộc khóa mình quản lý.
- `GET /admin/users`, `/admin/audit`, `/manage/certificates` dùng `page`/`limit` và trả `{items,total,page,limit}`.
- Hồ sơ cá nhân và đổi mật khẩu nằm ở `/my/profile`, `/my/password`; đổi mật khẩu hủy các phiên khác và cấp phiên mới.
- Giao diện có toast, phân trang, bộ lọc khóa học, metadata OpenAPI/OG cho trang xác minh và trạng thái loading/empty rõ ràng.
- `npm run check:env` trong `SC/` kiểm tra cấu hình và chain mà không in private key; `npm run demo:certificate` tạo một chứng chỉ valid trên DB demo khi có opt-in testnet.

## Thông báo, xem lại đáp án và phân tích

- `notifications` lưu thông báo theo người dùng; mỗi bản ghi có `kind`, tiêu đề, nội dung, liên kết nội bộ và `read_at`. API chỉ trả thông báo của tài khoản hiện tại; đọc thông báo người khác trả 404.
- Thông báo được tạo trong cùng transaction với hành động: liên kết ví, yêu cầu cấp, worker xác nhận/thu hồi hoặc giao dịch revert.
- `GET /courses/{id}/quiz/review` trả snapshot của lượt thi gần nhất, gồm đáp án đúng và lựa chọn. Chỉ mở khi người học đã đạt hoặc đã dùng hết 5 lượt, tránh lộ đáp án khi còn có thể thi lại.
- `GET /manage/analytics` tổng hợp số khóa, học viên, lượt thi, tỷ lệ đạt, chứng chỉ, thống kê theo khóa và ghi danh theo tháng; instructor chỉ thấy khóa mình quản lý.
- `GET /public/stats` cung cấp số liệu công khai cho trang chủ, không cần đăng nhập.
- `GET /admin/audit/export` xuất CSV có escape trường, giới hạn 5000 dòng, yêu cầu admin.
- Bài học có thể nhúng video YouTube/Vimeo qua iframe chỉ khi URL HTTPS thuộc host được hỗ trợ; nếu không, giao diện hiển thị liên kết mở tab mới.

## Đánh giá khóa học và danh sách yêu thích

- `course_reviews` có khóa duy nhất `(course_id,user_id)`, rating 1–5 và nhận xét; POST của học viên đã ghi danh là upsert, nên mỗi người chỉ có một đánh giá cho mỗi khóa.
- API review công khai trả danh sách, average và phân bố 5→1 sao. Course list/detail bổ sung `rating_average` và `rating_count`; card khóa học hiển thị rating.
- `course_wishlist` lưu khóa yêu thích theo người dùng, chỉ cho khóa đã xuất bản; thao tác là idempotent. Chi tiết khóa học trả `wishlisted` cho tài khoản hiện tại.
- UI có form đánh giá sao, danh sách nhận xét, trang “Khóa học đã lưu” và nút lưu/bỏ lưu ở trang khóa học.

## Token EDU và khóa học trả phí

- `EduToken` là ERC-20 18 decimals trên Sepolia, symbol EDU; owner/deployer nhận 1.000.000 EDU ban đầu và có thể mint thêm cho demo.
- `courses.price_tokens` lưu học phí theo đơn vị EDU nguyên; 0 là miễn phí. Giảng viên có thể đổi giá cả khóa đã xuất bản qua `PUT /courses/{id}/price` mà không sửa nội dung.
- Học viên thanh toán bằng giao dịch ERC-20 `transfer(treasury, price)` từ ví đã liên kết. Frontend dùng MetaMask/ethers để ký; backend không giữ private key của học viên.
- `chain::verify_token_payment` kiểm tra receipt thành công, block canonical, đủ xác nhận, transaction gọi đúng token, `from` đúng ví, event `Transfer` tới treasury với giá trị tối thiểu. Hash giao dịch được lưu duy nhất trong `course_payments` và không thể replay.
- Ghi danh + thanh toán + audit được commit trong cùng transaction PostgreSQL. Nếu học viên đã ghi danh, gọi lại không yêu cầu thanh toán mới.
- UI hiển thị giá EDU trên card/chi tiết, nút mua khóa, kiểm tra số dư EDU, chuyển mạng Sepolia và báo lỗi khi thiếu token/gas.
