# API Edu-Bchain

Base URL trực tiếp: `http://127.0.0.1:8080/api`. Frontend gọi `/api` cùng origin; Route Handler Next.js chuyển tiếp sang Rust bằng biến server-only `API_URL`.

Dữ liệu request/response dùng JSON, ID dạng UUID. Phiên đăng nhập bằng cookie `edu_session` HttpOnly, SameSite=Lax, hạn 12 giờ. Database chỉ lưu SHA-256 của token phiên, mật khẩu băm Argon2id. Không dùng localStorage để giữ token.

## Quy ước

- Thành công: HTTP 200, JSON object hoặc array theo endpoint. Các mutation đơn giản trả `{"ok":true}`; tạo tài nguyên trả `{"id":"UUID"}`.
- Lỗi nghiệp vụ: `{"error":"Thông báo tiếng Việt"}` với 400/401/403/404/409/429/503. Lỗi dữ liệu đầu vào ở tầng extractor Axum (JSON/UUID sai kiểu) có thể trả text với 400/422; frontend xử lý cả hai dạng.
- 401: chưa đăng nhập/phiên hết hạn/tài khoản bị khóa; 403: không có quyền hoặc origin không phù hợp.
- 409: trùng email, thứ tự bài hoặc ràng buộc duy nhất khác.
- 503: thiếu cấu hình hoặc dịch vụ tạm thời không sẵn sàng.
- Các danh sách quản trị hỗ trợ `page` (mặc định 1) và `limit` (1–100, mặc định 20), trả `{items,total,page,limit}`.
- Request body giới hạn 256 KiB. Không nhận upload file; video là liên kết HTTPS, bài học là văn bản thuần.
- Với request thay đổi dữ liệu, header `Origin` nếu có phải trùng `FRONTEND_ORIGIN`. Công cụ dòng lệnh không có Origin vẫn dùng được; cookie SameSite và CORS bảo vệ luồng trình duyệt.

## Tài khoản

| Method | Path | Quyền | Body / kết quả |
| --- | --- | --- | --- |
| GET | `/health` | Công khai | status, chain_id |
| POST | `/auth/register` | Công khai | `{email,name,password}` → User + Set-Cookie; role luôn student |
| POST | `/auth/login` | Công khai | `{email,password}` → User + Set-Cookie |
| POST | `/auth/logout` | Mọi người | Hủy phiên hiện tại, hết hạn cookie |
| GET | `/auth/me` | Đăng nhập | `{id,email,name,role,active}` |
| PUT | `/my/profile` | Đăng nhập | `{name}` → User; ghi audit `user.profile_updated` |
| PUT | `/my/password` | Đăng nhập | `{current_password,new_password}` → User + cookie mới; hủy các phiên khác |
| GET | `/admin/users?page&limit` | Admin | `{items,total,page,limit}`; không có password_hash |
| PUT | `/admin/users/{id}` | Admin | `{role,active}`; hủy mọi phiên của tài khoản được sửa |
| GET | `/admin/audit?page&limit&action` | Admin | `{items,total,page,limit}`; lọc gần đúng theo tên thao tác |
| GET | `/admin/audit/export?action` | Admin | Tải CSV tối đa 5000 sự kiện, có escape trường và `Content-Disposition` |

Đăng ký yêu cầu tên 2–100 ký tự, mật khẩu 10–128 byte, email tối đa 254 byte. Email được trim và chuyển chữ thường. Login/register giới hạn 10 lần/phút trên mỗi email và loại thao tác trong bộ nhớ từng instance; chưa phải giải pháp chống bot/phân tán cho vận hành công khai.

Không cho sửa chính tài khoản admin đang đăng nhập hoặc sửa một admin khác qua endpoint quản trị. Việc tạo thêm admin là thao tác đặc quyền của admin hiện có.

## Thông báo

| Method | Path | Quyền | Body / kết quả |
| --- | --- | --- | --- |
| GET | `/my/notifications?page&limit` | Đăng nhập | `{items,total,unread,page,limit}` của tài khoản hiện tại |
| GET | `/my/notifications/unread-count` | Đăng nhập | `{unread}` |
| POST | `/my/notifications/{id}/read` | Chủ sở hữu | Đánh dấu một thông báo đã đọc; thông báo người khác trả 404 |
| POST | `/my/notifications/read-all` | Đăng nhập | Đánh dấu tất cả đã đọc |

Thông báo được tạo khi liên kết ví, yêu cầu cấp chứng chỉ, giao dịch đủ xác nhận, thu hồi hoặc giao dịch thất bại. Nội dung chỉ chứa thông tin của chính tài khoản và liên kết nội bộ; không chứa private key.

## Khóa học và soạn nội dung

Giảng viên chỉ quản lý khóa học của mình; admin quản lý mọi khóa học. Tất cả kiểm tra quyền thực hiện ở Rust.

| Method | Path | Quyền | Body / kết quả |
| --- | --- | --- | --- |
| GET | `/courses?q=...` | Công khai | Khóa học đã xuất bản, thông tin giảng viên và số bài/học viên; tối đa 200 |
| GET | `/courses?manage=true` | Instructor/Admin | Các khóa học được quản lý, gồm bản nháp |
| POST | `/courses` | Instructor/Admin | CourseInput → id |
| GET | `/courses/{id}` | Công khai có điều kiện | `{course,lessons,enrolled,can_manage,attempts,certificate}`; bản nháp chỉ chủ quản/admin hoặc người đã ghi danh |
| PUT | `/courses/{id}` | Chủ quản/Admin | CourseInput; chỉ nháp chưa có học viên |
| PUT | `/courses/{id}/price` | Chủ quản/Admin | `{price_tokens:0..1000000}`; được đổi cả khóa đã xuất bản, không ảnh hưởng người đã ghi danh |
| POST | `/courses/{id}/publish` | Chủ quản/Admin | `{published:boolean}`; xuất bản cần ≥1 bài học và ≥1 câu hỏi |
| POST | `/courses/{id}/lessons` | Chủ quản/Admin | LessonInput → id |
| GET | `/lessons/{id}` | Người đã ghi danh hoặc chủ quản/Admin | Nội dung bài học, không có dữ liệu đề thi |
| PUT | `/lessons/{id}` | Chủ quản/Admin | LessonInput |
| DELETE | `/lessons/{id}` | Chủ quản/Admin | Xóa bài khỏi bản nháp chưa có học viên |
| GET | `/courses/{id}/questions` | Chủ quản/Admin | Đề đầy đủ, có correct_index, chỉ cho soạn nội dung |
| POST | `/courses/{id}/questions` | Chủ quản/Admin | QuestionInput → id |
| PUT | `/questions/{id}` | Chủ quản/Admin | QuestionInput |
| DELETE | `/questions/{id}` | Chủ quản/Admin | Xóa câu hỏi khỏi bản nháp chưa có học viên |
| GET | `/courses/{id}/students` | Chủ quản/Admin | Tiến độ, điểm cao nhất, trạng thái chứng chỉ; tối đa 500 |
| GET | `/manage/overview` | Instructor/Admin | courses, students (số người khác nhau), certificates, pending |

```json
{"title":"Nhập môn Blockchain","description":"Nội dung giới thiệu khóa học.","category":"Blockchain","level":"Cơ bản","pass_score":70,"price_tokens":0}
```

CourseInput: title 4–160 ký tự, description 10–10000, category 2–60, level 2–50, pass_score 1–100, price_tokens 0–1.000.000 (0 = miễn phí). Trường `price_tokens` bỏ trống được hiểu là 0.

```json
{"title":"Bài học đầu tiên","content":"Nội dung bài học dạng văn bản.","video_url":null,"position":1}
```

LessonInput: title 2–160 ký tự, content 10–50000, position 1–10000 và duy nhất trong khóa học; video_url có thể null/rỗng hoặc HTTPS tối đa 2000 byte.

```json
{"prompt":"Chain ID của Sepolia là gì?","options":["1","11155111"],"correct_index":1}
```

QuestionInput: prompt 4–2000 ký tự, 2–6 đáp án mỗi đáp án 1–1000 ký tự, correct_index bắt đầu từ 0. Tối đa 100 câu/khóa. Soạn sửa/xóa bài học hoặc câu hỏi chỉ được phép khi bản nháp chưa từng có người ghi danh. Ẩn khóa học không mở lại quyền sửa nội dung cho khóa đã có học viên.

## Học tập và bài thi

| Method | Path | Quyền | Body / kết quả |
| --- | --- | --- | --- |
| POST | `/courses/{id}/enroll` | Student | Ghi danh khóa đã xuất bản; khóa trả phí cần body `{payment_tx_hash}` của giao dịch EDU tới treasury; gọi lặp không tạo thêm ghi danh |
| GET | `/my/learning` | Đăng nhập | Các khóa đã ghi danh, tổng bài, bài hoàn thành, điểm cao nhất, trạng thái chứng chỉ |
| POST | `/lessons/{id}/complete` | Student đã ghi danh | Đánh dấu hoàn thành, idempotent |
| GET | `/courses/{id}/quiz` | Student đã học xong | `{id,prompt,options}[]`, không có correct_index |
| POST | `/courses/{id}/quiz` | Student đã học xong | `{answers:{"QUESTION_UUID":0}}` → id, score, passed, attempts_remaining |
| GET | `/courses/{id}/quiz/review` | Student đã đạt hoặc hết 5 lượt | Snapshot câu hỏi kèm `correct_index` và `selected` của lượt gần nhất |

Điểm là phần nguyên của `số câu đúng × 100 / tổng số câu`. Tất cả câu phải có một đáp án hợp lệ. Tối đa 5 lượt thi, có khóa hàng ghi danh khi nộp để không vượt giới hạn do gửi đồng thời. Lưu snapshot đề, đáp án, lựa chọn và ngưỡng đạt phía database; không cung cấp API đọc snapshot cho người học. Không trả đáp án sau bài thi trong bản hiện tại.

Ghi nhận hoàn thành là xác nhận của người học, không phải bằng chứng đã xem video đủ thời lượng hoặc giải pháp chống gian lận.

## Phân tích và dữ liệu công khai

| Method | Path | Quyền | Body / kết quả |
| --- | --- | --- | --- |
| GET | `/manage/analytics` | Instructor/Admin | Tổng khóa học, học viên, lượt thi, tỷ lệ đạt, chứng chỉ; thống kê theo khóa và 6 tháng gần nhất |
| GET | `/public/stats` | Công khai | Khóa đã xuất bản, bài học, học viên ghi danh, chứng chỉ đã ghi nhận |

`/manage/analytics` chỉ tính trên khóa học thuộc quyền quản lý của instructor; admin thấy toàn bộ. Số liệu lấy từ PostgreSQL, không phải chỉ số thời gian thực từ chain.

## Đánh giá và khóa học yêu thích

| Method | Path | Quyền | Body / kết quả |
| --- | --- | --- | --- |
| GET | `/courses/{id}/reviews?page&limit` | Công khai | `{items,total,average,distribution,page,limit}` |
| POST | `/courses/{id}/reviews` | Student đã ghi danh | `{rating:1..5,comment}`; gọi lại sẽ cập nhật đánh giá của chính mình |
| DELETE | `/courses/{id}/reviews` | Student | Xóa đánh giá của mình; idempotent |
| GET | `/my/wishlist` | Student | Danh sách khóa đã lưu, kèm số bài/học viên/rating |
| POST | `/courses/{id}/wishlist` | Student | Lưu khóa đã xuất bản; idempotent |
| DELETE | `/courses/{id}/wishlist` | Student | Bỏ lưu khóa |

Mỗi học viên chỉ có một đánh giá cho mỗi khóa. `rating_average` và `rating_count` cũng xuất hiện trong danh sách/chi tiết khóa học; chi tiết trả thêm `wishlisted` cho tài khoản hiện tại.

## Token EDU và học phí

| Method | Path | Quyền | Body / kết quả |
| --- | --- | --- | --- |
| GET | `/token/info` | Công khai | `{configured,token_address,treasury,symbol,decimals,chain_id}` |

Khóa có `price_tokens > 0` là khóa trả phí. Học viên phải có ví đã liên kết và gửi giao dịch ERC-20 `transfer(treasury, price_tokens * 10^18)` trên Sepolia. Backend kiểm tra receipt thành công, block canonical, đủ số xác nhận, đúng token, đúng payer, đúng treasury và event `Transfer` có giá trị tối thiểu bằng học phí. Transaction hash được lưu duy nhất trong `course_payments`, không thể dùng lại. Ghi danh và bản ghi thanh toán được commit trong cùng transaction PostgreSQL.

Token EDU hiện tại là token testnet, không phải tài sản thật. Ví học viên cần một ít ETH Sepolia để trả gas cho giao dịch token.

## Chứng chỉ

| Method | Path | Quyền | Body / kết quả |
| --- | --- | --- | --- |
| POST | `/courses/{id}/certificate` | Student đủ điều kiện | Tạo chứng chỉ + outbox nguyên tử; trả id hiện có khi gọi lặp |
| GET | `/my/certificates` | Đăng nhập | Chứng chỉ của tài khoản hiện tại |
| GET | `/manage/certificates?page&limit` | Instructor/Admin | `{items,total,page,limit}`; kèm last_error, tên học viên và `pending_revocation` nếu có |
| POST | `/certificates/{id}/revocation-request` | Chủ quản/Admin | `{reason:"Lý do ít nhất 10 ký tự"}`; tạo đề nghị chờ admin duyệt |
| POST | `/admin/revocations/{id}` | Admin | `{approve:true,note?:string}`; duyệt mới đưa job revoke vào outbox |
| POST | `/certificates/{id}/revoke` | Admin | `{reason:"Lý do ít nhất 10 ký tự"}`; thu hồi trực tiếp, chỉ khi đã confirmed |
| POST | `/certificates/{id}/retry` | Chủ quản/Admin | Chỉ công việc failed vì giao dịch đã revert sau xác nhận |
| GET | `/verify/{id}` | Công khai | Đối chiếu bản ghi với registry Sepolia đáng tin, không trả tên/email người học |

## Vận hành

| Method | Path | Quyền | Body / kết quả |
| --- | --- | --- | --- |
| GET | `/manage/system` | Instructor/Admin | Chain ID, block, contract bytecode, owner, issuer balance/authorized/nonce, worker heartbeat, queue counters |
| GET | `/manage/jobs?state&page&limit` | Instructor/Admin | Job giao dịch: kind, state, attempts, last_error, tx_hash, học viên/khóa học |

`/manage/system` chỉ đọc chain và DB, không ký hoặc gửi giao dịch. Worker cập nhật `worker_status.last_seen` mỗi vòng; nếu heartbeat quá 60 giây, cần kiểm tra log backend trước khi yêu cầu cấp/thu hồi mới.

Điều kiện cấp: đã ghi danh, hoàn thành toàn bộ bài, có lượt thi đạt; đã cấu hình registry hợp lệ. Hàng đợi vẫn được lưu khi signer tạm chưa bật. Mỗi cặp người học/khóa chỉ có một chứng chỉ; sau thu hồi không cấp lại cùng cặp trong phạm vi hiện tại.

Trạng thái xử lý DB: `queued`, `submitted`, `confirmed`, `revocation_pending`, `revoked`, `failed`.

Kết quả `/verify/{id}` khác trạng thái xử lý DB: `valid`, `tampered`, `revoked`, `pending`, `not_on_chain`, `unavailable`, `untrusted_registry`. Chỉ `valid` mới là kết luận khớp hash, đủ xác nhận và chưa thu hồi trong registry được tin cậy. Kết quả phản ánh thời điểm đọc, không bảo đảm vĩnh viễn.

Response gồm id, course_title, issued_at, payload, digest, computed_digest, integrity, trusted_registry, chain_key, chain_id, contract_address, tx_hash, revoke_tx_hash, block_number, onchain và error. `onchain.confirmations` là mức xác nhận tối thiểu đã kiểm tra theo cấu hình, không phải bộ đếm chính xác mọi block từ lúc cấp. Payload không chứa tên/email, nhưng có điểm và learner_ref ngẫu nhiên theo từng chứng chỉ; ai có mã/QR có thể đọc các trường công khai đó.

## Bổ sung phiên bản NFT (hiện hành)

- Chứng chỉ cấp mới dùng ERC-721 / ERC-5192. Ngoài hoàn thành bài và thi đạt, người học phải có ví đã xác minh chữ ký.
- `GET /my/wallet`: ví đã liên kết của tài khoản hiện tại.
- `POST /my/wallet/challenge` body `{address}`: tạo thông điệp domain/URI, user ID, chain ID 11155111, nonce ngẫu nhiên và hạn 5 phút; thay challenge cũ của tài khoản.
- `POST /my/wallet/verify` body `{challenge_id,signature}`: xác minh EIP-191 recover đúng ví, đúng tài khoản, còn hạn và dùng một lần. Một ví chỉ gắn với một tài khoản. Không nhận private key.
- Khi đã yêu cầu NFT, không đổi ví nhận sang địa chỉ khác. API khóa cùng hàng user khi liên kết và yêu cầu cấp để tránh race.
- Payload version 2 giữ thứ tự các trường v1 và thêm `recipient_address` ở cuối; hash ràng buộc ví nhận. Certificate key được dùng làm `uint256 tokenId` (trả dạng chuỗi thập phân để không mất chính xác).
- `GET /verify/{id}` bổ sung `standard`, `recipient_address`, `token_id`, `nft:{owner,locked,token_uri}`. Ngoài hash, kiểm tra ERC-721/5192, owner đúng ví snapshot và `locked=true`; đọc NFT lỗi không được kết luận valid.
- Danh sách chứng chỉ có `recipient_address`, `token_id_hex`. Metadata ảnh SVG/JSON nằm on-chain, không chứa tên, email hoặc điểm cá nhân. Payload ngoài chuỗi vẫn công khai khi có mã chứng chỉ, bao gồm điểm và địa chỉ nhận.
- Chứng chỉ v1 có recipient null tiếp tục xác minh theo registry cũ. Không tự mint lại cho bản ghi v1 đã tồn tại; yêu cầu cấp lặp trả chứng chỉ hiện có.
