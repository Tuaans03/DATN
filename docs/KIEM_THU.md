> Cập nhật: kết quả nâng cấp NFT hiện hành xem [NFT.md](NFT.md); các giao dịch registry v1 bên dưới được giữ nguyên làm lịch sử kiểm thử.

# Kết quả kiểm chứng source

Ngày thực hiện: **30/10/2026**, môi trường macOS ARM64, Node.js v22.23.2, Rust 1.99.1, PostgreSQL 16.15.

> Tài liệu giữ các mốc lịch sử 30/10, 23/11 và 03/12/2026. Số liệu hiện hành của đợt 08/12/2026 nằm ở các mục **“Bổ sung dữ liệu khóa học”** và **“Kiểm thử luồng giao dịch theo vai trò”** cuối tài liệu; các số 4 khóa/10 bài/3 học viên ở mục lịch sử không phải số liệu hiện tại.

## Kiểm tra tự động đã chạy

| Lệnh | Kết quả thực tế |
| --- | --- |
| `cargo check` trong BE | Thành công |
| `cargo fmt --check` trong BE | Thành công sau khi định dạng source |
| `cargo test --locked` trong BE với PostgreSQL test riêng | 2 unit tests và 10 integration tests đạt; không có test bị bỏ qua |
| `npm test` trong SC | 3 tests EVM đạt |
| `npm run compile` trong SC | Solidity 0.8.38 biên dịch thành công |
| `npm run typecheck` trong FE | Thành công |
| `npm run build` trong FE | Build Next.js 16.4.6 thành công |
| `test:chain-flow` với PostgreSQL test và Ganache cục bộ | Luồng xuyên suốt đạt |
| `RUN_SEPOLIA_TESTS=1 npm run test:sepolia` trong SC | Luồng xuyên suốt trên Sepolia công khai đạt |

Các lệnh trên được chạy trong phiên làm việc, chưa phải kết quả chạy trên GitHub Actions. Workflow CI đã được thêm vào source nhưng chưa có repository remote hoặc lần chạy CI để xác nhận.

## Các trường hợp đã kiểm chứng

### Rust với PostgreSQL thật

- Đăng ký chỉ tạo student; response không lộ password_hash.
- Đăng nhập đúng/sai; đăng xuất hủy phiên, cookie cũ không truy cập được.
- Student bị chặn khi gọi API admin hoặc tạo khóa học.
- Request mutation từ origin khác bị từ chối.
- Giảng viên khác không sửa được khóa học không thuộc quyền.
- Không xuất bản khi thiếu bài học/câu hỏi.
- Không xem được nội dung bài trước ghi danh, không làm bài thi khi chưa học xong.
- API bài thi không trả correct_index; API soạn đề bị chặn với người học.
- Nộp bài chấm đúng, lượt thứ sáu bị từ chối.
- Khóa học đã có ghi danh không sửa nội dung dù đã ẩn khỏi danh mục.
- Thiếu hợp đồng thì yêu cầu cấp trả lỗi cấu hình, không tạo chứng chỉ giả.
- Sửa dữ liệu chứng chỉ bị nhận diện; đổi registry đồng thời dựng lại payload/hash cũng không vượt danh sách registry đáng tin.
- RPC không cấu hình không được xem là chứng chỉ hợp lệ; trang công khai không trả tên/email người học.

### Solidity trên EVM cục bộ

- Cấp đúng hash, mã chứng chỉ duy nhất và không thể cấp đè dữ liệu.
- Từ chối ví không có quyền, id/hash rỗng, issuer zero address.
- Bật/tắt quyền issuer, chặn cấp mới sau khi tắt.
- Thu hồi thành công, chặn thu hồi mã không có và thu hồi lặp.
- Chuyển ownership hai bước, kiểm tra quyền của owner cũ/mới.

### Luồng Rust → giao dịch EVM → xác minh

Bộ `SC/scripts/test-flow.mjs` tự mở EVM cục bộ với chain ID 11155111 và ví ngẫu nhiên trong bộ nhớ:

1. Seed database test; đăng nhập giảng viên và tạo người học mới.
2. Tạo khóa học, bài học, câu hỏi và xuất bản.
3. Ghi danh, hoàn thành bài, nộp bài đạt.
4. Yêu cầu cấp lặp trả cùng mã chứng chỉ.
5. Đợi trạng thái submitted đã lưu raw transaction, dừng API trước lần broadcast kế tiếp.
6. Khởi động lại API, xác nhận tái sử dụng đúng transaction hash đã lưu.
7. Đọc receipt thành công và so Keccak-256 payload giữa Rust với ethers.js.
8. Thay score trong bản ghi chứng chỉ test, xác minh trả tampered; khôi phục dữ liệu, xác minh hợp lệ trở lại.
9. Yêu cầu thu hồi và đợi bằng chứng revoked trên hợp đồng.

Ganache trên Node.js ARM64 báo thiếu native µWS binary rồi dùng JavaScript fallback. Đây là cảnh báo của môi trường test, không làm thất bại các kiểm thử đã chạy.

## Kiểm tra giao diện trên Chrome

Đã kiểm tra bằng thao tác trên ứng dụng chạy cục bộ, kết nối Rust và PostgreSQL:

- Trang tổng quan hiển thị khóa học từ DB; chỉ số thay đổi theo tài khoản.
- Đăng nhập demo student, ghi danh khóa Nhập môn Blockchain, hoàn thành đủ 3 bài.
- Chọn đáp án, nộp bài, thấy kết quả 100/100 và còn 4 lượt; kết quả lưu lại khi về khóa học.
- Yêu cầu chứng chỉ khi chưa có CONTRACT_ADDRESS hiển thị lỗi cấu hình đúng.
- Đăng nhập giảng viên, xem số học viên và danh sách khóa học.
- Trên production build, tạo khóa học Thiết kế chứng chỉ số, thêm bài, tạo câu hỏi, xuất bản và thấy trạng thái đã xuất bản.
- Chế độ development sau khi khởi động riêng mở được form quản lý. Không nên build đồng thời vào cùng checkout khi đang nghiệm thu dev; trong phiên đã gặp reload của dev khi thay đổi/build source và đã kiểm tra lại trên bản production.

Trình duyệt người dùng có extension chèn thuộc tính `bis_skin_checked` và các thuộc tính khác vào DOM, dẫn đến cảnh báo hydration trong development. Không sửa source để che cảnh báo do extension. Chưa kiểm thử trên profile trình duyệt sạch hoặc toàn bộ các thiết bị di động; CSS có breakpoint responsive nhưng không coi đó là bằng chứng đã nghiệm thu mọi kích thước.

## Chưa xác nhận

- Chưa chạy script set-issuer trên Sepolia vì ví deploy và ví backend là cùng địa chỉ, đã có quyền issuer từ constructor.
- Script verify độc lập đã kiểm tra đúng việc từ chối chứng chỉ Sepolia sau thu hồi; việc đối chiếu hash hợp lệ trước thu hồi đã được kiểm tra độc lập bằng ethers trong luồng tích hợp.
- Chưa kiểm thử tải, audit bảo mật bên ngoài, nhiều người dùng đồng thời ở quy mô lớn hoặc reorg sâu trên mạng công khai.
- Chưa kiểm tra Docker trên máy này vì Docker chưa được cài; kiểm thử DB dùng PostgreSQL cài sẵn.

Có bằng chứng giao dịch thật trên Sepolia ở mục dưới. Các kết quả này không phải chứng nhận audit hoặc số liệu hiệu năng sản xuất.

## Kết quả Sepolia công khai — 30/10/2026

- Registry: `0xc3c448F306E95133Eb9863627de55D3DE2Cbbe4E`. Compiler `0.8.38+commit.1835d247.Emscripten.clang`.
- Deploy hợp đồng: [giao dịch block 12024233](https://sepolia.etherscan.io/tx/0x04d0cc4ae59a0ce377b88c30cbca32aba728a9831370bb7d207d461f5cb2409f), receipt status 1, ít nhất hai xác nhận.
- Cấp chứng chỉ: [giao dịch block 12024241](https://sepolia.etherscan.io/tx/0x91275142bab4fe7dc33b0a9a90875ab9ffaf6a69e0d774460558db48b2dd5697), receipt status 1, ít nhất hai xác nhận.
- Thu hồi chứng chỉ: [giao dịch block 12024244](https://sepolia.etherscan.io/tx/0x72810df84ffc95a20e422722700b1e2c80fe39b977e3717c08abca4d5f54837b), receipt status 1, ít nhất hai xác nhận.
- Luồng qua API Rust: tạo khóa học → ghi danh → hoàn thành bài → thi 100/100 → yêu cầu cấp idempotent → khởi động lại worker → xác minh hợp lệ → phát hiện sửa điểm → khôi phục dữ liệu → thu hồi → xác minh đã thu hồi.
- Hash payload UTF-8 tính bởi Rust khớp ethers.js và digest trong hợp đồng.
- Ví backend được xác nhận có quyền issuer trong hợp đồng thật. Không cần thêm giao dịch set-issuer.
- Script xác minh độc lập từ chối đúng chứng chỉ đã thu hồi.
- Test dùng PostgreSQL riêng `edubchain_sepolia_test`, tài khoản giả lập, không sửa dữ liệu học tập chính. Database test được giữ để tra cứu.
- Bản ghi public, không chứa private key/RPC credentials: [SEPOLIA_DEPLOYMENT.json](SEPOLIA_DEPLOYMENT.json). Source hợp đồng chưa được xác minh trên dịch vụ explorer; kết quả ở đây là kiểm tra bytecode tồn tại, quyền issuer, receipt và hành vi hợp đồng.

## E2E giao diện và event Smart Contract

Đã kiểm tra thêm toàn bộ luồng trên Chrome: đăng ký → ghi danh → học → thi 100/100 → cấp chứng chỉ → xác minh hợp lệ → giảng viên thu hồi → xác minh đã thu hồi. Hai giao dịch thật được kiểm tra calldata, canonical receipt và event CertificateIssued/CertificateRevoked phát từ registry. Chi tiết và ảnh: [E2E_SEPOLIA.md](E2E_SEPOLIA.md).

## Cập nhật kiểm chứng ngày 23/11/2026

Môi trường: macOS ARM64, Node.js 22.23.2, Rust 1.99.1, PostgreSQL 16.15, Next.js 16.4.6.

| Hạng mục | Kết quả |
| --- | --- |
| `cargo fmt --check` | Đạt |
| `cargo test --locked` với database test | 2 unit + 8 integration tests đạt |
| `npm test` trong SC | 3 test EVM đạt |
| `npm run typecheck` trong FE | Đạt |
| `npm run build` trong FE | Đạt, Next.js 16.4.6, 0 lỗ hổng npm audit |
| `test:chain-flow` local | Đạt toàn bộ luồng, gồm restart, tamper, revoke |
| `RUN_SEPOLIA_TESTS=1 npm run test:sepolia` | Đạt, mint + revoke thật trên Sepolia |
| `npm run demo:certificate` | Đạt, tạo chứng chỉ valid trong DB demo |
| `docker compose config` | Cấu hình hợp lệ; chưa build image vì Docker daemon/Colima không chạy trong phiên này |
| UI Chrome | Trang Sức khỏe hệ thống và xác minh NFT hiển thị đúng |

### Bằng chứng Sepolia mới

- Chứng chỉ valid demo: `4ca9aace-7f1b-459e-948d-f5e200cadbd4`.
- Mint demo: `0xc0c3bd4c9e890672109687a7a2770f75ed7722e6560d110ca108d862413b648c`.
- Smoke test mint: `0x899e15f6edb8c17f2a2f67717adee37a063fdcc35b0bc640cc51ef4fb1dedec2`.
- Smoke test revoke: `0x0f37007ddc760c6b05374f816e727747a5d8d7b716b91f24559ca584913e1d94`.
- Báo cáo: `docs/SEPOLIA_NFT_SMOKE_2026-11-23.json`.

### Đã kiểm tra thêm

- `worker_status` ghi heartbeat mỗi vòng; `/manage/system` đọc đúng chain, owner, issuer, số dư, quyền issuer và nonce.
- Phân trang `admin/users`, `admin/audit`, `manage/certificates`, `manage/jobs` trả đúng `items/total/page/limit`.
- Đổi họ tên, đổi mật khẩu, hủy phiên cũ và đăng nhập bằng mật khẩu mới.
- Trang xác minh valid hiển thị owner NFT, token ID, locked, giao dịch mint, QR, JSON và ảnh metadata on-chain.
- Next.js đã nâng từ 16.4.3 lên 16.4.6 để xử lý cảnh báo bảo mật; build không còn cảnh báo.

Các kết quả trên là kiểm thử cục bộ và testnet, không phải audit bảo mật độc lập hoặc số liệu hiệu năng production.

- Chứng chỉ revoked demo: `1a3448fe-0fbe-488f-bc26-93eab91494e3`; mint `0x50c6a889b4cbf13dcea58143c794c09ea068acb405d382734459b62e86fc2edb`; revoke `0xcdfd49290e494245aa5701c24b92878d6c8bcee1691235e1d5dc96a89f781fbc`.

### Ảnh giao diện ngày 23/11/2026

![Sức khỏe hệ thống](evidence/system-health-2026-11-23.jpg)

![Xác minh chứng chỉ hợp lệ](evidence/verify-valid-2026-11-23.jpg)

![Xác minh chứng chỉ đã thu hồi](evidence/verify-revoked-2026-11-23.jpg)

![Quản lý đào tạo với chứng chỉ valid và revoked](evidence/manage-dashboard-2026-11-23.jpg)

![Checklist xuất bản khóa học nháp](evidence/draft-checklist-2026-11-23.jpg)

![Thông báo in-app và thống kê công khai trên trang chủ](evidence/notifications-2026-11-23.jpg)

![Phân tích đào tạo](evidence/analytics-2026-11-23.jpg)

![Xem lại đáp án sau khi đạt bài kiểm tra](evidence/quiz-review-2026-11-23.jpg)

### Bổ sung chức năng ngày 23/11/2026

- Thông báo in-app: tạo khi liên kết ví, yêu cầu cấp, xác nhận/thu hồi, giao dịch thất bại; API chỉ trả thông báo của chính tài khoản, đánh dấu đã đọc và đọc tất cả.
- Xem lại đáp án sau khi đạt hoặc hết lượt: snapshot gồm `correct_index` và `selected`, có test trong luồng học/thi.
- Dashboard phân tích: tổng khóa/học viên/chứng chỉ/tỷ lệ đạt, biểu đồ theo khóa và tháng; dữ liệu lấy từ DB hiện tại.
- Thống kê công khai trên trang chủ: 4 khóa, 10 bài, 3 học viên, 2 chứng chỉ tại thời điểm kiểm tra.
- Xuất CSV audit: kiểm tra header `text/csv`, escape trường và nội dung `id,action,...`.
- Nhúng video YouTube/Vimeo: kiểm tra DOM có iframe `youtube-nocookie.com` và vẫn có liên kết mở tab mới.
- Giao diện thông báo, phân tích, xem lại đáp án đã kiểm tra trên Chrome, không có cảnh báo console.
- `test:chain-flow` đã bổ sung kiểm tra thông báo `wallet` sau liên kết ví, thông báo cấp chứng chỉ sau xác nhận và thông báo thu hồi sau giao dịch revoke.

## Browser E2E đầy đủ ngày 23/11/2026

Tài khoản mới `e2e-1795420622164@edubchain.local` được tạo trực tiếp từ giao diện, sau đó đi toàn bộ luồng:

1. Đăng ký tài khoản từ `/register`; vai trò student.
2. Mở “Nhập môn Blockchain”, ghi danh qua giao diện.
3. Hoàn thành 3/3 bài học bằng nút “Đánh dấu hoàn thành”.
4. Làm bài kiểm tra qua giao diện, chọn đúng 3 câu, nhận 100/100, còn 4 lượt.
5. Mở “Xem lại đáp án”: 3 câu có đáp án đúng và lựa chọn đã chọn.
6. Liên kết ví EOA mới bằng challenge + chữ ký EIP-191 qua API (cùng luồng backend mà nút MetaMask sử dụng).
7. Bấm “Yêu cầu cấp chứng chỉ” trên giao diện; worker ký và gửi giao dịch thật.
8. Chờ trạng thái `submitted → confirmed`; trang xác minh hiển thị hợp lệ, owner đúng ví, `locked=true`.
9. Giảng viên gửi đề nghị thu hồi; admin duyệt trong màn Thu hồi chứng chỉ; worker gửi giao dịch revoke thật.
10. Trang xác minh chuyển “Đã thu hồi”; NFT vẫn thuộc ví, vẫn khóa, metadata REVOKED.
11. Thông báo của học viên có 4 bản ghi: liên kết ví, nhận yêu cầu, cấp thành công, thu hồi; đánh dấu đã đọc cập nhật badge ngay.

Bằng chứng:

- Certificate: `2fe74f40-afd9-409b-b969-3f8f905bad71`
- Mint: [0x2acc7e1e…02ec20](https://sepolia.etherscan.io/tx/0x2acc7e1edadb8cb11ff5f956cbfd26050ade36fc47b109c544429a5c3502ec20)
- Revoke: [0x02554ed0…2c0e53](https://sepolia.etherscan.io/tx/0x02554ed0857b21d90f227eb2bf25bfe4be09e4f2baf5e3bb5b081d53b62c0e53)
- Ví nhận: `0xb26ddfbdc9f8fdf871eb4c0076857d968915636b`
- Token ID: `0x3695b2bf63ad3510860f4093cdd8f4a7284084d63a3c037b6d6aef4238b4e15c`

![E2E chứng chỉ hợp lệ](evidence/e2e-valid-2026-11-23.jpg)

![E2E chứng chỉ đã thu hồi](evidence/e2e-revoked-2026-11-23.jpg)
- Đổi mật khẩu qua giao diện `/profile`, toast xác nhận, phiên cũ bị hủy và đăng nhập lại bằng mật khẩu mới thành công.

### Sepolia smoke lần 2 sau khi thêm chức năng

- Certificate test: `a86b6e70-2d7d-402b-adec-e04ad5a03670` (đã thu hồi).
- Mint: `0xcf71de2323cbb20fd980aa97cc761128287e11146ec39a8dd4b34d68b6fa76a6`.
- Revoke: `0x14d1d4c8d18c34952d59b5f2f50956e2f130cf343e60fe6ee99ebc3abfb7dac3`.
- Báo cáo: `docs/SEPOLIA_NFT_SMOKE_2026-11-23_RERUN.json`.

## Dữ liệu khóa học demo đầy đủ ngày 23/11/2026

`npm run seed:courses` đã tạo 4 khóa đã xuất bản, mỗi khóa đúng 12 bài và 6 câu hỏi:

| Khóa học | Bài | Câu hỏi | Học viên |
| --- | --- | --- | --- |
| Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh | 12 | 6 | 2 |
| Solidity thực chiến: Viết Smart Contract an toàn | 12 | 6 | 2 |
| Xây dựng DApp với Next.js và Ethereum | 12 | 6 | 1 |
| Bảo mật Web3 và quản lý tài sản số | 12 | 6 | 2 |

`npm run seed:course-activity` đã thêm:

- `student@edubchain.local`: 12/12 bài, 100/100 khóa Blockchain căn bản; 6/12 khóa DApp; 2/12 khóa Bảo mật Web3.
- `demo-nft-1795417017436@...`: 5/12 khóa Blockchain căn bản; 12/12 khóa Solidity và một lượt 50/100 chưa đạt.
- `demo-nft-1795417482224@...`: 4/12 khóa Solidity; 12/12 khóa Bảo mật Web3 và 100/100.
- Trang Khóa học của tôi và Phân tích đào tạo hiển thị tiến độ, điểm, tỷ lệ đạt và biểu đồ theo tháng.

![Danh mục 8 khóa học với 4 khóa 12 bài](evidence/courses-rich-2026-11-23.jpg)

![Khóa học của tôi với tiến độ 12/12 và điểm 100/100](evidence/learning-rich-2026-11-23.jpg)

![Chi tiết khóa học 12 bài](evidence/course-12-lessons-2026-11-23.jpg)

![Giảng viên xem khóa 12 bài, 6 câu hỏi và tiến độ học viên](evidence/course-editor-12-lessons-2026-11-23.jpg)

## Batch chứng chỉ cho 4 khóa mới ngày 23/11/2026

Script `npm run mint:course-certificates` đã tạo 4 học viên mới, liên kết ví, hoàn thành 12 bài, thi 100/100 và yêu cầu cấp chứng chỉ cho 4 khóa mới. Sau đó thu hồi chứng chỉ khóa Solidity.

| Khóa | Trạng thái | Issue tx | Revoke tx |
| --- | --- | --- | --- |
| Blockchain căn bản | confirmed | `0x49946d60f4b73f252d6a98e2d5ad07237cd609bee420cafed03989fd865d2131` | — |
| Solidity thực chiến | revoked | `0x9015a7ec29625358a0da8270d5f257bea24a16e08793412f0feb0f02816aff96` | `0x95f78e64ab5c7be8284d753f05898ebd2313c1a16b7f9a7b9aed256189cc3888` |
| Xây dựng DApp | confirmed | `0xa7e57fd1262b956a2a8ef8e9471a777a2964239f5cc4cf5086c28ec2647f16f3` | — |
| Bảo mật Web3 | confirmed | `0x5c876c0ab8549268ae6177f4ef5c2f95b6ab809d7a8ca5373ce1a8be11bc4e91` | — |

Báo cáo: `docs/COURSE_CERTIFICATES_2026-11-23.json`.

Sau batch, DB demo có 7 chứng chỉ (4 confirmed, 3 revoked) trên 5 khóa học khác nhau; public stats hiển thị 8 khóa, 58 bài, 8 học viên, 7 chứng chỉ.

![7 chứng chỉ trên 5 khóa học sau batch Sepolia](evidence/certificates-batch-2026-11-23.jpg)

![Đánh giá khóa học 4.5/5 với form gửi đánh giá](evidence/reviews-2026-11-23.jpg)

![Danh sách khóa học đã lưu](evidence/wishlist-2026-11-23.jpg)

## Đánh giá và khóa học yêu thích ngày 23/11/2026

- API review: tạo 5 sao, đọc danh sách/average/distribution, cập nhật thành 4 sao, course card hiển thị `rating_average=4`, `rating_count=1`; xóa đánh giá hoạt động.
- API wishlist: lưu khóa, liệt kê trong `/my/wishlist`, bỏ lưu và trả danh sách rỗng.
- UI: form đánh giá 1–5 sao, nhận xét, cập nhật average ngay; trang `/wishlist` hiển thị card, rating và nút bỏ lưu.
- Dữ liệu demo có 7 đánh giá trên 4 khóa mới; khóa “Blockchain căn bản” hiển thị 4.5/5 với 2 đánh giá.
- Batch Sepolia: 4 chứng chỉ mới (3 confirmed, 1 revoked) trên 4 khóa; DB có 7 chứng chỉ trên 5 khóa.

## Khóa học trả phí bằng token EDU ngày 23/11/2026

- Deploy EduToken ERC-20 trên Sepolia: `0xf2eCf86615F48799165282f94A919EC3c378e6Aa`, tx `0x3f33f9f58b5b790c4f5661dab9fd336cf0888aa5b5346ba052558e9b995c2c84`.
- Giá khóa: DApp 20 EDU, Bảo mật Web3 30 EDU; giá có thể đổi trên khóa đã xuất bản.
- Backend test: tạo khóa trả phí, chặn enroll khi thiếu payment tx, kiểm tra cập nhật giá và quyền giáo viên; `token/info` trả `configured=false` khi chưa cấu hình.
- E2E Sepolia: faucet 0.002 ETH + 100 EDU, học viên trả 20 EDU, backend xác minh event Transfer, ghi danh, hoàn thành 12 bài, thi 100/100 và nhận chứng chỉ.
  - Payment: `0xce059958b38d3aecd648d1d14fe0cd45530bf16b57470cf62ce75205ebe21933`
  - Mint: `0x44e67bb414d5717544917810f3978d5197946556fe62336c0174caf9fc162a76`
  - Certificate: `fdef154b-90a9-4321-83bf-70074de3723a`
  - Báo cáo: `docs/PAID_COURSE_2026-11-23.json`.
- UI: card hiển thị 20/30 EDU; chi tiết có giá, token address, treasury, nút mua; kiểm tra số dư EDU và mạng Sepolia; lỗi rõ khi thiếu token/gas.

![Khóa học trả phí 20 EDU với ví đã liên kết và nút mua](evidence/paid-course-2026-11-23.jpg)


## Bổ sung kiểm thử v2

| Hạng mục | Kết quả |
| --- | --- |
| Chương học, tài nguyên, ghi chú, bookmark | Đạt qua API và giao diện |
| Hỏi đáp, announcement, notification | Đạt |
| Quiz nhiều loại, random, timer, xem lại theo lượt | Đạt |
| Bài tập nộp văn bản/tệp, chấm điểm, sổ điểm | Đạt |
| Coupon, preview giá, redemption | Đạt |
| Duyệt khóa học, danh mục, batch CSV | Đạt |
| 2FA TOTP, recovery codes, login challenge | Đạt |
| Email xác minh/reset qua Mailpit | Đạt local |
| S3 upload/presigned URL qua MinIO | Đạt local (demo VPS chưa bật S3) |
| PDF chứng chỉ có QR | Đạt |
| `test:chain-flow` sau nâng cấp | Đạt |
| WSS notification + replay chain event | Đạt (Node WS + browser) |
| Chain scanner index + reconcile + heartbeat | Đạt (event thật Sepolia) |
| Triển khai VPS dùng chung + TLS/WSS | Đạt (163-223-211-178.sslip.io) |


## Giao dịch Sepolia ngày 03/12/2026

- Chứng chỉ: `cd049d04-9c77-4f7e-9078-d3422f7cfc0c`.
- Mint: `0xf4bae64eedab07c2335ac9d8ac6106cb0f9a1e115de4cb89c993e9a91b519a9e` (block 12262250, 2 xác nhận).
- Revoke: `0x15bfecc4dbcd399c1693fc47e0fc23c9233c91c59168e8769ff0ce373a7fb3ad`.
- Luồng: học → chấm điểm → yêu cầu → mint → xác minh → phát hiện sửa dữ liệu → restart → thu hồi.
- Báo cáo JSON: [SEPOLIA_TEST_2026-12-03.json](SEPOLIA_TEST_2026-12-03.json).

## Kiểm thử UI/UX ngày 08/12/2026

Bổ sung lộ trình học tập (`/pathway`), bảng lệnh nhanh `Ctrl/Cmd+K`, skip link và chuẩn hóa khả năng tiếp cận.

| Hạng mục | Cách kiểm tra | Kết quả |
| --- | --- | --- |
| Desktop 1440×900 | 12 route: home, courses, pathway, learning, transcript, certificates, wishlist, notes, search, verify, profile, security | HTTP 200, không tràn ngang, 1 `aria-current="page"` mỗi trang |
| Tablet 768×820 | home, courses, pathway, transcript | Không tràn ngang |
| Vai trò giảng viên/quản trị | 5 route manage + 6 route admin | HTTP 200, không tràn ngang |
| Mobile 390×844 | home, courses, pathway, transcript; mở/đóng drawer | Không tràn ngang, menu hoạt động |
| Bảng lệnh nhanh | Ctrl/Cmd+K, gõ “blockchain”, “solidity”, mũi tên, Enter, Esc | Tìm đúng khóa/bài/giảng viên; trả focus |
| Bàn phím | Tab tới skip link, Enter vào `main`, focus ring | Đạt |
| Lighthouse | home, courses, pathway | 100 Accessibility / 100 Best Practices / 100 SEO |
| Tương phản màu | axe `color-contrast` sau khi chỉnh token màu | Đạt WCAG AA |
| Thứ tự heading | catalog có heading ẩn cho danh sách khóa học | Đạt |
| Build | `npm run typecheck`, `npm run build` | Đạt, 31 route |
| Reduced motion | `prefers-reduced-motion: reduce` | Tắt animation credential/tag |

Ảnh minh chứng: `bao cao final/assets/screens/15-pathway.jpg`, `16-pathway-achievements.jpg`, `17-command-palette.jpg`, `18-mobile-pathway.jpg`.

Ghi chú: script Chrome headless/Puppeteer và Lighthouse chạy cục bộ; lỗi 401 khi kiểm tra phiên và lỗi WebSocket khi proxy test không route `/ws` là dự kiến. Chưa kiểm thử Safari/Firefox và chưa chạy Lighthouse mobile có throttling.

## Bổ sung dữ liệu khóa học ngày 08/12/2026

- Chạy `npm run seed:diverse` (idempotent, tạo qua API, admin duyệt).
- Bổ sung 4 khóa: UI/UX thực chiến (Thiết kế, 8 bài, 8 video), Phân tích dữ liệu học tập (Dữ liệu, 8 bài, 6 video, 99 EDU), AI ứng dụng trong giáo dục (AI, 8 bài, 6 video), Thuyết trình và bảo vệ đồ án (Kỹ năng, 6 bài, 5 video).
- Tổng dữ liệu công khai sau seed: **9 khóa học, 81 bài học, 16 học viên, 3 chứng chỉ**.
- Video dùng link YouTube đã kiểm tra oEmbed; frontend chuyển sang `youtube-nocookie.com/embed`, chỉ nhận HTTPS và có liên kết mở trực tiếp.

## Kiểm thử luồng giao dịch theo vai trò ngày 08/12/2026

Chạy `npm run test:role-tx` với API demo và Sepolia. Script tạo 2 học viên mới, admin xác minh email, học viên tự tạo ví ethers và ký EIP-191; private key không gửi lên server.

| Vai trò | Luồng | Kết quả |
| --- | --- | --- |
| Học viên A | Đăng ký → xác minh → liên kết ví → ghi danh → 3 bài → quiz 100 → yêu cầu chứng chỉ | Mint tx `0xd4cbf241a0ac7d1ba70120beea7148e6ddeba3d6e835af1e422cc90d01eaea64` |
| Quản trị viên | Duyệt khóa học → xem hệ thống → thu hồi trực tiếp chứng chỉ A | Revoke tx `0xeab1522862191b1500ea4ed1fb042b32c4d4d26af78e24c1bf73162892a372b3` |
| Học viên B | Đăng ký → xác minh → liên kết ví → ghi danh → quiz 100 → yêu cầu chứng chỉ | Mint tx `0xa76a4e9aaf2a245fab813ef63ace75d3e0883a3067e1e90b8ded94a6babe610a` |
| Giảng viên | Tạo/duyệt nội dung → gradebook → đề nghị thu hồi chứng chỉ B | Request `dc34777d-376e-495e-a62e-c78ec4ca06b5` |
| Quản trị viên duyệt | Duyệt đề nghị thu hồi → worker revoke | Revoke tx `0xe875bdd882776536b130b896c2660b5b22a076d7e55aa666a1f59cd9e89ba76d` |
| Xác minh | `/verify/{id}` trước/sau thu hồi | `valid` → `revoked`, `onchain.revoked=true` |

- Chứng chỉ A: `96f857c3-f3fe-4fac-a8e0-900eab457308`; chứng chỉ B: `1aafec41-dcf3-40f5-a836-e716493ef8e3`.
- Cả 4 giao dịch đạt tối thiểu 2 xác nhận; worker heartbeat bình thường.
- Ảnh minh chứng: `bao cao final/assets/screens/19-learning-youtube.jpg`, `20-verify-revoked.jpg`; bản sao trong `docs/evidence/`.

- Receipt RPC: cả 4 giao dịch có `status=1`; block lần lượt `12294540`, `12294550`, `12294555`, `12294568`. Gas thực tế: mint ~469.152, revoke ~33.192; thời gian request → confirmed khoảng 2–3 phút.

- Báo cáo JSON đầy đủ: [ROLE_TX_2026-12-08.json](ROLE_TX_2026-12-08.json).

