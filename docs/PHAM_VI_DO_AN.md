# Đề xuất phạm vi đồ án Edu-Bchain

Tài liệu yêu cầu ban đầu. Cập nhật theo chỉ đạo sinh viên: ưu tiên source code, dùng Solidity + Rust/PostgreSQL + Next.js và mạng Ethereum Sepolia (11155111). Trạng thái triển khai thực tế xem README.md, API.md và KIEN_TRUC.md; báo cáo/slide không nằm trong lượt triển khai source này.

## 1. Yêu cầu đầu vào từ giảng viên

### Mục tiêu nghiên cứu

Xây dựng nền tảng học trực tuyến Edu-Bchain ứng dụng công nghệ Blockchain nhằm hỗ trợ quản lý khóa học, người học, kết quả học tập và chứng chỉ số một cách minh bạch, an toàn và có khả năng kiểm chứng.

Nền tảng cho phép người học tham gia các khóa học, thực hiện bài kiểm tra và nhận chứng chỉ số; đồng thời ứng dụng Blockchain để lưu trữ/ghi nhận các thông tin quan trọng, hạn chế việc giả mạo và sửa đổi dữ liệu.

### Kết quả chính cần đạt

1. Xây dựng nền tảng Edu-Bchain với giao diện web phục vụ người quản trị, giảng viên và người học.
2. Xây dựng chức năng quản lý khóa học, bài giảng, bài kiểm tra, người học và kết quả học tập.
3. Tích hợp Blockchain/Smart Contract để ghi nhận các thông tin quan trọng như kết quả hoàn thành khóa học hoặc chứng chỉ.
4. Có báo cáo tổng hợp gồm cơ sở lý thuyết, phân tích thiết kế, kết quả thực hiện và kiểm thử sản phẩm.

## 2. Phạm vi chức năng đề xuất

### Tài khoản và phân quyền

- Đăng ký tài khoản người học, đăng nhập, đăng xuất.
- Quản trị viên quản lý tài khoản và cấp quyền giảng viên.
- Kiểm tra quyền ở API, không chỉ ẩn nút trên giao diện.
- Mật khẩu được băm bằng thuật toán phù hợp; token hoặc phiên đăng nhập có hạn dùng.

### Quản trị viên

- Quản lý người dùng, khóa học và trạng thái xuất bản.
- Theo dõi số lượng khóa học, lượt ghi danh và chứng chỉ.
- Quản lý quyền cấp chứng chỉ và ghi nhật ký thao tác quan trọng.

### Giảng viên

- Tạo, sửa và xuất bản khóa học thuộc quyền quản lý.
- Quản lý chương/bài học với nội dung văn bản và liên kết video hoặc tài liệu.
- Tạo câu hỏi trắc nghiệm một đáp án, bài kiểm tra cuối khóa và ngưỡng đạt.
- Xem danh sách học viên, tiến độ và kết quả kiểm tra của khóa học mình.
- Đề nghị cấp hoặc thu hồi chứng chỉ theo quyền được phân công.

### Người học

- Xem và tìm kiếm khóa học, ghi danh khóa học miễn phí.
- Học bài, theo dõi tiến độ, làm bài kiểm tra và xem kết quả.
- Xem chứng chỉ, mã xác minh và trạng thái giao dịch Blockchain.

### Xác minh công khai

- Tra cứu bằng mã chứng chỉ hoặc liên kết/QR.
- Hiển thị trạng thái có hiệu lực/đã thu hồi/chưa xác nhận giao dịch/không tìm thấy.
- Đối chiếu hash dữ liệu chứng chỉ với thông tin trên Blockchain.
- Phân biệt rõ dữ liệu do máy chủ cung cấp và kết quả đọc từ hợp đồng.

### Chưa đưa vào phạm vi mặc định

Thanh toán, NFT có thể giao dịch, lớp học trực tiếp, ứng dụng di động, chấm bài tự luận bằng AI và chống gian lận thi có giám sát. Chỉ bổ sung nếu được thống nhất để không làm loãng mục tiêu chính.

## 3. Kiến trúc đề xuất

```text
Next.js / TypeScript
         |
         | HTTPS / REST
         v
Rust API (đề xuất Axum) ---- PostgreSQL
         |
         | JSON-RPC, dịch vụ ghi nhận chứng chỉ
         v
Solidity Certificate Registry
         ^
         | đọc trạng thái phục vụ xác minh
Next.js / API
```

- PostgreSQL là nguồn dữ liệu cho tài khoản, nội dung khóa học, câu hỏi, lượt thi và tiến độ.
- Smart Contract ghi mã chứng chỉ, hash dữ liệu chuẩn hóa, đơn vị cấp, thời điểm cấp và trạng thái thu hồi.
- Không lưu mật khẩu, email, tên người học, điểm chi tiết hoặc đáp án lên chuỗi công khai. Hash vẫn cần đánh giá khả năng liên kết đến cá nhân.
- Mạng phát triển/kiểm thử cục bộ; mạng đích công khai đã chốt là Ethereum Sepolia, chain ID 11155111.
- Không bắt buộc người học có ví trong phương án mặc định. Đơn vị cấp chứng chỉ sử dụng ví có quyền ghi nhận; khóa ký chỉ được cấu hình phía dịch vụ, không đưa ra trình duyệt hoặc kho mã.
- Công cụ đã chọn cho hợp đồng: solc 0.8.38, ethers.js và node:test; Ganache phục vụ EVM kiểm thử cục bộ. Không yêu cầu Foundry.

## 4. Quy trình cấp chứng chỉ

1. API kiểm tra ghi danh, hoàn thành các bài bắt buộc và điểm bài thi đạt ngưỡng.
2. Máy chủ tạo mã chứng chỉ duy nhất và payload có phiên bản với cách chuẩn hóa cố định. Phải thống nhất thuật toán hash và có bộ dữ liệu kiểm thử đối chiếu giữa Rust, Solidity và frontend.
3. Trong một giao dịch PostgreSQL, tạo yêu cầu cấp và bản ghi hàng đợi; ràng buộc duy nhất ngăn cấp lặp cho cùng học viên/khóa học.
4. Tác vụ nền gửi giao dịch lên hợp đồng với ví được cấp quyền. Hợp đồng cũng từ chối mã chứng chỉ đã tồn tại.
5. Chỉ chuyển sang trạng thái đã xác nhận khi giao dịch thành công và đủ số xác nhận được cấu hình. Lưu chain ID, địa chỉ hợp đồng, transaction hash và block để tra cứu.
6. Khi lỗi RPC hoặc khởi động lại, đối chiếu trạng thái giao dịch/on-chain trước khi gửi lại; không xem lỗi timeout là bằng chứng giao dịch thất bại.
7. Thu hồi chứng chỉ bằng giao dịch được phân quyền, lưu lịch sử và hiển thị trạng thái đã thu hồi.

Blockchain giúp phát hiện thay đổi so với bằng chứng đã ghi nhận; không tự chứng minh nội dung học tập ban đầu là đúng hoặc người học không gian lận. Báo cáo phải nêu giới hạn này.

## 5. Dữ liệu chính dự kiến

- users, roles hoặc role enum, sessions.
- courses, sections, lessons.
- enrollments, lesson_progress.
- quizzes, questions, answer_options.
- quiz_attempts, attempt_answers.
- certificates, blockchain_jobs, audit_logs.

Điểm được tính phía backend từ đáp án được bảo vệ. Lưu snapshot câu hỏi/quy tắc chấm tại thời điểm thi để thay đổi đề sau này không làm sai lịch sử kết quả. Quy tắc thi lại, thời lượng và thời điểm hiện đáp án cần chốt trước khi lập trình.

## 6. Điều kiện nghiệm thu đề xuất

| Nhóm | Điều kiện có thể kiểm tra |
| --- | --- |
| Phân quyền | Người học không gọi được API quản trị; giảng viên không sửa khóa học của người khác |
| Khóa học | Tạo khóa học, thêm bài, xuất bản, ghi danh và ghi nhận tiến độ thành công |
| Kiểm tra | Backend chấm đúng; người học không xem được đáp án bí mật qua API khi đang thi |
| Cấp chứng chỉ | Chưa đủ điều kiện thì bị từ chối; đủ điều kiện thì cấp đúng một chứng chỉ |
| Blockchain | Ví không có quyền không cấp/thu hồi được; mã trùng bị từ chối |
| Xác minh | Chứng chỉ hợp lệ đối chiếu thành công; dữ liệu bị thay đổi hoặc chứng chỉ bị thu hồi được phát hiện |
| Khả năng phục hồi | RPC lỗi/tiến trình khởi động lại không làm mất yêu cầu hoặc cấp trùng |
| Triển khai | Có hướng dẫn môi trường, migrations, dữ liệu mẫu và lệnh chạy từng thành phần |
| Báo cáo | Nội dung, ảnh và số liệu phản ánh đúng sản phẩm và kiểm thử đã thực hiện |

Kiểm thử cần gồm unit test hợp đồng, integration test API với PostgreSQL, và kịch bản xuyên suốt từ ghi danh đến xác minh/thu hồi. Không ghi số liệu hiệu năng hay tỷ lệ kiểm thử nếu chưa đo thực tế.

## 7. Sản phẩm bàn giao dự kiến

1. Mã nguồn SC, BE, FE cùng cấu hình mẫu không chứa bí mật.
2. Migrations PostgreSQL và dữ liệu trình diễn.
3. Tài liệu kiến trúc, ERD, use case, luồng cấp/xác minh chứng chỉ và đặc tả API.
4. Bộ kiểm thử, kết quả chạy thực tế và hướng dẫn tái lập.
5. Báo cáo theo mẫu trường; hướng dẫn cài đặt và sử dụng.
6. Kịch bản demo và slide bảo vệ nếu sinh viên yêu cầu.

## 8. Thông tin cần sinh viên cung cấp

1. Hạn nộp, các mốc duyệt; làm cá nhân hay theo nhóm.
2. Tên trường/khoa/ngành, mẫu báo cáo, quy định định dạng và tiêu chí chấm. Có thể bổ sung tên sinh viên, mã số, lớp và tên giảng viên khi làm bìa.
3. Cô có bắt buộc mạng Blockchain cụ thể, ví MetaMask, NFT, IPFS hoặc triển khai online không?
4. Chốt hình thức khóa học miễn phí/trả phí; bài kiểm tra trắc nghiệm hay hình thức khác; điều kiện hoàn thành và quy tắc thi lại.
5. Nội dung khóa học mẫu, tài liệu/video được phép dùng, mẫu chứng chỉ và yêu cầu giao diện nếu có.

Không yêu cầu cung cấp mật khẩu, private key hoặc seed phrase. Nếu cần cấu hình ví, sinh viên tự nhập bí mật vào môi trường cục bộ theo hướng dẫn.

## 9. Thứ tự thực hiện

1. Chốt yêu cầu và mẫu báo cáo; thiết kế dữ liệu, phân quyền, API và hợp đồng.
2. Xây dựng đăng nhập, khóa học, ghi danh, học bài và bài kiểm tra với dữ liệu thật trong PostgreSQL.
3. Tích hợp cấp/xác minh/thu hồi chứng chỉ và xử lý lỗi giao dịch.
4. Hoàn thiện giao diện ba vai trò và dữ liệu demo.
5. Kiểm thử, triển khai môi trường trình diễn theo yêu cầu, viết báo cáo dựa trên sản phẩm thực tế và chuẩn bị bảo vệ.

## 10. Nội dung gợi ý trao đổi lại với giảng viên

“Em giữ nguyên tên đề tài và các mục tiêu cô đã giao. Em dự kiến dùng Next.js cho giao diện, Rust và PostgreSQL cho backend, Solidity cho Smart Contract. Phạm vi gồm quản trị viên, giảng viên, người học; quản lý khóa học/bài giảng, kiểm tra trắc nghiệm, tiến độ và cấp chứng chỉ. Blockchain dùng để ghi nhận bằng chứng chứng chỉ và hỗ trợ xác minh, thu hồi; dữ liệu cá nhân và nội dung học lưu ngoài chuỗi. Cô cho em xin ý kiến về phạm vi này và yêu cầu mạng Blockchain/mẫu báo cáo nếu có ạ.”

Cập nhật theo xác nhận sinh viên: chứng chỉ cấp mới là NFT ERC-721 khóa chuyển nhượng theo ERC-5192; bổ sung liên kết ví bằng chữ ký, metadata và kiểm tra chủ sở hữu token.
