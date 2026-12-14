# LỜI CẢM ƠN

Trong quá trình thực hiện đồ án tốt nghiệp, em đã nhận được sự hướng dẫn, hỗ trợ và góp ý quý báu từ quý thầy cô, gia đình và bạn bè. Những ý kiến chuyên môn và sự động viên đó là nền tảng quan trọng giúp em hoàn thành đề tài “Xây dựng nền tảng học trực tuyến Edu-Bchain ứng dụng công nghệ Blockchain”.

Lời đầu tiên, em xin bày tỏ lòng biết ơn sâu sắc đến TS. Lê Thị Anh, giảng viên hướng dẫn, người đã dành thời gian định hướng nội dung, góp ý phương pháp triển khai và giúp em từng bước hoàn thiện hệ thống cũng như báo cáo. Những nhận xét của cô về phạm vi, kiểm thử và cách trình bày kết quả đã giúp em nhìn nhận đồ án một cách hệ thống hơn.

Em cũng xin gửi lời cảm ơn đến Ban Giám hiệu, quý thầy cô Khoa Công nghệ thông tin, Trường Đại học Công nghiệp Hà Nội đã trang bị cho em kiến thức nền tảng về lập trình, cơ sở dữ liệu, mạng máy tính và an toàn thông tin trong suốt quá trình học tập. Những kiến thức đó là cơ sở để em nghiên cứu, thiết kế và triển khai một hệ thống có nhiều thành phần như Edu-Bchain.

Em xin cảm ơn gia đình và bạn bè đã luôn quan tâm, động viên và tạo điều kiện để em tập trung hoàn thành đồ án. Mặc dù đã cố gắng, báo cáo khó tránh khỏi thiếu sót do thời gian và kinh nghiệm thực tế còn hạn chế. Em rất mong nhận được góp ý của quý thầy cô để tiếp tục hoàn thiện đề tài và tích lũy thêm kinh nghiệm cho công việc sau này.

Hà Nội, tháng 12 năm 2026

Sinh viên thực hiện

Nguyễn Quốc Tuấn

# DANH MỤC CÁC TỪ VIẾT TẮT

[TABLE:abbreviations]

# MỞ ĐẦU

## 1. Lý do chọn đề tài

Giáo dục trực tuyến đã trở thành một phần quan trọng của hệ thống giáo dục hiện đại. Người học có thể tiếp cận bài giảng, tài liệu và bài kiểm tra ở bất kỳ đâu, trong khi giảng viên có thể quản lý nhiều lớp học và theo dõi tiến độ của từng học viên. Tuy nhiên, khi nội dung học tập được số hóa, vấn đề xác thực kết quả học tập cũng trở nên phức tạp hơn. Chứng chỉ, bảng điểm và các bằng chứng hoàn thành khóa học thường do một hệ thống trung tâm lưu giữ; người tuyển dụng hoặc đơn vị thứ ba khó kiểm chứng nếu không có quyền truy cập vào hệ thống đó. Chứng chỉ giả, việc sửa dữ liệu sau khi cấp và thiếu cơ chế đối chiếu công khai là những rủi ro có thật trong môi trường số.

Blockchain và hợp đồng thông minh cung cấp một hướng tiếp cận khác: thay vì yêu cầu mọi bên tin vào một máy chủ trung tâm, hệ thống có thể ghi nhận một bằng chứng tối thiểu lên mạng phân tán để bất kỳ ai cũng có thể kiểm tra. Bằng chứng này không thay thế toàn bộ dữ liệu học tập, nhưng tạo ra một điểm neo tin cậy cho việc đối chiếu. Nếu dữ liệu chứng chỉ bị sửa, digest tính lại sẽ khác digest đã ghi trên chuỗi; nếu chứng chỉ bị thu hồi, trạng thái trên hợp đồng phản ánh điều đó.

Từ nhận thức trên, em chọn đề tài **“Xây dựng nền tảng học trực tuyến Edu-Bchain ứng dụng công nghệ Blockchain”**. Đề tài không chỉ dừng ở việc tạo một website học trực tuyến mà còn thiết kế quy trình cấp, xác minh và thu hồi chứng chỉ số có bằng chứng trên Ethereum Sepolia. Hệ thống hướng tới ba vai trò chính: người học, giảng viên và quản trị viên; đồng thời bổ sung các chức năng nâng cao như ngân hàng câu hỏi, bài tập, hỏi đáp, thông báo, mã giảm giá, lưu trữ tệp trên S3, gửi email qua SMTP và xác thực hai lớp.

## 2. Mục tiêu của đề tài

Mục tiêu tổng quát của đề tài là xây dựng một nền tảng học trực tuyến có khả năng quản lý khóa học, người học, kết quả học tập và chứng chỉ số; trong đó Blockchain được sử dụng để tạo bằng chứng toàn vẹn và hỗ trợ xác minh công khai. Các mục tiêu cụ thể gồm:

- Xây dựng giao diện web cho ba vai trò: người học, giảng viên và quản trị viên, đảm bảo phân quyền ở cả giao diện và API.
- Quản lý khóa học theo chương và bài học; hỗ trợ tài nguyên đính kèm, ghi chú, bookmark, hỏi đáp và thông báo khóa học.
- Xây dựng hệ thống kiểm tra gồm ngân hàng câu hỏi, nhiều loại câu hỏi, random đề, đảo đáp án, giới hạn thời gian và lưu lịch sử từng lượt thi.
- Bổ sung bài tập tự luận hoặc nộp tệp, chấm điểm, phản hồi và sổ điểm tổng hợp cho giảng viên và người học.
- Thiết kế quy trình cấp chứng chỉ NFT ERC-721 khóa chuyển nhượng theo ERC-5192, liên kết ví bằng chữ ký EIP-191 và xử lý giao dịch qua hàng đợi outbox.
- Xây dựng trang xác minh công khai, đối chiếu digest giữa cơ sở dữ liệu và hợp đồng; hỗ trợ thu hồi, xuất PDF chứng chỉ và hồ sơ thành tích công khai.
- Bổ sung các chức năng vận hành và an toàn: quản lý phiên, 2FA TOTP, xác minh email, quên mật khẩu, lưu trữ S3, email SMTP, nhật ký audit và dashboard doanh thu.
- Kiểm thử hệ thống bằng unit test, integration test, kiểm thử hợp đồng trên EVM cục bộ, kiểm thử luồng xuyên suốt và kiểm thử trên Sepolia.

## 3. Đối tượng và phạm vi nghiên cứu

Đối tượng nghiên cứu là mô hình học trực tuyến có chứng chỉ số và cách áp dụng Blockchain vào việc ghi nhận, xác minh chứng chỉ. Phạm vi triển khai tập trung vào một nền tảng web chạy cục bộ hoặc trên môi trường thử nghiệm, sử dụng Ethereum Sepolia làm mạng đích duy nhất. Hệ thống không nhằm thay thế một nền tảng thương mại quy mô lớn, không xử lý tiền thật và không tuyên bố chống gian lận tuyệt đối.

Trong phạm vi đồ án, dữ liệu cá nhân, nội dung bài học, câu hỏi, kết quả và tệp đính kèm được lưu ngoài chuỗi. Chỉ digest, mã chứng chỉ, địa chỉ ví nhận, thời điểm cấp và trạng thái thu hồi được ghi trên hợp đồng. Các chức năng như livestream, ứng dụng di động, chấm bài tự luận bằng AI, thanh toán tiền thật và hạ tầng KMS/HSM không nằm trong phạm vi phiên bản này.

## 4. Phương pháp thực hiện

Đề tài được thực hiện theo hướng kết hợp nghiên cứu lý thuyết và phát triển sản phẩm. Trước hết, em tìm hiểu các khái niệm về Blockchain, Ethereum, token, NFT, chuẩn ERC-721, ERC-5192 và các mô hình chứng chỉ số. Tiếp theo, em khảo sát yêu cầu, thiết kế cơ sở dữ liệu, API, hợp đồng thông minh và giao diện. Sau đó, hệ thống được triển khai theo từng lớp: hợp đồng Solidity, API Rust, giao diện Next.js và các worker xử lý giao dịch, email.

Quá trình kiểm thử được thực hiện ở nhiều mức: unit test cho hàm chấm điểm và chuẩn hóa payload; integration test với PostgreSQL thật; kiểm thử hợp đồng trên EVM cục bộ; kiểm thử luồng API → giao dịch → xác minh; và kiểm thử giao diện trên trình duyệt. Các giao dịch trên Sepolia được ghi lại kèm transaction hash để đối chiếu. Kết quả kiểm thử, ảnh chụp giao diện và mã nguồn tiêu biểu được tổng hợp trong báo cáo và phụ lục.

## 5. Bố cục báo cáo

Ngoài phần mở đầu, kết luận, tài liệu tham khảo và phụ lục, báo cáo gồm ba chương:

- **Chương 1** trình bày cơ sở lý thuyết về học trực tuyến, chứng chỉ số, Blockchain, Ethereum, token/NFT và các công nghệ sử dụng trong hệ thống.
- **Chương 2** phân tích yêu cầu, thiết kế kiến trúc, cơ sở dữ liệu, API, hợp đồng thông minh, các luồng nghiệp vụ, giao diện và các biện pháp bảo mật.
- **Chương 3** trình bày kết quả triển khai, kiểm thử, đánh giá ưu nhược điểm và hướng phát triển của hệ thống.

# CHƯƠNG 1. CƠ SỞ LÝ THUYẾT VÀ TỔNG QUAN

## 1.1. Tổng quan về học trực tuyến và chứng chỉ số

### 1.1.1. Sự phát triển của học trực tuyến

Học trực tuyến (e-learning) là hình thức học tập sử dụng công nghệ số để truyền tải nội dung, tổ chức hoạt động và đánh giá kết quả. Trước đây, học trực tuyến thường gắn với các khóa học quay sẵn và diễn đàn trao đổi. Ngày nay, nền tảng học trực tuyến tích hợp video, bài kiểm tra, bài tập, thảo luận, thông báo và phân tích tiến độ trong cùng một hệ sinh thái. Người học có thể học theo nhịp riêng, trong khi giảng viên có dữ liệu để điều chỉnh nội dung.

Sự phát triển của học trực tuyến kéo theo nhu cầu quản lý danh tính, tiến độ và kết quả học tập một cách nhất quán. Một hệ thống tốt không chỉ hiển thị bài học mà còn phải bảo đảm người học đúng được ghi danh, bài kiểm tra được chấm công bằng, dữ liệu không bị sửa trái phép và chứng chỉ chỉ được cấp khi đáp ứng điều kiện. Các yêu cầu này đặt ra bài toán thiết kế cả về nghiệp vụ lẫn kỹ thuật.

### 1.1.2. Chứng chỉ số và các thách thức

Chứng chỉ số là một tệp hoặc bản ghi điện tử xác nhận người học đã hoàn thành một chương trình. Chứng chỉ truyền thống thường do đơn vị đào tạo cấp và lưu trong hệ thống nội bộ. Cách làm này có ưu điểm là đơn giản, nhưng tồn tại ba thách thức chính:

- **Khó xác minh độc lập:** người tuyển dụng phải liên hệ đơn vị cấp hoặc truy cập một cổng tra cứu riêng. Nếu cổng tra cứu ngừng hoạt động, chứng chỉ mất khả năng kiểm chứng.
- **Khó phát hiện sửa đổi:** nếu cơ sở dữ liệu bị thay đổi, bản in hoặc tệp PDF của người học có thể không còn khớp với dữ liệu gốc.
- **Thiếu bằng chứng trung lập:** đơn vị cấp vừa là bên tạo dữ liệu vừa là bên xác nhận dữ liệu; người ngoài không có điểm neo độc lập để đối chiếu.

Blockchain không giải quyết toàn bộ các vấn đề trên, nhưng có thể bổ sung một lớp bằng chứng trung lập. Thay vì đưa toàn bộ hồ sơ lên chuỗi, hệ thống chỉ ghi một digest đại diện cho dữ liệu đã chuẩn hóa. Khi cần xác minh, hệ thống tính lại digest từ dữ liệu gốc và so sánh với giá trị trên hợp đồng. Cách tiếp cận này giảm chi phí, bảo vệ dữ liệu cá nhân và vẫn tạo được khả năng phát hiện sửa đổi.

### 1.1.3. Yêu cầu đối với một nền tảng có chứng chỉ Blockchain

Một nền tảng học trực tuyến ứng dụng Blockchain cần đáp ứng các yêu cầu sau:

- Nội dung học tập và dữ liệu cá nhân không được đưa trực tiếp lên chuỗi công khai.
- Chứng chỉ phải gắn với một người học, một khóa học và một thời điểm cấp cụ thể.
- Quy trình cấp phải kiểm tra điều kiện học tập ở backend, không dựa vào trạng thái giao diện.
- Giao dịch ghi chứng chỉ phải có cơ chế lưu trước, gửi lại và đối chiếu khi lỗi mạng.
- Trang xác minh phải phân biệt dữ liệu do máy chủ cung cấp và dữ liệu đọc từ hợp đồng.
- Chứng chỉ phải có khả năng thu hồi nhưng vẫn giữ lịch sử và bằng chứng.
- Hệ thống phải chịu được các lỗi thường gặp: RPC timeout, giao dịch kẹt, người dùng tải lại trang, gửi yêu cầu trùng hoặc mất kết nối cơ sở dữ liệu tạm thời.

### 1.1.4. Web2, Blockchain và phạm vi giải quyết

Cần phân biệt rõ hai lớp để tránh kỳ vọng sai. **Web2** là mô hình ứng dụng quen thuộc: người dùng đăng nhập bằng tài khoản, dữ liệu nằm trong cơ sở dữ liệu của đơn vị vận hành, mọi thay đổi do máy chủ và quy trình nội bộ quyết định. **Blockchain** không thay thế toàn bộ mô hình đó; nó bổ sung một sổ cái công khai, khó sửa và có thể được nhiều bên đối chiếu độc lập.

Trong Edu-Bchain, Web2 vẫn đảm nhận phần lớn nghiệp vụ: đăng nhập, phân quyền, lưu nội dung khóa học, tiến độ, điểm, bài tập, email, tệp S3 và giao diện. Blockchain chỉ giữ phần tối thiểu: digest của chứng chỉ, trạng thái cấp/thu hồi, thời điểm và ví nhận NFT. Cách tách lớp này giúp hệ thống vừa giữ được hiệu năng, quyền riêng tư và khả năng vận hành của Web2, vừa có thêm một điểm neo bằng chứng bên ngoài máy chủ của đơn vị cấp.

Blockchain giải quyết rõ nhất ba việc:

- **Xác minh độc lập:** người tuyển dụng hoặc bên thứ ba có thể đối chiếu digest/trạng thái trên chuỗi mà không cần tin vào cổng tra cứu riêng của đơn vị cấp.
- **Phát hiện sửa đổi:** nếu dữ liệu chứng chỉ bị thay đổi, digest tính lại sẽ khác giá trị đã ghi; trạng thái `tampered` được hiển thị thay vì che giấu.
- **Thu hồi có bằng chứng công khai:** trạng thái thu hồi được ghi nhận trên hợp đồng và trang xác minh đọc lại mỗi lần, thay vì chỉ nằm trong cơ sở dữ liệu nội bộ.

Tuy nhiên, Blockchain **không** giải quyết các vấn đề sau: dữ liệu đầu vào có đúng hay không, đơn vị cấp có thẩm quyền hợp pháp hay không, nội dung khóa học có chất lượng hay không, bảo vệ dữ liệu cá nhân, chi phí gas, độ trễ giao dịch và khả năng xử lý hàng nghìn giao dịch mỗi giây. Nếu đơn vị cấp cố tình cấp chứng chỉ khống, chuỗi vẫn ghi một bằng chứng khống một cách bất biến. Vì vậy, Blockchain chỉ nên được dùng khi có bên thứ ba cần kiểm chứng độc lập, cần phát hiện sửa đổi và chấp nhận chi phí vận hành tăng thêm; với hệ thống nhỏ, không có người xác minh bên ngoài hoặc yêu cầu riêng tư cao, Web2 thông thường là lựa chọn phù hợp hơn.

## 1.2. Blockchain và Ethereum

### 1.2.1. Khái niệm Blockchain

Blockchain là một sổ cái phân tán trong đó dữ liệu được tổ chức thành các block liên kết với nhau bằng hash. Mỗi block chứa hash của block trước, danh sách giao dịch và các thông tin đồng thuận. Muốn sửa một giao dịch đã ghi, kẻ tấn công phải tính lại hash của block đó và tất cả block phía sau, đồng thời chiếm được sự đồng thuận của mạng. Chi phí kinh tế và kỹ thuật của việc này tạo ra tính bất biến tương đối.

Cần phân biệt ba khái niệm thường bị nhầm lẫn:

- **Phân tán:** dữ liệu được nhiều nút lưu giữ, không chỉ một máy chủ.
- **Bất biến:** dữ liệu đã được xác nhận rất khó sửa, nhưng không phải tuyệt đối trong mọi trường hợp reorg.
- **Đồng thuận:** tập luật giúp các nút thống nhất thứ tự và trạng thái giao dịch.

Blockchain không tự bảo đảm dữ liệu đầu vào đúng. Nếu đơn vị cấp nhập sai hoặc cố ý cấp chứng chỉ khống, chuỗi vẫn ghi lại một bằng chứng sai một cách bất biến. Vì vậy, Blockchain phải được đặt trong một quy trình nghiệp vụ có kiểm soát, phân quyền và kiểm thử.

### 1.2.2. Ethereum và máy ảo EVM

Ethereum là một nền tảng Blockchain lập trình được. Mỗi tài khoản trên Ethereum có thể là tài khoản sở hữu khóa (EOA) hoặc tài khoản hợp đồng. EVM là máy ảo thực thi bytecode của hợp đồng, với bộ nhớ, storage và các opcode có chi phí gas. Giao dịch gọi hợp đồng có thể thay đổi trạng thái toàn cầu; lời gọi chỉ đọc qua eth_call không tạo giao dịch và không tốn gas.

Một giao dịch Ethereum gồm người gửi, người nhận, dữ liệu, giá trị, gas limit, gas price và nonce. Gas là đơn vị đo công việc tính toán. Nonce là số thứ tự tăng dần của mỗi tài khoản, giúp chống phát lại và buộc thứ tự giao dịch. Nếu một giao dịch có nonce thấp bị kẹt, các giao dịch sau có thể chờ theo. Đây là lý do hệ thống cần lưu raw transaction và theo dõi receipt thay vì gửi mù.

Sepolia là mạng thử nghiệm của Ethereum có chain ID 11155111. Sepolia dùng ETH thử nghiệm, phù hợp để kiểm thử hợp đồng và giao dịch mà không dùng tài sản thật. Trong đồ án, chain ID được kiểm tra ở backend và frontend để tránh ký nhầm mạng. Hợp đồng chỉ được triển khai trên Sepolia; các giao dịch được ghi lại kèm transaction hash để đối chiếu.

### 1.2.3. Hàm băm và tính toàn vẹn

Hàm băm nhận dữ liệu có độ dài tùy ý và trả về một giá trị có độ dài cố định. Cùng dữ liệu và cùng thuật toán sẽ cho cùng kết quả; chỉ cần thay đổi một ký tự thường làm hash thay đổi hoàn toàn. Ethereum dùng Keccak-256, không phải SHA3-256 chuẩn NIST. Trong Edu-Bchain, payload chứng chỉ được chuẩn hóa thành chuỗi UTF-8 với thứ tự trường cố định rồi băm bằng Keccak-256 để tạo digest.

Hash không phải mã hóa và không che giấu dữ liệu. Nếu dữ liệu gốc dễ đoán, người có hash vẫn có thể thử để tìm lại. Vì vậy không nên đưa thông tin cá nhân nhạy cảm lên chuỗi chỉ vì nghĩ rằng hash làm dữ liệu trở nên vô hình. Trong hệ thống, learner_ref được băm từ certificate_id và user_id, thay đổi giữa các chứng chỉ để tránh công khai một mã học viên ổn định.

### 1.2.4. Hợp đồng thông minh và nguyên tắc thiết kế

Hợp đồng thông minh là chương trình chạy trên Blockchain. Sau khi triển khai, mã và trạng thái của hợp đồng có thể được nhiều người đọc và gọi theo quy tắc đã định. Hợp đồng không tự hiểu ý định con người; nó chỉ làm đúng những gì được viết. Một lỗi logic có thể dẫn đến mất tiền hoặc dữ liệu sai vĩnh viễn.

Khi thiết kế hợp đồng cho chứng chỉ, cần tuân thủ các nguyên tắc:

- Chỉ ghi dữ liệu tối thiểu cần thiết để xác minh.
- Phân quyền rõ ràng giữa owner và issuer.
- Không cho cấp trùng mã chứng chỉ.
- Không cho sửa digest sau khi đã cấp.
- Thu hồi là thay đổi trạng thái có chủ đích, có sự kiện và lý do ngoài chuỗi.
- Có cơ chế chuyển ownership hai bước để tránh mất quyền do nhập sai địa chỉ.
- Sự kiện phải đủ thông tin để index và hiển thị, nhưng không chứa dữ liệu cá nhân.

## 1.3. Token, NFT và Soulbound Token

### 1.3.1. ERC-20

ERC-20 là chuẩn token thay thế được (fungible token) phổ biến trên Ethereum. Mỗi đơn vị token có giá trị như nhau và có thể chia nhỏ. ERC-20 định nghĩa các hàm như transfer, approve, transferFrom, balanceOf và các sự kiện Transfer, Approval. Trong Edu-Bchain, EduToken là ERC-20 dùng để thanh toán học phí trên mạng thử nghiệm. Token có 18 chữ số thập phân, tổng cung ban đầu do deployer nắm giữ và có thể mint thêm cho mục đích demo.

Việc dùng ERC-20 cho học phí giúp mô phỏng quy trình thanh toán thực tế nhưng vẫn nằm trong môi trường thử nghiệm. Token EDU không phải tài sản thật và không có giá trị quy đổi. Backend xác minh giao dịch chuyển token tới treasury trước khi ghi danh; hash giao dịch được lưu duy nhất để chống phát lại.

### 1.3.2. ERC-721

ERC-721 là chuẩn token không thay thế được (non-fungible token). Mỗi token có tokenId duy nhất và có thể có metadata riêng. ERC-721 định nghĩa các hàm ownerOf, balanceOf, transferFrom, safeTransferFrom, approve, setApprovalForAll và tokenURI. Token có thể được mint, chuyển nhượng hoặc burn tùy logic hợp đồng.

Trong hệ thống chứng chỉ, ERC-721 phù hợp vì mỗi chứng chỉ là một token duy nhất, gắn với một người học và một khóa học. Tuy nhiên, NFT thông thường có thể chuyển nhượng, trong khi chứng chỉ học tập không nên bị bán hoặc chuyển cho người khác. Vì vậy cần một cơ chế khóa chuyển nhượng.

### 1.3.3. ERC-5192 và Soulbound Token

ERC-5192 là một chuẩn mở rộng nhỏ cho ERC-721, định nghĩa trạng thái “locked” của token. Hàm locked(uint256 tokenId) trả về true nếu token không thể chuyển nhượng. Hợp đồng cũng phát sự kiện Locked và Unlocked khi trạng thái thay đổi. ERC-5192 không tự thực thi việc khóa; hợp đồng phải chặn chuyển nhượng trong các hàm liên quan.

Trong CertificateRegistry của Edu-Bchain, token được mint trực tiếp vào ví người học và bị khóa vĩnh viễn. Hàm _update từ chối mọi thay đổi chủ sở hữu của token đã mint; approvals bị vô hiệu. Khi thu hồi, token vẫn nằm trong ví người học và vẫn locked, nhưng trạng thái revoked được đặt thành true. Cách làm này giữ được lịch sử: người học không thể che giấu một chứng chỉ đã bị thu hồi bằng cách chuyển nó đi nơi khác.

### 1.3.4. Metadata và khả năng hiển thị

TokenURI trả về metadata JSON được mã hóa Base64, chứa tên, mô tả, ảnh SVG và các thuộc tính của chứng chỉ. Ảnh được tạo từ trạng thái hợp đồng, không phụ thuộc IPFS hoặc máy chủ ảnh bên ngoài. Cách làm này giảm phụ thuộc hạ tầng và bảo đảm metadata vẫn đọc được khi dịch vụ ngoài không hoạt động.

Metadata không nên chứa email, số điện thoại hoặc điểm chi tiết. Trong phiên bản hiện tại, metadata hiển thị tên khóa học, trạng thái và mã chứng chỉ; các thông tin nhạy cảm được giữ ngoài chuỗi. Địa chỉ ví và chủ sở hữu token là thông tin công khai, không tự chứng minh danh tính thực ngoài đời.

## 1.4. Công nghệ xây dựng hệ thống

### 1.4.1. Next.js, React và TypeScript

Next.js là framework React hỗ trợ App Router, server components, route handlers và tối ưu hóa build. Trong Edu-Bchain, Next.js đảm nhận giao diện người dùng và lớp proxy API cùng origin. Route Handler /api/[...path] chuyển tiếp yêu cầu tới Rust API, giữ cookie HttpOnly và giới hạn đường dẫn hợp lệ. Cách làm này tránh CORS phức tạp, bảo vệ cookie tốt hơn và giữ API URL ở phía server.

React và TypeScript giúp xây dựng giao diện theo component, kiểm tra kiểu dữ liệu và tái sử dụng các thành phần như bảng, modal, toast, phân trang. Các trang được tổ chức theo vai trò: người học, giảng viên và quản trị viên. Giao diện ưu tiên tiếng Việt, có trạng thái loading, empty, error và responsive.

### 1.4.2. Rust, Axum và Tokio

Rust được chọn cho backend vì hiệu năng, an toàn bộ nhớ và khả năng xử lý đồng thời tốt. Axum là web framework nhẹ, hỗ trợ extractor, middleware và routing kiểu composable. Tokio cung cấp runtime bất đồng bộ cho HTTP server, worker giao dịch và worker email. SQLx kết nối PostgreSQL, hỗ trợ truy vấn bất đồng bộ, transaction và migration.

Backend được chia theo module: auth, courses, learning, certificates, chain, mail, storage, commerce, admin, portfolio, search, badges. Mỗi module chịu trách nhiệm một nhóm endpoint và kiểm tra quyền. Các thao tác quan trọng như ghi danh, nộp bài, cấp chứng chỉ được bọc trong transaction và khóa hàng để tránh race condition.

### 1.4.3. PostgreSQL và thiết kế dữ liệu

PostgreSQL là hệ quản trị cơ sở dữ liệu quan hệ mạnh, hỗ trợ transaction ACID, JSONB, index và ràng buộc toàn vẹn. Trong hệ thống, PostgreSQL lưu tài khoản, phiên, khóa học, chương, bài học, câu hỏi, lượt thi, bài tập, chứng chỉ, hàng đợi giao dịch, thông báo, đánh giá, mã giảm giá và nhật ký audit.

Các ràng buộc quan trọng gồm unique(email), unique(course_id, position) cho bài học, unique(user_id, course_id) cho ghi danh và chứng chỉ, unique(course_id, user_id) cho đánh giá, unique(token_hash) cho phiên. Các trường trạng thái được kiểm tra bằng CHECK để tránh giá trị không hợp lệ. Migration được chạy tự động khi API khởi động, giúp môi trường phát triển và kiểm thử nhất quán.

### 1.4.4. Solidity và OpenZeppelin

Solidity là ngôn ngữ lập trình hợp đồng thông minh chạy trên EVM. Hợp đồng CertificateRegistry kế thừa ERC721 và Ownable2Step của OpenZeppelin Contracts 5.0.2, bổ sung logic issue, revoke, locked và metadata. Hợp đồng EduToken kế thừa ERC20 và ERC20Burnable, dùng cho thanh toán học phí thử nghiệm.

OpenZeppelin cung cấp các implementation đã được kiểm chứng cho ERC-721, ERC-20 và quản lý quyền. Việc kế thừa thay vì tự viết lại giảm rủi ro lỗi bảo mật. Tuy nhiên, logic khóa chuyển nhượng và metadata vẫn cần kiểm thử riêng vì đó là phần đặc thù của hệ thống.

### 1.4.5. Ethers.js, MetaMask và EIP-191

Ethers.js là thư viện JavaScript để tương tác với Ethereum. Trong frontend, ethers.js được dùng để đọc thông tin token, gửi giao dịch ERC-20 và ký thông điệp liên kết ví. MetaMask là ví EOA phổ biến, cho phép người dùng ký giao dịch và chuyển mạng Sepolia.

EIP-191 định nghĩa định dạng thông điệp có tiền tố để tránh ký nhầm một giao dịch. Trong Edu-Bchain, người học ký một thông điệp có domain, địa chỉ, chain ID, nonce và thời hạn. Backend kiểm tra chữ ký, nonce và thời hạn trước khi lưu địa chỉ. Website không bao giờ yêu cầu private key hoặc seed phrase.

### 1.4.6. S3, SMTP và các dịch vụ hạ tầng

Để hoàn thiện các chức năng vận hành, hệ thống bổ sung lưu trữ tệp trên S3 và gửi email qua SMTP. S3 lưu ảnh đại diện, ảnh bìa khóa học, tài nguyên bài học và tệp bài tập. Backend dùng presigned URL có thời hạn để tải tệp, tránh mở công khai toàn bộ bucket.

SMTP được dùng để gửi email xác minh, đặt lại mật khẩu, thông báo chứng chỉ và thông báo khóa học. Email được đưa vào bảng email_outbox và gửi bởi worker, giúp request không bị chặn khi SMTP chậm. Nếu SMTP chưa cấu hình, hệ thống ghi log và giữ email trong hàng đợi thay vì làm hỏng giao dịch nghiệp vụ.

## 1.5. Các giải pháp và nghiên cứu liên quan

Trên thế giới đã có nhiều giải pháp chứng chỉ số dựa trên Blockchain. Blockcerts sử dụng Bitcoin hoặc Ethereum để neo hash chứng chỉ, trong khi Open Badges tập trung vào chuẩn dữ liệu và khả năng hiển thị. Các nền tảng học trực tuyến lớn như Coursera, Udemy cũng cấp chứng chỉ số nhưng chủ yếu dựa vào hệ thống trung tâm.

So với các giải pháp trên, Edu-Bchain có một số điểm khác biệt:

- Tập trung vào quy trình học tập đầy đủ từ ghi danh, học bài, kiểm tra, bài tập đến cấp chứng chỉ.
- Sử dụng NFT ERC-721 khóa chuyển nhượng theo ERC-5192 thay vì chỉ lưu hash trong một registry.
- Có trang xác minh công khai đối chiếu nhiều nguồn: PostgreSQL, digest, hợp đồng, ownerOf và trạng thái locked.
- Có hàng đợi outbox lưu raw transaction, hỗ trợ phục hồi sau lỗi mạng hoặc khởi động lại.
- Bổ sung các chức năng vận hành như email, S3, 2FA và quản lý phiên.

Điểm yếu của Edu-Bchain là chưa có KMS/HSM, chưa hỗ trợ EIP-1271, chưa có cơ chế bump gas tự động và chưa kiểm thử tải quy mô lớn. Các giới hạn này được trình bày rõ trong phần đánh giá để tránh tuyên bố quá mức.

## 1.6. Kết luận chương

Chương 1 đã trình bày các khái niệm nền tảng về học trực tuyến, chứng chỉ số, Blockchain, Ethereum, token, NFT, ERC-5192 và các công nghệ sử dụng trong hệ thống. Việc kết hợp PostgreSQL, Rust, Next.js, Solidity, S3 và SMTP cho phép xây dựng một nền tảng có đủ chức năng học tập, đồng thời tạo bằng chứng on-chain cho chứng chỉ. Những giới hạn của Blockchain cũng được phân tích để đặt đúng kỳ vọng: Blockchain giúp phát hiện sửa đổi và hỗ trợ xác minh, nhưng không thay thế quy trình đánh giá và trách nhiệm của đơn vị cấp.

# CHƯƠNG 2. PHÂN TÍCH VÀ THIẾT KẾ HỆ THỐNG

## 2.1. Phân tích yêu cầu

### 2.1.1. Tác nhân và mô hình use case

Hệ thống có bốn nhóm tác nhân chính: khách chưa đăng nhập, người học, giảng viên và quản trị viên. Ngoài ra còn có các tác nhân hệ thống gồm worker giao dịch, worker email và các dịch vụ ngoài như PostgreSQL, S3, SMTP, MetaMask và mạng Sepolia. Mỗi tác nhân có quyền hạn và luồng tương tác khác nhau.

Khách có thể xem danh sách khóa học đã xuất bản, tìm kiếm, xem chi tiết khóa học và xác minh chứng chỉ công khai. Người học có thể đăng ký, ghi danh, học bài, ghi chú, bookmark, làm bài kiểm tra, nộp bài tập, liên kết ví, yêu cầu cấp chứng chỉ, đánh giá khóa học và xem sổ điểm. Giảng viên có thể tạo khóa học, soạn chương và bài học, quản lý câu hỏi, bài tập, thông báo, mã giảm giá, theo dõi học viên và đề nghị thu hồi chứng chỉ. Quản trị viên quản lý người dùng, phân quyền, duyệt khóa học, quản lý danh mục, duyệt thu hồi, cấp chứng chỉ hàng loạt, xem nhật ký và sức khỏe hệ thống.

[FIG:usecase_trim.png|Sơ đồ use case tổng quát của nền tảng Edu-Bchain]

Mô hình use case được thiết kế theo nguyên tắc phân quyền chặt: quyền được kiểm tra ở API, không chỉ ẩn nút trên giao diện. Ví dụ, một người học không thể gọi API tạo khóa học dù biết endpoint; một giảng viên không thể sửa khóa học của giảng viên khác. Các use case nhạy cảm như cấp chứng chỉ, thu hồi và duyệt khóa học có thêm kiểm tra trạng thái và ghi audit.

### 2.1.2. Yêu cầu chức năng

Các yêu cầu chức năng được nhóm theo vai trò và mức ưu tiên. Bảng 2.1 tóm tắt các nhóm chức năng chính của phiên bản hiện tại.

[TABLE:requirements]

Ngoài các chức năng cốt lõi, phiên bản mở rộng bổ sung nhiều chức năng nhằm hoàn thiện trải nghiệm học tập và vận hành:

- **Quản lý chương học:** giảng viên có thể tạo, đổi tên, sắp xếp và xóa chương khi khóa học còn ở bản nháp; bài học được gán vào chương và hiển thị theo nhóm.
- **Tài nguyên bài học:** đính kèm liên kết HTTPS hoặc tệp PDF/slide lưu trên S3; học viên tải trực tiếp từ trang bài học.
- **Ghi chú và bookmark:** người học lưu ghi chú riêng theo bài, đánh dấu bài muốn quay lại và xem tổng hợp trong trang “Ghi chú & đã lưu”.
- **Hỏi đáp khóa học:** người học đặt câu hỏi, giảng viên trả lời với nhãn “Giảng viên”, câu hỏi có thể được đánh dấu đã giải quyết.
- **Thông báo khóa học:** giảng viên gửi thông báo, hệ thống tạo notification cho học viên đã ghi danh.
- **Gợi ý khóa học:** hệ thống gợi ý dựa trên danh mục của khóa đã học, wishlist và rating.
- **Tìm kiếm toàn cục:** tìm khóa học, bài học và giảng viên trong một lần.
- **Ngân hàng câu hỏi:** câu hỏi có chủ đề, độ khó, loại câu và giải thích; hỗ trợ một đáp án, nhiều đáp án, đúng/sai.
- **Random đề và giới hạn thời gian:** mỗi lượt thi có thể chọn ngẫu nhiên số câu, đảo đáp án và tự nộp khi hết giờ.
- **Bài tập và sổ điểm:** người học nộp bài văn bản hoặc tệp, giảng viên chấm điểm và phản hồi; sổ điểm tổng hợp tiến độ, quiz, bài tập và chứng chỉ.
- **Xem lại theo từng lượt:** người học chọn một lượt thi cụ thể để xem đáp án đúng, lựa chọn của mình và giải thích.
- **Hồ sơ giảng viên và doanh thu:** trang công khai giới thiệu giảng viên; dashboard doanh thu EDU theo khóa và tháng.
- **Duyệt khóa học và danh mục:** khóa học của giảng viên chuyển sang trạng thái chờ duyệt; admin duyệt hoặc từ chối kèm lý do.
- **Mã giảm giá:** giảm theo phần trăm hoặc số EDU cố định, giới hạn lượt dùng và thời hạn; backend tính lại giá khi ghi danh.
- **Cấp chứng chỉ hàng loạt:** admin tải CSV gồm email và course_id, hệ thống kiểm tra từng dòng và trả báo cáo thành công/lỗi.
- **Xuất PDF chứng chỉ:** backend tạo PDF có QR, màu sắc và logo theo template đang active.
- **Portfolio công khai:** người học bật/tắt hồ sơ công khai, đặt slug và chia sẻ danh sách chứng chỉ/thành tích.
- **2FA và quản lý phiên:** bật TOTP, mã dự phòng, xem thiết bị đang đăng nhập, thu hồi phiên và xem lịch sử đăng nhập.
- **Email giao dịch:** xác minh email, quên mật khẩu, thông báo chấm bài, thông báo chứng chỉ và thông báo khóa học qua SMTP.
- **Lưu trữ S3:** ảnh đại diện, ảnh bìa, tài nguyên bài học và tệp bài tập; URL tải có thời hạn.
- **Thành tích:** badge cho bài học đầu tiên, quiz đầu tiên, điểm tuyệt đối, chứng chỉ đầu tiên, 5 khóa học, chuỗi 7 ngày và đánh giá đầu tiên.

### 2.1.3. Yêu cầu phi chức năng

Bảng 2.2 tóm tắt các yêu cầu phi chức năng và cách đáp ứng trong phiên bản hiện tại.

[TABLE:nonfunctional]

Các yêu cầu phi chức năng được cụ thể hóa như sau:

- **Bảo mật:** mật khẩu băm Argon2id; session token chỉ lưu hash SHA-256; cookie HttpOnly, SameSite=Lax; kiểm tra Origin cho mutation; phân quyền ở API; rate limit đăng nhập; 2FA TOTP; email token dùng một lần; presigned URL cho tệp.
- **Toàn vẹn:** transaction PostgreSQL cho các thao tác nhiều bảng; khóa hàng khi ghi danh, nộp bài, cấp chứng chỉ; unique constraint chống trùng; digest Keccak-256 cho payload chứng chỉ.
- **Khả năng phục hồi:** outbox lưu raw transaction trước khi broadcast; worker tra receipt trước khi gửi lại; email outbox retry; migration chạy tự động.
- **Hiệu năng:** truy vấn có index cho các khóa ngoại và trường tìm kiếm; phân trang cho danh sách quản trị; giới hạn 200 khóa học ở catalog; upload tối đa 25 MB.
- **Khả dụng:** giao diện tiếng Việt, trạng thái loading/empty/error, responsive, toast, modal, phân trang; hỗ trợ trình duyệt hiện đại.
- **Bảo trì:** backend chia module; migration có version; OpenAPI và tài liệu API; seed dữ liệu demo; test tự động.

### 2.1.4. Tiêu chí nghiệm thu

Các tiêu chí nghiệm thu chính gồm:

- Người học không gọi được API quản trị; giảng viên không sửa được khóa học của người khác.
- Tạo khóa học, thêm chương, bài học, câu hỏi, xuất bản và ghi danh thành công.
- Backend chấm đúng các loại câu hỏi; người học không xem được đáp án khi đang thi.
- Chưa đủ điều kiện thì yêu cầu chứng chỉ bị từ chối; đủ điều kiện thì cấp đúng một chứng chỉ.
- Ví không có quyền issuer không cấp hoặc thu hồi được; mã chứng chỉ trùng bị từ chối.
- Trang xác minh phát hiện dữ liệu bị sửa và trạng thái thu hồi.
- RPC lỗi hoặc API khởi động lại không làm mất yêu cầu hoặc cấp trùng.
- Tệp tải lên S3 có URL tạm thời; email được gửi qua SMTP; 2FA hoạt động với TOTP và mã dự phòng.
- Báo cáo, poster và slide phản ánh đúng sản phẩm và kết quả kiểm thử thực tế.

## 2.2. Kiến trúc tổng thể

### 2.2.1. Các thành phần chính

Hệ thống được thiết kế theo kiến trúc nhiều lớp, tách biệt giao diện, nghiệp vụ, dữ liệu và Blockchain. Hình 2.2 mô tả kiến trúc tổng thể sau khi bổ sung S3, SMTP và các worker.

[FIG:architecture_trim.png|Kiến trúc tổng thể của nền tảng Edu-Bchain]

Các thành phần gồm:

- **Trình duyệt:** chạy Next.js client, hiển thị giao diện và kết nối ví MetaMask khi cần ký giao dịch.
- **Next.js server:** phục vụ trang, thực hiện Route Handler /api/[...path] để proxy yêu cầu tới Rust API, giữ cookie same-origin và giới hạn đường dẫn.
- **Rust API:** xử lý nghiệp vụ, xác thực, phân quyền, truy vấn PostgreSQL, tạo job Blockchain, gửi email và tạo presigned URL S3.
- **PostgreSQL:** nguồn dữ liệu chính cho tài khoản, khóa học, câu hỏi, bài tập, chứng chỉ, hàng đợi, thông báo và audit.
- **S3:** lưu tệp nhị phân; bucket private, truy cập qua presigned URL.
- **SMTP:** gửi email giao dịch; worker đọc bảng email_outbox và retry khi lỗi.
- **Outbox worker:** lấy job trong blockchain_jobs, kiểm tra chain, ký giao dịch, lưu raw transaction và gửi lên Sepolia.
- **Chain scanner:** tiến trình read-only quét `eth_getLogs`, lưu `chain_events`, đối soát trạng thái chứng chỉ và phát sự kiện realtime; không giữ private key và không thay thế outbox worker.
- **Realtime gateway:** WebSocket `/ws` xác thực bằng cookie, nhận `LISTEN/NOTIFY` từ PostgreSQL và đẩy notification/chain event tới trình duyệt.
- **Ethereum Sepolia:** mạng đích duy nhất, chứa CertificateRegistry và EduToken.
- **MetaMask:** ví EOA của người học hoặc giảng viên, dùng để ký thông điệp liên kết ví và gửi giao dịch EDU.

### 2.2.2. Lý do lựa chọn kiến trúc

Việc tách Next.js server và Rust API mang lại một số lợi ích. Thứ nhất, frontend không cần biết địa chỉ API thật; biến API_URL chỉ tồn tại ở server. Thứ hai, cookie HttpOnly được giữ trong cùng origin, giảm rủi ro CORS và XSS đánh cắp token. Thứ ba, backend Rust có thể tập trung vào nghiệp vụ và bảo mật, không bị ràng buộc bởi mô hình serverless của Next.js.

PostgreSQL được chọn thay vì NoSQL vì dữ liệu có quan hệ chặt: người học thuộc khóa học, bài học thuộc chương, câu hỏi thuộc khóa, chứng chỉ thuộc người học và khóa. Các ràng buộc unique và khóa hàng giúp xử lý race condition khi nhiều yêu cầu đồng thời. JSONB được dùng cho snapshot câu hỏi và metadata linh hoạt, nhưng các trường nghiệp vụ chính vẫn là cột có kiểu rõ ràng.

Blockchain chỉ được dùng cho phần cần bằng chứng công khai. Nội dung khóa học, câu hỏi, đáp án, điểm chi tiết và thông tin cá nhân không đưa lên chuỗi. Cách phân tách này giảm chi phí gas, bảo vệ quyền riêng tư và tránh phụ thuộc vào khả năng lưu trữ của Blockchain.

### 2.2.3. Sơ đồ triển khai

Trong môi trường phát triển, các dịch vụ chạy trên cùng máy: Next.js ở cổng 3000, Rust API ở cổng 8080, PostgreSQL ở 5432, MinIO ở 9000 và Mailpit ở 1025/8025. Trong môi trường thử nghiệm, API và frontend có thể chạy bằng Docker Compose; S3 và SMTP có thể thay bằng dịch vụ thật.

[FIG:deployment_trim.png|Sơ đồ triển khai môi trường phát triển và mạng Sepolia]

## 2.3. Thiết kế dữ liệu

### 2.3.1. Mô hình dữ liệu lõi

Cơ sở dữ liệu gồm các nhóm bảng chính: tài khoản và phiên, khóa học và nội dung, ghi danh và tiến độ, kiểm tra và bài tập, chứng chỉ và Blockchain, thương mại và khuyến mãi, thông báo và audit, lưu trữ và email. Hình 2.4 mô tả ERD lõi.

[FIG:erd_core_trim.png|ERD các thực thể lõi: người dùng, khóa học, ghi danh, chứng chỉ và thanh toán]

Các bảng lõi gồm:

- **users:** tài khoản, email, tên, role, trạng thái, email_verified, bio, headline, avatar_key, public_slug, portfolio_public, totp_enabled.
- **sessions:** phiên đăng nhập, token_hash, user_id, hạn, user_agent, ip, last_seen.
- **courses:** khóa học, giảng viên, mô tả, danh mục, cấp độ, trạng thái duyệt, giá, cấu hình quiz, cover_key.
- **course_sections:** chương học, thứ tự trong khóa.
- **lessons:** bài học, nội dung, video_url, position, section_id.
- **lesson_resources:** tài nguyên đính kèm, URL hoặc object_key S3.
- **enrollments:** ghi danh duy nhất theo người học/khóa.
- **lesson_progress:** đánh dấu hoàn thành bài.
- **lesson_notes, lesson_bookmarks:** ghi chú và bookmark cá nhân.
- **certificates:** chứng chỉ, payload, digest, chain_key, trạng thái, tx_hash, recipient_address.
- **blockchain_jobs:** hàng đợi job issue/revoke, raw_tx, state, attempts.
- **course_reviews, course_wishlist:** đánh giá và yêu thích.
- **course_payments, coupons, coupon_redemptions:** thanh toán và khuyến mãi.
- **notifications, audit_logs, email_outbox:** thông báo, nhật ký và email.

### 2.3.2. Mô hình dữ liệu kiểm tra và bài tập

Hình 2.5 mô tả các thực thể phục vụ kiểm tra, bài tập, hỏi đáp và thành tích.

[FIG:erd_assessment_trim.png|ERD nhóm kiểm tra, bài tập, hỏi đáp và thành tích]

Các bảng chính:

- **questions:** prompt, options JSONB, correct_indices JSONB, type, difficulty, topic, explanation.
- **quiz_attempt_sessions:** phiên thi đang hoạt động, question_ids, option_orders, expires_at.
- **quiz_attempts:** kết quả từng lượt, snapshot JSONB, score, passed, session_id, time_spent.
- **assignments:** bài tập, mô tả, hạn nộp, max_score, allow_file.
- **assignment_submissions:** bài nộp, content, file_key, score, feedback, status.
- **course_discussions, discussion_answers:** hỏi đáp và trả lời.
- **course_announcements:** thông báo khóa học.
- **user_badges:** thành tích người học.

### 2.3.3. Ràng buộc và chỉ mục

Các ràng buộc quan trọng được đặt ở tầng cơ sở dữ liệu để bảo vệ tính toàn vẹn:

- `UNIQUE(users.email)` ngăn trùng tài khoản.
- `UNIQUE(courses.id, course_sections.position)` và `UNIQUE(courses.id, lessons.position)` giữ thứ tự nội dung.
- `UNIQUE(enrollments.user_id, enrollments.course_id)` chống ghi danh trùng.
- `UNIQUE(certificates.user_id, certificates.course_id)` chống cấp chứng chỉ trùng.
- `UNIQUE(certificates.chain_key)` bảo đảm mã on-chain duy nhất.
- `UNIQUE(course_reviews.course_id, course_reviews.user_id)` mỗi người một đánh giá.
- `UNIQUE(coupon_redemptions.coupon_id, coupon_redemptions.user_id)` chống dùng mã nhiều lần.
- `UNIQUE(quiz_attempt_sessions.user_id, quiz_attempt_sessions.course_id) WHERE status='active'` chống tạo nhiều phiên thi song song.
- `UNIQUE(assignment_submissions.assignment_id, assignment_submissions.user_id)` mỗi người một bài nộp, nộp lại là cập nhật.

Các chỉ mục được thêm cho khóa ngoại, trường tìm kiếm và truy vấn theo thời gian. Các danh sách quản trị dùng phân trang để tránh tải toàn bộ dữ liệu. Các truy vấn tổng hợp dùng subquery có kiểm soát thay vì join nhiều bảng gây nhân dòng.

### 2.3.4. Vòng đời dữ liệu

Dữ liệu học tập được giữ trong PostgreSQL theo vòng đời:

1. Giảng viên tạo khóa học ở trạng thái draft, thêm chương, bài học, câu hỏi.
2. Giảng viên gửi duyệt; admin duyệt và xuất bản.
3. Người học ghi danh; enrollment được tạo, tiến độ bắt đầu.
4. Người học hoàn thành bài, làm quiz, nộp bài tập.
5. Khi đủ điều kiện, người học yêu cầu chứng chỉ; certificate và job được tạo.
6. Worker gửi giao dịch; trạng thái chuyển queued → submitted → confirmed.
7. Nếu cần thu hồi, trạng thái chuyển revocation_pending → revoked.
8. Audit log ghi lại các thao tác quan trọng; email thông báo được gửi.

Dữ liệu trên chuỗi chỉ gồm digest, mã chứng chỉ, issuer, thời điểm, trạng thái thu hồi và địa chỉ ví nhận. Dữ liệu chi tiết vẫn nằm ngoài chuỗi và có thể được đối chiếu qua digest.

## 2.4. Thiết kế API và phân quyền

### 2.4.1. Quy ước REST

API sử dụng JSON, mã trạng thái HTTP và ID dạng UUID. Các mutation trả `{ok:true}` hoặc `{id}`; lỗi trả `{error:"thông báo tiếng Việt"}` với 400/401/403/404/409/429/503. Các danh sách quản trị trả `{items,total,page,limit}`. Request body giới hạn 256 KB cho JSON; upload có giới hạn riêng 25 MB.

Các endpoint được nhóm theo module:

[TABLE:api_groups]

### 2.4.2. Xác thực và phiên

Người dùng đăng ký bằng email, tên và mật khẩu. Mật khẩu được băm Argon2id với salt ngẫu nhiên. Sau khi đăng nhập, server tạo token ngẫu nhiên, lưu SHA-256 của token trong bảng sessions và gửi cookie `edu_session` HttpOnly, SameSite=Lax, hạn 12 giờ. Database không lưu token gốc; nếu database bị lộ, kẻ tấn công không thể dùng trực tiếp token.

Khi đổi mật khẩu, hệ thống hủy tất cả phiên cũ và cấp phiên mới. Khi admin khóa tài khoản hoặc đổi vai trò, các phiên của tài khoản đó bị hủy. Người dùng có thể xem danh sách phiên, thiết bị và thu hồi từng phiên. Lịch sử đăng nhập ghi lại thành công/thất bại, IP và user-agent nếu có.

Đăng ký mới tạo tài khoản với `email_verified=false` và gửi email xác minh. Người dùng vẫn có thể đăng nhập và xem nội dung, nhưng các thao tác nhạy cảm như ghi danh, thanh toán, yêu cầu chứng chỉ và liên kết ví yêu cầu email đã xác minh. Tài khoản demo được seed với `email_verified=true` để thuận tiện trình diễn.

### 2.4.3. Phân quyền

Hệ thống có ba vai trò: student, instructor và admin. Quyền được kiểm tra ở backend bằng các hàm `student`, `manager`, `admin` và kiểm tra sở hữu khóa học. Các quy tắc chính:

- Student chỉ quản lý dữ liệu của mình: ghi danh, tiến độ, ghi chú, bookmark, bài nộp, đánh giá, wishlist, chứng chỉ.
- Instructor quản lý khóa học do mình tạo; có thể xem học viên, chấm bài, tạo mã giảm giá, gửi thông báo và đề nghị thu hồi chứng chỉ thuộc khóa mình.
- Admin quản lý toàn bộ người dùng, khóa học, danh mục, chứng chỉ, batch, audit và cấu hình hệ thống.
- Không ai được tự nâng quyền; đăng ký công khai luôn tạo student.
- Admin không thể tự khóa hoặc tự đổi quyền của chính mình qua endpoint quản trị.
- API kiểm tra quyền trước khi trả dữ liệu; lỗi quyền trả 403, không tiết lộ sự tồn tại của tài nguyên.

### 2.4.4. Lỗi, rate limit và audit

Các lỗi nghiệp vụ được trả với thông báo tiếng Việt để người dùng hiểu. Lỗi hệ thống được log ở server, không trả chi tiết database cho client. Các endpoint đăng nhập, đăng ký, quên mật khẩu và 2FA có rate limit theo email/user trong bộ nhớ từng instance. Giới hạn này chưa phải giải pháp phân tán cho vận hành công khai, nhưng đủ cho đồ án và giảm brute force cơ bản.

Audit log ghi lại các thao tác quan trọng: đăng ký, đổi mật khẩu, cập nhật hồ sơ, tạo/sửa/xuất bản khóa học, ghi danh trả phí, cấp chứng chỉ, thu hồi, duyệt khóa học, cập nhật người dùng, upload tệp và sử dụng mã giảm giá. Admin có thể lọc theo action và xuất CSV tối đa 5000 dòng.

## 2.5. Thiết kế hợp đồng thông minh

### 2.5.1. CertificateRegistry

CertificateRegistry là hợp đồng ERC-721 kế thừa ERC721 và Ownable2Step. Hợp đồng lưu:

- `mapping(bytes32 => Certificate)` chứa digest, issuer, issuedAt, revoked.
- `mapping(uint256 => bool)` hoặc trạng thái locked cho token.
- `issuer` mapping địa chỉ được phép cấp/thu hồi.
- `tokenURI` trả metadata Base64 từ trạng thái hợp đồng.

Các hàm chính:

[TABLE:contract_functions]

Hàm `issue(bytes32 id, bytes32 digest, address recipient)` kiểm tra issuer, id/digest khác rỗng, recipient khác zero, chưa tồn tại; sau đó mint tokenId = uint256(id) và đặt trạng thái locked. Hàm `revoke(bytes32 id)` kiểm tra issuer, token tồn tại và chưa revoked; đặt revoked = true và phát MetadataUpdate. Hàm `setIssuer(address,bool)` chỉ owner gọi được. Hàm `transferOwnership` dùng cơ chế hai bước của Ownable2Step.

Hợp đồng chặn mọi chuyển nhượng bằng cách override `_update`: nếu from khác zero và to khác zero, revert. Điều này cũng vô hiệu hóa approvals. Khi thu hồi, token vẫn thuộc người học và vẫn locked; trạng thái revoked chỉ thay đổi metadata và logic xác minh.

### 2.5.2. EduToken

EduToken là ERC-20 với 18 decimals, symbol EDU. Deployer nhận 1.000.000 EDU ban đầu và có thể mint thêm cho demo. Token được dùng để thanh toán khóa học trên Sepolia. Backend xác minh giao dịch chuyển token tới treasury, kiểm tra receipt thành công, block canonical, đủ số xác nhận, đúng token, đúng payer, đúng treasury và event Transfer có giá trị tối thiểu.

Token EDU chỉ là token thử nghiệm, không có giá trị thật. Hệ thống không cam kết tỷ giá, không xử lý hoàn tiền và không lưu private key của người học. Người học cần một ít ETH Sepolia để trả gas cho giao dịch token.

### 2.5.3. Chuẩn hóa payload và digest

Payload chứng chỉ là JSON UTF-8 không có khoảng trắng, thứ tự trường cố định:

1. `version`: 2 nếu có recipient_address, 1 nếu không.
2. `certificate_id`: UUID chữ thường.
3. `learner_ref`: SHA-256 của `certificate_id:user_id`.
4. `course_id`: UUID chữ thường.
5. `course_title`: tiêu đề tại thời điểm cấp.
6. `score`: số nguyên.
7. `issued_at`: UTC chính xác giây, dạng `YYYY-MM-DDTHH:mm:ssZ`.
8. `chain_id`: 11155111.
9. `contract_address`: địa chỉ hex chữ thường.
10. `recipient_address`: địa chỉ ví nhận (chỉ version 2).

Digest = Keccak-256 của đúng các byte UTF-8 trên. Không dùng SHA3-256 NIST. Chain key = Keccak-256 của `edu-bchain:certificate:UUID`. Khi xác minh, backend dựng lại payload từ các trường đã lưu, so sánh với payload gốc và digest; đồng thời yêu cầu contract nằm trong danh sách tin cậy từ biến môi trường.

### 2.5.4. Sự kiện và lỗi

Hợp đồng phát các sự kiện:

- `CertificateIssued(bytes32 indexed id, bytes32 digest, address indexed recipient, uint64 issuedAt)`.
- `CertificateRevoked(bytes32 indexed id, address indexed issuer, uint64 revokedAt, string reason)`.
- `Locked(uint256 tokenId)` theo ERC-5192.
- `MetadataUpdate(uint256 tokenId)` khi metadata thay đổi.
- Các sự kiện chuẩn ERC-721 `Transfer`, `Approval`, `ApprovalForAll`.

Các lỗi được mô tả bằng custom error hoặc require string: không có quyền issuer, id/digest rỗng, recipient zero, chứng chỉ đã tồn tại, chứng chỉ không tồn tại, đã thu hồi, không thể chuyển nhượng. Custom error giúp giảm bytecode và gas so với chuỗi thông báo dài.

## 2.6. Thiết kế các luồng nghiệp vụ

### 2.6.1. Luồng ghi danh

Người học mở chi tiết khóa học, kiểm tra trạng thái đã xuất bản và giá. Nếu khóa miễn phí, người học gọi POST /courses/{id}/enroll; backend kiểm tra email đã xác minh, khóa đã xuất bản, chưa ghi danh, sau đó tạo enrollment trong transaction. Nếu khóa trả phí, người học phải có ví đã liên kết, nhập mã giảm giá nếu có, gửi giao dịch EDU tới treasury và gửi tx_hash cho backend. Backend xác minh giao dịch trước khi ghi enrollment và payment.

### 2.6.2. Luồng học và kiểm tra

Người học mở bài học; backend kiểm tra đã ghi danh hoặc là chủ khóa học. Nội dung bài học, tài nguyên và ghi chú được tải. Người học có thể đánh dấu hoàn thành, lưu ghi chú, bookmark. Khi hoàn thành tất cả bài, người học mở bài kiểm tra. Backend tạo phiên thi, chọn câu hỏi theo cấu hình, lưu thứ tự đáp án và hạn thời gian. Người học nộp bài; backend chấm theo snapshot, lưu kết quả và cập nhật session.

Nếu hết thời gian, frontend tự nộp; backend chấp nhận câu trả lời hiện có, câu thiếu được tính sai. Người học có tối đa 5 lượt. Sau khi đạt hoặc hết lượt, người học có thể xem lại đáp án của từng lượt. Khi còn lượt và chưa đạt, API review trả lỗi để tránh lộ đáp án.

### 2.6.3. Luồng cấp chứng chỉ

[FIG:sequence_cert_trim.png|Luồng cấp chứng chỉ NFT qua outbox worker và Sepolia]

Các bước:

1. Người học đã hoàn thành bài, đạt quiz, đáp ứng bài tập (nếu bật) và đã liên kết ví.
2. API khóa user/enrollment, kiểm tra điều kiện, kiểm tra chưa có chứng chỉ.
3. API tạo certificate với payload/digest và blockchain_job trong cùng transaction.
4. API trả về queued và tạo notification.
5. Worker lấy job, kiểm tra chain/contract/nonce/gas, ký raw transaction, lưu raw_tx và tx_hash.
6. Worker broadcast hoặc tra receipt; chờ đủ xác nhận.
7. Khi receipt thành công và block canonical, worker cập nhật confirmed và audit.
8. Người học nhận notification; trang xác minh đọc lại chain mỗi lần.

Nếu RPC lỗi, worker giữ raw transaction và retry sau 20 giây. Nếu giao dịch revert, trạng thái chuyển failed và có thể retry thủ công sau khi xác nhận nguyên nhân. Không có cơ chế bump gas tự động; giao dịch kẹt có thể chặn hàng đợi, cần xử lý vận hành.

### 2.6.4. Luồng xác minh và thu hồi

Trang xác minh nhận mã chứng chỉ, đọc dữ liệu PostgreSQL, dựng lại payload/digest, đọc hợp đồng ở latest và block đủ xác nhận. Kết quả có thể là:

- **valid:** digest khớp, chứng chỉ chưa thu hồi, ownerOf đúng ví, token locked.
- **revoked:** hợp đồng báo revoked.
- **tampered:** digest tính lại khác digest đã lưu hoặc khác on-chain.
- **pending:** giao dịch chưa đủ xác nhận.
- **unavailable:** RPC lỗi hoặc chưa cấu hình; không kết luận hợp lệ.

Thu hồi có hai con đường: admin thu hồi trực tiếp hoặc giảng viên gửi đề nghị, admin duyệt. Khi duyệt, certificate chuyển revocation_pending, job revoke được tạo; worker gửi giao dịch revoke. Sau khi confirmed, trạng thái revoked và metadata cập nhật. Token vẫn trong ví người học, vẫn locked, nhưng không còn hiệu lực.

### 2.6.5. Luồng thanh toán EDU và mã giảm giá

[FIG:sequence_payment_trim.png|Luồng áp dụng mã giảm giá và thanh toán EDU]

Người học nhập mã giảm giá; backend kiểm tra mã còn hiệu lực, đúng khóa, chưa hết lượt, người học chưa dùng và tính giá cuối. Frontend dùng ethers.js gửi giao dịch transfer(treasury, final_price) qua MetaMask. Sau khi có receipt đủ xác nhận, frontend gửi tx_hash và coupon_code cho backend. Backend xác minh lại giao dịch, khóa coupon, tăng used_count, ghi redemption, payment và enrollment trong cùng transaction.

Nếu giá cuối bằng 0, người học không cần gửi giao dịch; backend vẫn ghi coupon redemption và enrollment. Nếu giao dịch đã được dùng, hash trùng hoặc số tiền thấp hơn giá yêu cầu, backend từ chối. Các kiểm tra này bảo vệ khỏi replay và sửa giá phía client.

### 2.6.6. Luồng bài tập và S3

[FIG:sequence_assignment_trim.png|Luồng nộp bài tập qua S3 và chấm điểm]

Người học chọn tệp; frontend gửi multipart tới /api/uploads với purpose=assignment. Backend kiểm tra kích thước, loại tệp, quyền và upload lên S3 với key `assignment/{user_id}/{uuid}.{ext}`. Người học nộp bài bằng nội dung văn bản hoặc object_key. Giảng viên xem danh sách bài nộp, backend tạo presigned URL có hạn cho tệp. Giảng viên chấm điểm và để lại nhận xét; backend lưu score/feedback và gửi notification cho người học.

Tệp không được công khai vĩnh viễn; URL có hạn và chỉ được tạo sau khi kiểm tra quyền. Hệ thống chưa quét virus; đây là giới hạn cần bổ sung nếu triển khai thật.

### 2.6.7. Luồng 2FA và email

[FIG:sequence_2fa_trim.png|Luồng thiết lập và đăng nhập với 2FA TOTP]

Người dùng bật 2FA bằng cách quét QR hoặc nhập secret vào ứng dụng TOTP. Backend lưu secret mã hóa AES-256-GCM, xác nhận mã 6 số và trả 8 mã dự phòng (chỉ hiện một lần). Khi đăng nhập, nếu tài khoản bật 2FA, backend không tạo session ngay mà trả challenge_id có hạn 5 phút. Người dùng nhập mã TOTP hoặc mã dự phòng; backend kiểm tra, đánh dấu token đã dùng và tạo session.

Email giao dịch được đưa vào email_outbox trong cùng transaction với hành động khi có thể. Worker gửi qua SMTP, retry với backoff, ghi last_error. Các email gồm xác minh email, đặt lại mật khẩu, chứng chỉ được cấp/thu hồi, bài tập được chấm và thông báo khóa học. Nội dung email không chứa private key hoặc token phiên.

### 2.6.8. WSS realtime và scanner backup

Ngoài outbox worker, hệ thống có thêm hai thành phần quan sát độc lập:

- **Chain scanner** chạy như một process riêng (`edu-bchain-api scanner`), chỉ đọc RPC và database. Scanner quét `eth_getLogs` theo các topic `CertificateIssued`, `CertificateRevoked`, `Locked`, `MetadataUpdate`, `Transfer`, lưu vào `chain_events` với khóa duy nhất `(tx_hash, log_index)` và cập nhật `chain_cursor`. Khi phát hiện block hash tại cursor không còn canonical, scanner lùi 12 block, xóa event phía sau và quét lại. Scanner cũng đối soát chứng chỉ đang `queued/submitted` thành `confirmed`, hoặc `confirmed/revocation_pending` thành `revoked` nếu event on-chain đã có. Đây là cơ chế backup để DB không lệch chain khi outbox worker chết hoặc ai đó thao tác trực tiếp trên Etherscan.
- **Realtime gateway** dùng WebSocket `/ws`. Rust API mở `PgListener` cho hai kênh `edubchain_notifications` và `edubchain_events`; trigger trên bảng `notifications` và scanner phát `pg_notify`. Mỗi kết nối WebSocket được xác thực bằng cookie `edu_session`, kiểm tra `Origin`, chỉ nhận notification của chính user hoặc chain event nếu là admin/giảng viên. Client gửi `last_event_id` khi reconnect để server replay các event bị lỡ.

Caddy/Nginx phải route `/ws` trực tiếp về Rust API, không đi qua Next.js Route Handler vì proxy HTTP không xử lý WebSocket upgrade. Trong môi trường local, frontend dùng `NEXT_PUBLIC_WS_URL=ws://127.0.0.1:8080/ws`; trên production dùng `wss://<domain>/ws`.

## 2.7. Thiết kế giao diện

### 2.7.1. Sitemap theo vai trò

Giao diện được tổ chức quanh sidebar và topbar. Các trang chính:

- **Công khai:** trang chủ, khám phá khóa học, chi tiết khóa học, xác minh chứng chỉ, hồ sơ giảng viên, portfolio công khai, đăng nhập/đăng ký/quên mật khẩu/xác minh email.
- **Người học:** khóa học của tôi, lộ trình học tập, bài học, quiz, xem lại đáp án, bài tập, chứng chỉ, ghi chú, bookmark, sổ điểm, thành tích, wishlist, thông báo, hồ sơ, bảo mật.
- **Giảng viên:** quản lý đào tạo, soạn khóa học, quản lý nâng cao (chương, tài nguyên, câu hỏi, bài tập, thông báo, mã giảm giá, cài đặt quiz), phân tích, doanh thu, chứng chỉ, sức khỏe hệ thống.
- **Quản trị viên:** người dùng & nhật ký, duyệt khóa học, danh mục, thông báo hệ thống, thu hồi chứng chỉ, batch chứng chỉ.

### 2.7.2. Hệ thống thiết kế

Giao diện sử dụng bảng màu tím chủ đạo, nền sáng, card bo tròn và typography Be Vietnam Pro. Các thành phần dùng chung gồm button, badge, modal, toast, loading, empty, error, pagination, tabs, search box. Các trạng thái được thiết kế rõ:

- **Loading:** skeleton hoặc spinner.
- **Empty:** thông điệp hướng dẫn hành động tiếp theo.
- **Error:** thông báo lỗi từ API, không làm mất dữ liệu đã nhập.
- **Success:** toast ngắn, cập nhật danh sách.

Giao diện responsive với breakpoint cho sidebar, grid khóa học, bảng quản trị và form. Các thao tác nguy hiểm như thu hồi chứng chỉ, xóa chương, xóa mã giảm giá yêu cầu xác nhận hoặc có nút riêng.

Bản cập nhật UI/UX tháng 12/2026 chuẩn hóa thêm hệ thống thiết kế và khả năng tiếp cận:

- **Design token:** nền gradient nhẹ, bề mặt trắng, viền tím nhạt, bo góc 14–20 px, bóng đổ hai lớp; typography Be Vietnam Pro với cỡ chữ cơ bản 14 px và thang bậc rõ cho tiêu đề, nhãn, metadata.
- **Tương phản và khả năng đọc:** màu chữ phụ được đưa về ngưỡng WCAG AA; giá trị màu, kích thước chữ và trạng thái được kiểm tra bằng Lighthouse/axe trên các màn hình chính.
- **Điều hướng bàn phím:** skip link “Bỏ qua điều hướng”, focus ring 3 px, aria-current cho menu, đóng/mở bảng lệnh bằng Esc, trả focus về phần tử trước đó.
- **Bảng lệnh nhanh:** tổ hợp Ctrl/Cmd+K mở hộp thoại tìm kiếm hợp nhất; gõ từ khóa để tìm khóa học, bài học, giảng viên hoặc chuyển nhanh tới các trang chính. Kết quả được debounce 220 ms và hỗ trợ phím mũi tên/Enter.
- **Responsive:** kiểm tra tại 1440×900, 1180×800, 900×800, 768×820 và 390×844; sidebar chuyển thành drawer dưới 680 px, topbar rút gọn, bảng và card chuyển về một cột khi cần.
- **Chuyển động có kiểm soát:** hiệu ứng hover, float của credential và chuyển trang được giảm/tắt khi người dùng bật `prefers-reduced-motion`.

### 2.7.3. Các màn hình tiêu biểu

Các màn hình tiêu biểu gồm trang chủ với gợi ý khóa học, catalog có bộ lọc, lộ trình học tập theo lĩnh vực, bảng lệnh nhanh, chi tiết khóa học có chương và hỏi đáp, bài học có ghi chú/tài nguyên, quiz có timer và nhiều loại câu, bài tập có nộp tệp, sổ điểm, bảo mật 2FA, quản lý nâng cao, doanh thu, mã giảm giá và duyệt khóa học. Các màn hình này được trình bày trong Chương 3.

## 2.8. Bảo mật và threat model

### 2.8.1. Tài sản cần bảo vệ

Các tài sản chính gồm:

- Mật khẩu, session token, secret 2FA, private key issuer.
- Dữ liệu cá nhân: email, tên, địa chỉ ví, bài làm, ghi chú.
- Dữ liệu học tập: điểm, đáp án đúng, snapshot bài thi.
- Chứng chỉ và bằng chứng on-chain.
- Hàng đợi giao dịch và raw transaction đã ký.
- Tệp trên S3 và email trong outbox.

### 2.8.2. Biện pháp kiểm soát

Các biện pháp đã triển khai:

- Argon2id cho mật khẩu; SHA-256 cho session token; không lưu token gốc.
- Cookie HttpOnly, SameSite=Lax; kiểm tra Origin cho mutation; CORS giới hạn origin.
- Phân quyền ở API; kiểm tra sở hữu khóa học; không tin role từ client.
- Rate limit đăng nhập/đăng ký/quên mật khẩu/2FA.
- 2FA TOTP, mã dự phòng hash, challenge một lần, hạn 5 phút.
- Email verification và reset password token dùng một lần, hạn 24h/1h.
- Presigned URL S3 có hạn; kiểm tra prefix và quyền trước khi ký.
- Không đưa private key xuống frontend; không yêu cầu seed phrase.
- Digest Keccak-256 và danh sách contract tin cậy; kiểm tra ownerOf, locked, supportsInterface.
- Outbox lưu raw transaction; worker kiểm tra chain/contract/nonce trước khi ký.
- Audit log cho thao tác quan trọng; email outbox tách khỏi request.
- Scanner read-only không giữ private key; WSS kiểm tra cookie và Origin, chỉ gửi event cho đúng user/vai trò.
- Chain event có unique (tx_hash, log_index), cursor có block hash và reorg rewind 12 block.
- Validation độ dài, kiểu, URL HTTPS, kích thước tệp và loại tệp.

### 2.8.3. Mô hình mối đe dọa

[TABLE:threats]

### 2.8.4. Giới hạn bảo mật

Phiên bản hiện tại chưa có KMS/HSM, multisig, EIP-1271, khôi phục ví, 2FA bắt buộc cho admin, antivirus cho tệp, rate limit phân tán, HTTPS thật, backup tự động và giám sát 24/7. Các giới hạn này không làm sai lệch kết quả đồ án nhưng cần được nêu rõ để tránh tuyên bố quá mức. Nếu triển khai thật, cần bổ sung các lớp bảo vệ và quy trình vận hành tương ứng.

## 2.9. Kết luận chương

Chương 2 đã phân tích yêu cầu, thiết kế kiến trúc, dữ liệu, API, hợp đồng, các luồng nghiệp vụ, giao diện và bảo mật. Việc tách dữ liệu ngoài chuỗi, chỉ ghi digest on-chain, dùng outbox và kiểm tra nhiều nguồn khi xác minh giúp hệ thống vừa linh hoạt vừa có bằng chứng toàn vẹn. Các thiết kế này là cơ sở để triển khai và kiểm thử trong Chương 3.

# CHƯƠNG 3. TRIỂN KHAI, KIỂM THỬ VÀ ĐÁNH GIÁ

## 3.1. Môi trường triển khai

### 3.1.1. Cấu hình phần cứng và phần mềm

Hệ thống được phát triển trên máy macOS ARM64, sử dụng Node.js 22, Rust stable, PostgreSQL 16 và trình duyệt Chrome. Đợt kiểm thử bổ sung ngày 08/12/2026 chạy trên Windows 11, Chrome 158 và Puppeteer 24, kết nối API demo trên VPS. Các dịch vụ phụ trợ gồm MinIO cho S3, Mailpit cho SMTP và Ganache cho EVM cục bộ. Mạng đích công khai là Ethereum Sepolia với chain ID 11155111.

[TABLE:environment]

Mã nguồn được tổ chức thành bốn phần: SC (Solidity, compiler, test, deploy), BE (Rust API, worker, migrations, test), FE (Next.js App Router, giao diện tiếng Việt, proxy) và docs (hướng dẫn, API, kiến trúc, kiểm thử). Ngoài ra có scripts và Makefile để chạy local, seed dữ liệu và kiểm tra môi trường.

### 3.1.2. Cấu hình môi trường

Các biến môi trường quan trọng gồm:

- `DATABASE_URL`: kết nối PostgreSQL.
- `FRONTEND_ORIGIN`: origin được phép, mặc định http://localhost:3000.
- `SEPOLIA_RPC_URL`, `CONTRACT_ADDRESS`, `ISSUER_PRIVATE_KEY`: cấu hình ghi chứng chỉ.
- `TOKEN_ADDRESS`, `TREASURY_ADDRESS`: cấu hình thanh toán EDU.
- `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`: cấu hình lưu trữ.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_TLS`: cấu hình email.
- `APP_ENCRYPTION_KEY`: khóa 32 byte để mã hóa secret 2FA.
- `APP_BASE_URL`: URL dùng trong email và QR.

Private key và mật khẩu không được commit vào source. File `.env` nằm trong gitignore; `.env.example` chỉ chứa tên biến và giá trị mẫu. Script `check:env` kiểm tra chain/contract mà không in private key.

## 3.2. Triển khai Backend

### 3.2.1. Cấu trúc module

Backend Rust gồm các module:

- **auth:** đăng ký, đăng nhập, phiên, hồ sơ, mật khẩu, 2FA, email token, session, login history.
- **courses:** khóa học, chương, bài học, câu hỏi, publish/approval, cover.
- **learning:** ghi danh, bài học, tiến độ, quiz session, chấm điểm, review, transcript, gradebook.
- **certificates:** cấp chứng chỉ, outbox, xác minh, thu hồi, PDF, batch.
- **chain:** RPC, worker, đọc NFT, xác minh thanh toán EDU, system health.
- **storage, mail:** S3 và SMTP adapter, memory adapter cho test.
- **commerce:** coupon, revenue.
- **admin:** category, approval, system announcement, batch.
- **discussions, assignments, notes, resources, portfolio, search, badges, wallets, wishlist, reviews, notifications.**
- **seed:** tạo tài khoản và khóa học demo.

Mỗi module có handler, struct input/output và kiểm tra quyền. Các thao tác nhiều bảng dùng transaction; các thao tác có thể chạy đồng thời dùng `FOR UPDATE` hoặc unique constraint. SQLx dùng bind parameter, không nối chuỗi SQL từ input người dùng.

### 3.2.2. Migration và dữ liệu

Hệ thống có 14 migration, từ 0001_initial đến 0014_two_factor_columns. Migration được chạy tự động khi API khởi động. Các migration về sau bổ sung chương, tài nguyên, ghi chú, hỏi đáp, bài tập, coupon, template chứng chỉ, auth token, email outbox, session metadata, badges và cột 2FA.

Dữ liệu cũ được migrate theo hướng không phá vỡ: khóa học đã published được đánh dấu approved; bài học cũ được gán vào chương mặc định; câu hỏi một đáp án được thêm `correct_indices`; user cũ được đánh dấu email_verified. Seed tạo tài khoản admin, teacher, student, ba khóa học cơ bản và bốn khóa học rich 12 bài.

### 3.2.3. Worker giao dịch

Worker giao dịch chạy nền trong API, giữ advisory lock trên một connection riêng để tránh hai instance ký song song. Mỗi vòng, worker lấy job đầu tiên theo thứ tự, kiểm tra chain ID, bytecode hợp đồng, nonce, gas, số dư, sau đó ký raw transaction và lưu vào database trước khi broadcast. Nếu RPC timeout, worker tra receipt bằng tx_hash trước khi gửi lại; không tạo giao dịch mới.

Worker cập nhật `worker_status` mỗi vòng để trang sức khỏe hệ thống biết heartbeat. Nếu worker mất lock hoặc connection, worker dừng và log lỗi; job vẫn nằm trong database. Hệ thống chưa tự bump gas hoặc thay nonce; giao dịch kẹt cần xử lý vận hành.

### 3.2.4. Worker email

Worker email đọc bảng `email_outbox` theo trạng thái queued, gửi qua SMTP, cập nhật sent/attempts/last_error. Nếu lỗi, email được đặt lại available_at theo backoff; sau 6 lần thì failed. Nếu SMTP chưa cấu hình, worker log cảnh báo và giữ email trong hàng đợi. Cách làm này tránh việc gửi email làm chậm hoặc fail giao dịch nghiệp vụ.

### 3.2.5. Lưu trữ S3

Module storage định nghĩa trait `Storage` với các hàm put/get/presign/delete. `S3Storage` dùng AWS SDK, hỗ trợ MinIO qua endpoint và force path style. `MemoryStorage` dùng cho test. Upload đi qua backend, kiểm tra purpose, kích thước, loại tệp và magic bytes với ảnh; key chứa user_id và UUID để tránh đoán.

Các purpose gồm avatar (2 MB), cover (5 MB), resource (20 MB), assignment (15 MB) và template_logo (2 MB). URL tải là presigned URL có hạn 1 giờ. Assignment file chỉ được presign sau khi kiểm tra quyền của người học/giảng viên.

## 3.3. Triển khai Frontend

### 3.3.1. App Router và proxy

Frontend dùng Next.js App Router. Mỗi trang là một server component nhỏ import screen client. Route Handler `/api/[...path]` kiểm tra path segment, chuyển tiếp cookie/content-type/origin tới Rust API, giữ Set-Cookie và trả lỗi 503 nếu API không kết nối được. Cách làm này giữ API_URL ở server và tránh CORS.

### 3.3.2. Thành phần giao diện

Các component dùng chung gồm Shell (sidebar/topbar), SessionProvider, Toast, UI (button, badge, modal, loading, empty, pagination), CommandPalette, WalletPanel, Notifications. Các screen lớn gồm home, courses, learning, pathway, manage, manage_v2, admin_v2, certificates, analytics, system, profile, social, auth.

Giao diện sử dụng tiếng Việt, font Be Vietnam Pro, màu tím chủ đạo. Các trạng thái loading/empty/error được xử lý. Các form có validation HTML và hiển thị lỗi API. Các thao tác nguy hiểm có nút riêng và thông báo xác nhận. CommandPalette là client component toàn cục, quản lý focus, khóa scroll nền, gọi `/api/search` với debounce và điều hướng bằng `router.push`.

### 3.3.3. Các trang mới

Các trang mới được bổ sung:

- `/pathway`: lộ trình học theo lĩnh vực, gợi ý bước tiếp theo, huy hiệu và chuỗi ngày học.
- `/notes`: ghi chú và bookmark.
- `/transcript`: sổ điểm, thành tích, streak.
- `/search`: tìm kiếm toàn cục.
- `/settings/security`: 2FA, phiên, lịch sử đăng nhập.
- `/instructors/[id]`: hồ sơ giảng viên.
- `/p/[slug]`: portfolio công khai.
- `/assignments/[id]`: nộp bài và chấm bài.
- `/manage/revenue`, `/manage/coupons`: doanh thu, mã giảm giá.
- `/manage/courses/[id]/advanced`: chương, tài nguyên, câu hỏi nhiều loại, bài tập, thông báo, mã giảm giá, cài đặt quiz.
- `/admin/approvals`, `/admin/categories`, `/admin/announcements`, `/admin/revocations`, `/admin/batches`.
- `/forgot-password`, `/reset-password`, `/verify-email`.

### 3.3.4. Tương tác ví và thanh toán

WalletPanel yêu cầu người học nhập địa chỉ, gọi API challenge, ký thông điệp bằng MetaMask và gửi signature. Trang chi tiết khóa học kiểm tra token info, số dư EDU, chuyển mạng Sepolia và gửi giao dịch transfer. Nếu ví chưa đúng mạng, giao diện yêu cầu chuyển mạng; nếu số dư không đủ, hiển thị lỗi rõ ràng. Private key không bao giờ rời khỏi ví.

## 3.4. Triển khai hợp đồng và Sepolia

### 3.4.1. Biên dịch và kiểm thử

Hợp đồng được biên dịch bằng solc 0.8.38, target Shanghai. Bộ test EVM cục bộ gồm 3 test chính:

- Mint, ownership, metadata, immutable proof và revocation.
- Chặn chuyển nhượng và approvals trước/sau thu hồi.
- Phân quyền issuer, recipient không hợp lệ, rollback khi mint lỗi và chuyển ownership.

Các test kiểm tra sự kiện, trạng thái locked, tokenURI, revert khi không có quyền và tính bất biến của digest. Kết quả được ghi trong `docs/KIEM_THU.md` và tổng hợp ở Bảng 3.4.

### 3.4.2. Triển khai

Sau khi deploy, hợp đồng CertificateRegistry được cấu hình địa chỉ trong BE/.env. Ví issuer được cấp quyền bằng constructor hoặc setIssuer. Token EDU được deploy riêng, treasury được cấu hình trong BE. Các giao dịch thử nghiệm được thực hiện trên Sepolia và ghi lại transaction hash.

Registry hiện tại: `0xf5Be3bb63c113c0976d05A82CE4D6Fa46253B7bc`. Token EDU: `0xf2eCf86615F48799165282f94A919EC3c378e6Aa`. Các giao dịch mint/revoke/thanh toán tiêu biểu được liệt kê trong Bảng 3.6.

### 3.4.3. Kiểm tra môi trường

Script `check:env` kiểm tra chain ID, địa chỉ contract, bytecode, quyền issuer, số dư ví và token mà không in private key. Trang `/manage/system` hiển thị chain, block, contract, owner, issuer, balance, nonce, worker heartbeat và job queue. Đây là công cụ cần thiết trước khi demo để tránh gửi giao dịch sai mạng hoặc thiếu gas.

## 3.5. Kết quả chức năng

### 3.5.1. Trang chủ và khám phá khóa học

Trang chủ hiển thị lời chào, thống kê công khai, khóa học đang học, khóa học nổi bật, gợi ý cá nhân hóa và banner xác minh. Tại thời điểm kiểm thử 08/12/2026, dữ liệu công khai gồm 9 khóa học, 81 bài học, 16 học viên ghi danh và 3 chứng chỉ. Catalog có tìm kiếm, lọc danh mục, cấp độ, sắp xếp và card khóa học có rating, số bài, số học viên, giá; các danh mục trải từ Blockchain, Lập trình, Web3, Bảo mật đến Thiết kế, Dữ liệu, AI và Kỹ năng.

[FIG:01-home.jpg|Trang chủ dành cho người học sau khi đăng nhập]

[FIG:02-catalog.jpg|Trang khám phá khóa học với bộ lọc và tìm kiếm]

### 3.5.2. Chi tiết khóa học và chương học

Trang chi tiết hiển thị mô tả, giảng viên, số bài, ngưỡng đạt, rating, chương học, bài học, bài kiểm tra, bài tập, thông báo, hỏi đáp, đánh giá và panel ghi danh. Các chương được nhóm và hiển thị tiến độ từng bài. Người học đã ghi danh thấy nút tiếp tục học, ghi chú, bookmark và yêu cầu chứng chỉ.

[FIG:03-course-detail.jpg|Chi tiết khóa học có chương, bài học và panel ghi danh]

### 3.5.3. Bài kiểm tra nhiều loại câu hỏi

Bài kiểm tra hiển thị số câu, số đã trả lời, đồng hồ đếm ngược, loại câu và độ khó. Câu một đáp án dùng radio, câu nhiều đáp án dùng checkbox, câu đúng/sai dùng hai lựa chọn. Khi hết giờ, frontend tự nộp; backend chấp nhận câu trả lời hiện có và tính câu thiếu là sai.

[FIG:04-quiz.jpg|Bài kiểm tra có timer, câu nhiều đáp án và thông tin độ khó]

Kết quả được chấm ở backend, lưu snapshot và hiển thị điểm, trạng thái đạt, số lượt còn lại. Người học có thể xem lại đáp án của từng lượt sau khi đạt hoặc hết lượt.

### 3.5.4. Bài tập và chấm điểm

Trang bài tập hiển thị đề bài, hạn nộp, điểm tối đa, bài đã nộp, điểm và nhận xét. Người học có thể nhập nội dung hoặc tải tệp lên S3. Giảng viên xem danh sách bài nộp, mở tệp qua presigned URL và chấm điểm.

[FIG:05-assignment.jpg|Trang bài tập đã được chấm điểm và phản hồi]

### 3.5.5. Ghi chú, bookmark và sổ điểm

Trang ghi chú tổng hợp note theo khóa/bài; bookmark hiển thị bài đã lưu và trạng thái hoàn thành. Sổ điểm hiển thị tiến độ, điểm quiz tốt nhất, bài tập đã chấm, điểm trung bình bài tập, trạng thái chứng chỉ, streak và badge.

[FIG:06-notes.jpg|Trang ghi chú và bài học đã lưu]

[FIG:07-transcript.jpg|Sổ điểm, tiến độ và thành tích của người học]

### 3.5.6. Hỏi đáp và thông báo khóa học

Người học đặt câu hỏi; giảng viên trả lời với nhãn “Giảng viên”; câu hỏi có thể đánh dấu đã giải quyết. Thông báo khóa học được gửi tới học viên đã ghi danh và tạo notification. Giao diện hiển thị thread, số trả lời và trạng thái.

[FIG:10-qa.jpg|Thread hỏi đáp có câu trả lời của giảng viên]

### 3.5.7. Bảo mật tài khoản và 2FA

Trang bảo mật cho phép bật 2FA bằng QR, nhập mã 6 số, nhận mã dự phòng, xem phiên đăng nhập và lịch sử đăng nhập. Người dùng có thể thu hồi phiên khác. Khi đăng nhập, tài khoản bật 2FA nhận challenge và phải nhập mã TOTP hoặc mã dự phòng.

[FIG:08-2fa.jpg|Thiết lập 2FA bằng QR và quản lý phiên đăng nhập]

### 3.5.8. Hồ sơ giảng viên và portfolio

Trang giảng viên công khai hiển thị avatar, headline, bio, số khóa, số học viên, số chứng chỉ và danh sách khóa học. Portfolio công khai hiển thị chứng chỉ đã nhận, trạng thái, thành tích và liên kết xác minh. Người học có thể bật/tắt portfolio và đặt slug.

[FIG:09-instructor.jpg|Hồ sơ công khai của giảng viên]

### 3.5.9. PDF chứng chỉ

Backend tạo PDF chứng chỉ A4 ngang bằng printpdf, nhúng font Noto Sans, màu sắc template, tên người học, khóa học, điểm, ngày cấp, mã chứng chỉ, ví nhận, token và QR xác minh. QR được vẽ trực tiếp trong PDF, không phụ thuộc dịch vụ ngoài.

[FIG:11-certificate.jpg|Chứng chỉ PDF có QR và thông tin xác minh]

### 3.5.10. Mã giảm giá, duyệt khóa học và quản trị

Giảng viên tạo mã giảm giá theo khóa hoặc toàn hệ thống; admin tạo mã toàn hệ thống. Khóa học của giảng viên chuyển sang chờ duyệt; admin duyệt hoặc từ chối kèm ghi chú. Trang quản trị hiển thị danh sách chờ duyệt, danh mục, thông báo hệ thống, đề nghị thu hồi và batch chứng chỉ.

[FIG:12-coupons.jpg|Quản lý mã giảm giá của giảng viên]

[FIG:13-approvals.jpg|Admin duyệt khóa học chờ xuất bản]

### 3.5.11. Các màn hình quản trị và vận hành

Các màn hình hiện có được giữ và cập nhật:

[FIG:manage-dashboard-2026-11-23.jpg|Dashboard quản lý đào tạo của giảng viên]

[FIG:course-editor-12-lessons-2026-11-23.jpg|Trình soạn khóa học với 12 bài học]

[FIG:analytics-2026-11-23.jpg|Phân tích đào tạo: khóa học, học viên, tỷ lệ đạt]

[FIG:system-health-2026-11-23.jpg|Sức khỏe hệ thống: chain, contract, issuer, worker, queue]

[FIG:14-scanner.jpg|Card scanner backup: block đã quét, event on-chain, heartbeat và feed event]

[FIG:certificates-demo-2026-11-23.jpg|Danh sách chứng chỉ và trạng thái giao dịch]

### 3.5.12. Xác minh công khai

Trang xác minh hiển thị trạng thái valid/revoked/tampered/pending, digest, payload, tx hash, block, owner, locked và NFT metadata. Người dùng có thể nhập mã chứng chỉ hoặc quét QR. Kết quả revoked hiển thị lý do và trạng thái không hiệu lực.

[FIG:verify-valid-2026-11-23.jpg|Xác minh chứng chỉ hợp lệ]

[FIG:verify-revoked-2026-11-23.jpg|Xác minh chứng chỉ đã thu hồi]

### 3.5.13. Thanh toán EDU và NFT trên Sepolia

Trang khóa học trả phí hiển thị giá EDU, số dư, nút mua và trạng thái giao dịch. Sau khi thanh toán, người học được ghi danh và có thể yêu cầu chứng chỉ NFT. Giao dịch mint/revoke được xác nhận trên Sepolia và hiển thị trên Etherscan.

[FIG:paid-course-2026-11-23.jpg|Thanh toán khóa học bằng token EDU]

[FIG:sepolia-nft.jpg|Chứng chỉ NFT và metadata trên Sepolia]

### 3.5.14. Lộ trình học tập và bảng lệnh nhanh

Trang `/pathway` là bổ sung mới cho trải nghiệm người học, tổng hợp dữ liệu từ các API `/courses`, `/my/learning`, `/my/streak`, `/my/badges` và `/courses/recommended` để tạo một bản đồ học tập cá nhân hóa thay vì chỉ liệt kê khóa học.

- **Tổng quan cá nhân:** hiển thị số khóa đã hoàn thành, số khóa đang theo học, chuỗi ngày học hiện tại và số huy hiệu đã đạt. Với khách chưa đăng nhập, các chỉ số này hiển thị dấu “—” kèm lời mời đăng nhập.
- **Bước tiếp theo:** ưu tiên khóa đang học dở, sau đó đến khóa được gợi ý theo lịch sử/wishlist, cuối cùng là khóa đầu tiên chưa hoàn thành. Card gợi ý hiển thị tiến độ bài học, cấp độ, đánh giá và nút học tiếp.
- **Bản đồ kiến thức:** nhóm khóa học theo danh mục, sắp xếp theo cấp độ Cơ bản → Trung cấp → Nâng cao. Mỗi bước có trạng thái Hoàn thành/Đang học/Đã ghi danh/Bắt đầu; vòng tròn tiến độ của danh mục được tính theo tỷ lệ bài học đã hoàn thành, không chỉ theo số khóa đã đạt.
- **Huy hiệu và chuỗi ngày học:** hiển thị 7 huy hiệu hiện có, phân biệt đã đạt/chưa đạt, kèm chuỗi hiện tại, kỷ lục và số ngày có hoạt động.
- **Khách chưa đăng nhập:** vẫn xem được lộ trình công khai, trạng thái khóa học và danh sách khóa nền tảng; các chỉ số cá nhân được thay bằng lời mời đăng nhập.

Bảng lệnh nhanh (`CommandPalette`) mở bằng Ctrl/Cmd+K hoặc nút tìm kiếm trên topbar. Hộp thoại có ba nhóm kết quả: điều hướng, khóa học/bài học/giảng viên từ `/api/search`, và các trang tài khoản/quản lý theo vai trò. Người dùng có thể gõ từ khóa, dùng phím mũi tên để chọn, Enter để mở, Esc để đóng; focus được trả về phần tử trước khi mở và nền trang bị khóa scroll.

[FIG:15-pathway.jpg|Trang lộ trình học tập với tổng quan cá nhân và bước tiếp theo]

[FIG:16-pathway-achievements.jpg|Huy hiệu, chuỗi ngày học và tiến độ theo lĩnh vực]

[FIG:17-command-palette.jpg|Bảng lệnh nhanh tìm khóa học, bài học và giảng viên]

### 3.5.15. Đa dạng hóa dữ liệu khóa học và video bài giảng

Bộ dữ liệu demo được mở rộng bằng script `npm run seed:diverse` (idempotent, tạo qua API với tài khoản giảng viên và admin duyệt). Bốn khóa học mới bổ sung 30 bài học, 20 câu hỏi và 25 liên kết YouTube, trải đều các lĩnh vực Thiết kế, Dữ liệu, AI và Kỹ năng. Mỗi khóa có mô tả, cấp độ, ngưỡng đạt, thời lượng quiz và bộ câu hỏi riêng; một số khóa có giá token để kiểm tra luồng thương mại.

Video được chuẩn hóa qua hàm `videoEmbed`: chỉ nhận URL HTTPS, chuyển YouTube watch/short link sang `youtube-nocookie.com/embed`, hiển thị trong iframe có `loading="lazy"` và luôn có liên kết mở trực tiếp. Cách làm này tránh nhúng mã tùy ý, giảm theo dõi của bên thứ ba và vẫn cho phép bài học có nội dung video đa dạng.

Một số tài khoản demo đã ghi danh và gửi đánh giá cho các khóa mới để card hiển thị số học viên và rating thay vì trạng thái rỗng. Khóa Dữ liệu có thêm coupon 100% phục vụ kiểm thử luồng mua/ghi danh, không ảnh hưởng đến giá niêm yết 99 EDU.

[PAGEBREAK]

[TABLE:diverse_courses]

[FIG:19-learning-youtube.jpg|Bài học có video YouTube nhúng trong trang học]

## 3.6. Kiểm thử

### 3.6.1. Kiểm thử tự động

Bộ kiểm thử gồm:

- **Rust unit test:** chuẩn hóa payload chứng chỉ và hàm chấm điểm.
- **Rust integration test:** 10 test với PostgreSQL thật, bao gồm auth/CSRF, learning flow, phân quyền, review/wishlist, notification, wallet signature, paid course, manager lists, v2 learning/instructor, 2FA/email/PDF.
- **Solidity test:** 3 test EVM cục bộ.
- **Chain-flow test:** API → EVM → xác minh, kiểm tra outbox, restart, digest, tamper, revoke.
- **Frontend:** typecheck và build production.
- **UI smoke test:** đăng nhập, khóa học, quiz, bài tập, ghi chú, sổ điểm, 2FA, quản trị.

[TABLE:rust_tests]

[TABLE:solidity_tests]

### 3.6.2. Kiểm thử chức năng mới

Các chức năng mới được kiểm thử theo kịch bản:

- Tạo khóa học draft, thêm hai chương, gán bài, thêm 3 loại câu hỏi, publish, admin duyệt, enroll, hoàn thành bài, quiz random/timer, nộp bài tập, chấm điểm, xem sổ điểm.
- Tạo note/bookmark, kiểm tra danh sách my notes/bookmarks.
- Tạo discussion, giảng viên trả lời, resolve; tạo announcement và kiểm tra notification.
- Tạo coupon, preview giá, kiểm tra giảm giá; kiểm tra coupon hết lượt/không đúng khóa.
- Tạo batch CSV, kiểm tra báo cáo thành công/lỗi.
- Bật 2FA, đăng nhập challenge, xác thực TOTP, tắt 2FA.
- Đăng ký email, lấy token từ Mailpit, xác minh; quên mật khẩu, reset.
- Upload avatar/resource lên MinIO local, tải qua presigned URL.
- Lưu ý: S3/MinIO và SMTP/Mailpit được kiểm thử trên môi trường local; demo VPS hiện không bật S3 nên thao tác upload cover trả 503. Các luồng PostgreSQL và Sepolia trên demo vẫn hoạt động.
- Tạo PDF chứng chỉ và kiểm tra file PDF.

[TABLE:e2e_scenarios]

### 3.6.3. Kiểm thử trên Sepolia

Các giao dịch tiêu biểu trên Sepolia được ghi lại:

[TABLE:sepolia_evidence]

Các giao dịch này chứng minh hợp đồng hoạt động trên mạng công khai, không chỉ EVM cục bộ. Tuy nhiên, đây là mạng thử nghiệm; không sử dụng tài sản thật. Khi trình diễn, cần kiểm tra lại chain ID, contract address và số dư issuer trước khi gửi giao dịch mới.

### 3.6.4. Kiểm thử giao diện

Giao diện được kiểm thử theo ba lớp: smoke test thủ công, kiểm thử bằng Chrome headless (Puppeteer) và đánh giá Lighthouse. Kịch bản tự động đăng nhập bằng tài khoản học viên thử nghiệm, đi qua 12 route chính gồm `/`, `/courses`, `/pathway`, `/learning`, `/transcript`, `/certificates`, `/wishlist`, `/notes`, `/search`, `/verify`, `/profile`, `/settings/security`; mỗi route ghi lại HTTP status, tiêu đề, số phần tử focus, aria-current, lỗi console và kích thước scroll.

Kết quả chính:

- **Desktop 1440×900:** cả 12 route trả HTTP 200, không có tràn ngang (`scrollWidth = innerWidth`), mỗi trang có đúng một mục `aria-current="page"` (sidebar hoặc topbar).
- **Vai trò giảng viên/quản trị:** 5 route quản lý đào tạo và 6 route quản trị trả HTTP 200, không tràn ngang, không có lỗi console.
- **Tablet 768×820:** trang chủ, catalog, lộ trình và sổ điểm không tràn ngang; sidebar vẫn hiển thị và topbar thu gọn vừa khung.
- **Mobile 390×844:** bốn trang trên không tràn ngang; sidebar chuyển thành drawer, nút menu mở/đóng đúng, topbar rút gọn chỉ còn breadcrumb, thông báo, avatar và đăng xuất.
- **Bàn phím:** Tab đầu tiên đưa focus tới skip link; Enter chuyển focus tới `main`; Ctrl/Cmd+K mở bảng lệnh, mũi tên di chuyển, Enter mở kết quả, Esc đóng và trả focus về phần tử trước đó.
- **Bảng lệnh nhanh:** tìm “solidity” trả đúng khóa Solidity và các bài học liên quan; tìm “blockchain” trả khóa học và bài học; không có kết quả hiển thị trạng thái rỗng rõ ràng.
- **Lighthouse (desktop):** trang chủ, catalog và lộ trình đạt 100/100 cho Accessibility, Best Practices và SEO; không còn lỗi `color-contrast` hay `heading-order` sau khi tinh chỉnh token màu, cỡ chữ và bổ sung heading ẩn cho danh sách khóa học.
- **Trạng thái:** loading có skeleton/spinner; empty có hướng dẫn hành động; error hiển thị notice từ API; toast xuất hiện sau thao tác thành công.
- **Chuyển động:** kiểm tra `prefers-reduced-motion`; animation credential/floating tag và transition card được tắt khi người dùng yêu cầu giảm chuyển động.

[PAGEBREAK]

[TABLE:uiux_tests]

[FIG:18-mobile-pathway.jpg|Lộ trình học tập trên mobile 390×844 với drawer và topbar rút gọn]

Các hạn chế kiểm thử giao diện: chưa kiểm thử trên Safari/Firefox, chưa chạy Lighthouse mobile với throttling mạng, chưa có automated E2E chạy trong CI. Script Puppeteer và Lighthouse hiện được chạy cục bộ; các cảnh báo 401 khi kiểm tra phiên và lỗi WebSocket khi proxy test không route `/ws` được xem là dự kiến, không phải lỗi source.

### 3.6.5. Kiểm thử luồng giao dịch theo vai trò

Ngày 08/12/2026, script `npm run test:role-tx` được chạy trên API demo và Ethereum Sepolia với hai tài khoản học viên mới. Mỗi học viên được admin xác minh email, tự tạo ví cục bộ bằng ethers, ký thông điệp liên kết ví (EIP-191) rồi ghi danh khóa “Nhập môn Blockchain”, hoàn thành 3 bài, làm quiz 100/100 và yêu cầu chứng chỉ. Private key không được gửi lên server; backend chỉ nhận địa chỉ và chữ ký.

Các bước theo vai trò:

- **Học viên A:** đăng ký → xác minh email → liên kết ví → ghi danh → hoàn thành bài → quiz 100 → yêu cầu chứng chỉ → worker mint NFT. Kết quả: `confirmed`, `onchain.revoked=false`.
- **Quản trị viên:** đăng nhập → duyệt khóa học mới → xem sức khỏe chain/worker → thu hồi trực tiếp chứng chỉ A. Kết quả: trạng thái `revoked`, `onchain.revoked=true`.
- **Học viên B:** lặp lại luồng học viên với ví mới → nhận chứng chỉ B.
- **Giảng viên:** đăng nhập → tạo/duyệt nội dung khóa học → xem gradebook → gửi đề nghị thu hồi chứng chỉ B.
- **Quản trị viên duyệt:** duyệt đề nghị thu hồi → worker gửi giao dịch revoke → chứng chỉ B chuyển `revoked`.
- **Xác minh công khai:** gọi `/verify/{id}` trước và sau thu hồi; kết quả lần lượt `valid` và `revoked`, digest khớp và `onchain.revoked` đúng.

Tổng cộng có 2 giao dịch mint và 2 giao dịch revoke được xác nhận trên Sepolia (mỗi giao dịch chờ tối thiểu 2 xác nhận). Gas thực tế của một giao dịch mint khoảng 469.152 và revoke khoảng 33.192; thời gian từ lúc gửi yêu cầu đến khi `confirmed` khoảng 2–3 phút do chờ block. Transaction hash đầy đủ được liệt kê trong Phụ lục C; bảng dưới đây tóm tắt luồng và kết quả.

[PAGEBREAK]

[TABLE:role_tx_tests]

[FIG:20-verify-revoked.jpg|Trang xác minh công khai sau khi chứng chỉ bị thu hồi]

## 3.7. Đánh giá

### 3.7.1. Ưu điểm

- Hệ thống bao phủ đầy đủ quy trình học tập từ ghi danh đến chứng chỉ.
- Kiến trúc tách lớp rõ ràng, dễ mở rộng và thay thế thành phần.
- Chứng chỉ có bằng chứng on-chain, xác minh được bằng digest, ownerOf và locked.
- Có outbox, worker, retry, audit và trang sức khỏe hệ thống.
- Nhiều chức năng nâng cao: chương, tài nguyên, ghi chú, hỏi đáp, bài tập, coupon, 2FA, S3, SMTP, PDF, portfolio, batch.
- Bảo mật cơ bản tốt: Argon2id, session hash, 2FA, email verification, presigned URL, phân quyền API.
- Có bộ test tự động và dữ liệu demo phong phú: 9 khóa học, 81 bài học, 25 video YouTube, nhiều danh mục và mức giá.
- Đã kiểm thử end-to-end đến giao dịch thật trên Sepolia cho cả ba vai trò: học viên mint chứng chỉ, quản trị viên thu hồi trực tiếp, giảng viên đề nghị thu hồi và admin duyệt.
- Trải nghiệm giao diện được chuẩn hóa: lộ trình học tập, bảng lệnh nhanh, skip link, WCAG AA, responsive tới 390 px và Lighthouse 100 cho các màn hình chính.

### 3.7.2. Hạn chế

- Chưa có KMS/HSM, multisig; private key issuer nằm trong biến môi trường.
- Chưa có bump gas/thay nonce tự động; giao dịch kẹt có thể chặn hàng đợi.
- Chưa hỗ trợ EIP-1271, ví contract, khôi phục ví.
- Chưa có antivirus cho tệp, rate limit phân tán, HTTPS thật, backup tự động.
- Chưa kiểm thử tải lớn, reorg sâu, nhiều instance worker.
- Nội dung bài học là văn bản + link video, chưa có rich text/upload video.
- Chưa có mobile app, livestream, AI chấm tự luận.
- Chưa có dark mode, i18n và PWA; kiểm thử giao diện chủ yếu trên Chrome, chưa phủ Safari/Firefox.
- Một số màn hình quản trị còn đơn giản, chưa tối ưu cho hàng nghìn bản ghi.

### 3.7.3. So sánh Web2 thông thường và Edu-Bchain

Bảng dưới đây tóm tắt khác biệt ở góc độ người dùng và người xác minh, đồng thời nêu rõ phần nào blockchain giải quyết và phần nào vẫn phụ thuộc Web2. Đây là bản mở rộng của phần 1.1.4, không phải tuyên bố rằng blockchain thay thế toàn bộ hạ tầng web.

[TABLE:comparison]

Điểm cần nhấn mạnh: Edu-Bchain vẫn là một ứng dụng Web2 đầy đủ (PostgreSQL, API, S3, SMTP, giao diện); blockchain chỉ là lớp bằng chứng cho chứng chỉ. Nếu không có bên thứ ba cần xác minh độc lập, chi phí gas và độ phức tạp vận hành của blockchain là không cần thiết.

### 3.7.4. Đánh giá kết quả so với mục tiêu

Các mục tiêu chính đều đạt ở mức đồ án:

- Giao diện ba vai trò: đạt.
- Quản lý khóa học, bài học, câu hỏi, bài tập: đạt.
- Kiểm tra, chấm điểm, lưu kết quả: đạt.
- Chứng chỉ NFT, liên kết ví, cấp/thu hồi/xác minh: đạt.
- Trang xác minh công khai, QR, PDF: đạt.
- Các chức năng nâng cao: đạt phần lớn; một số mục để hướng phát triển.
- Kiểm thử: đạt mức unit/integration/chain-flow/UI smoke, Lighthouse 100 cho các màn hình chính và E2E đến tx thật cho cả ba vai trò; chưa đạt mức tải lớn và automated E2E đầy đủ trong CI.

## 3.8. Hướng phát triển

Các hướng phát triển tiếp theo:

- **Bảo mật hạ tầng:** KMS/HSM, multisig, 2FA bắt buộc cho admin, antivirus, rate limit phân tán, HTTPS, backup, giám sát.
- **Blockchain:** bump gas/thay nonce, theo dõi reorg, EIP-1271, ví hồi phục, IPFS metadata, batch on-chain.
- **Học tập:** rich text, upload video, livestream, mobile app, AI gợi ý, AI chấm tự luận, chứng chỉ vi mô; mở rộng lộ trình thành kế hoạch tuần/tháng có nhắc lịch.
- **Vận hành:** queue dashboard, retry all, cảnh báo email/Slack, audit nâng cao, phân quyền theo phòng ban.
- **Thương mại:** revenue share, refund, subscription, coupon nâng cao, thanh toán đa token.
- **Trải nghiệm:** dark mode, i18n, PWA, A/B testing, kiểm thử đa trình duyệt và automated E2E trong CI.

## 3.9. Kết luận chương

Chương 3 đã trình bày môi trường, triển khai backend/frontend/hợp đồng, kết quả chức năng, kiểm thử và đánh giá. Hệ thống chạy được với dữ liệu thật trong PostgreSQL và Sepolia trên demo; S3/MinIO và SMTP/Mailpit được kiểm thử local. Các luồng quan trọng được kiểm thử tự động và thủ công, bao gồm 2 giao dịch mint và 2 giao dịch revoke thật cho ba vai trò. Các hạn chế được nêu rõ để định hướng phát triển tiếp theo.

# KẾT LUẬN

Đồ án đã xây dựng được nền tảng học trực tuyến Edu-Bchain với đầy đủ các thành phần từ giao diện, API, cơ sở dữ liệu, hợp đồng thông minh đến worker giao dịch và email. Hệ thống hỗ trợ ba vai trò, quản lý khóa học theo chương, kiểm tra nhiều loại câu hỏi, bài tập, ghi chú, hỏi đáp, thông báo, mã giảm giá, doanh thu và chứng chỉ NFT.

Điểm cốt lõi của đồ án là quy trình cấp và xác minh chứng chỉ có bằng chứng on-chain. Dữ liệu học tập được giữ ngoài chuỗi; chỉ digest, mã chứng chỉ, thời điểm, ví nhận và trạng thái thu hồi được ghi trên Sepolia. Trang xác minh đối chiếu nhiều nguồn và phân biệt rõ valid/revoked/tampered/pending/unavailable. Cách làm này không biến Blockchain thành giải pháp vạn năng nhưng tạo ra một lớp bằng chứng trung lập, có thể kiểm tra độc lập.

Về kỹ thuật, đồ án đã vận dụng Rust/Axum, PostgreSQL, Next.js, Solidity, OpenZeppelin, S3, SMTP và TOTP. Các biện pháp bảo mật cơ bản như Argon2id, session hash, 2FA, email verification, presigned URL, phân quyền API và audit đã được triển khai. Bộ kiểm thử gồm unit test, integration test, test hợp đồng, chain-flow và kiểm thử giao diện.

Hạn chế của đồ án nằm ở hạ tầng vận hành và quy mô: chưa có KMS/HSM, multisig, bump gas, antivirus, kiểm thử tải và automated E2E đầy đủ. Các hạn chế này không làm mất giá trị của sản phẩm học tập nhưng cần được giải quyết nếu triển khai thật.

Hướng phát triển tiếp theo là hoàn thiện bảo mật hạ tầng, mở rộng Blockchain, bổ sung AI hỗ trợ học tập, cải thiện trải nghiệm di động và xây dựng quy trình vận hành chuyên nghiệp. Em hy vọng đồ án là nền tảng để tiếp tục nghiên cứu và phát triển các giải pháp chứng chỉ số minh bạch, có thể kiểm chứng trong giáo dục.

# TÀI LIỆU THAM KHẢO

[1] S. Nakamoto, “Bitcoin: A Peer-to-Peer Electronic Cash System,” 2008. [Online]. Available: https://bitcoin.org/bitcoin.pdf

[2] V. Buterin, “Ethereum Whitepaper,” Ethereum Foundation, 2014. [Online]. Available: https://ethereum.org/en/whitepaper/

[3] Ethereum Foundation, “Ethereum Documentation,” 2026. [Online]. Available: https://ethereum.org/en/developers/docs/

[4] Ethereum Improvement Proposals, “ERC-20: Token Standard,” EIP-20. [Online]. Available: https://eips.ethereum.org/EIPS/eip-20

[5] Ethereum Improvement Proposals, “ERC-721: Non-Fungible Token Standard,” EIP-721. [Online]. Available: https://eips.ethereum.org/EIPS/eip-721

[6] Ethereum Improvement Proposals, “ERC-5192: Minimal Soulbound NFTs,” EIP-5192. [Online]. Available: https://eips.ethereum.org/EIPS/eip-5192

[7] Ethereum Improvement Proposals, “EIP-191: Signed Data Standard,” EIP-191. [Online]. Available: https://eips.ethereum.org/EIPS/eip-191

[8] OpenZeppelin, “Contracts 5.x Documentation,” 2026. [Online]. Available: https://docs.openzeppelin.com/contracts/5.x/

[9] Solidity Team, “Solidity Documentation,” 2026. [Online]. Available: https://docs.soliditylang.org/

[10] Tokio Project, “Tokio Documentation,” 2026. [Online]. Available: https://tokio.rs/

[11] Axum Contributors, “Axum Documentation,” 2026. [Online]. Available: https://docs.rs/axum/

[12] SQLx Contributors, “SQLx Documentation,” 2026. [Online]. Available: https://docs.rs/sqlx/

[13] Vercel, “Next.js Documentation,” 2026. [Online]. Available: https://nextjs.org/docs

[14] PostgreSQL Global Development Group, “PostgreSQL 16 Documentation,” 2026. [Online]. Available: https://www.postgresql.org/docs/16/

[15] OWASP Foundation, “OWASP Top 10,” 2025. [Online]. Available: https://owasp.org/www-project-top-ten/

[16] Ethereum Foundation, “Sepolia Testnet,” 2026. [Online]. Available: https://ethereum.org/en/developers/docs/networks/

[17] Blockcerts, “Blockcerts: The Open Standard for Blockchain Credentials,” 2026. [Online]. Available: https://www.blockcerts.org/

[18] IMS Global, “Open Badges Specification,” 2026. [Online]. Available: https://www.imsglobal.org/activity/digital-badges

[19] NIST, “Digital Identity Guidelines,” NIST SP 800-63-3, 2017.

[20] RFC 6238, “TOTP: Time-Based One-Time Password Algorithm,” IETF, 2011.

# PHỤ LỤC A. HƯỚNG DẪN CÀI ĐẶT VÀ CHẠY

## A.1. Yêu cầu

- Node.js 22 LTS, npm.
- Rust stable, Cargo, rustfmt.
- PostgreSQL 16+ hoặc Docker.
- Trình duyệt Chrome và MetaMask cho chức năng ví.
- Tài khoản Sepolia RPC và ví có ETH thử nếu muốn ghi chứng chỉ thật.

## A.2. Cài đặt

```bash
git clone <repo>
cd DATN
cp BE/.env.example BE/.env
cp FE/.env.example FE/.env.local
# Sửa DATABASE_URL, SEPOLIA_RPC_URL, CONTRACT_ADDRESS, ISSUER_PRIVATE_KEY
cd BE && cargo run -- seed
cargo run
```

Terminal khác:

```bash
cd FE
npm ci
npm run dev
```

Mở http://localhost:3000. Tài khoản demo:

[TABLE:demo_accounts]

## A.3. S3 và SMTP local

```bash
brew install minio minio-mc mailpit
minio server /tmp/edubchain-minio --address 127.0.0.1:9000
mc alias set local http://127.0.0.1:9000 edubchain EduBchainMinio2026
mc mb local/edubchain
mailpit -s 127.0.0.1:1025 -l 127.0.0.1:8025
```

Cấu hình BE/.env:

```env
S3_ENDPOINT=http://127.0.0.1:9000
S3_REGION=us-east-1
S3_BUCKET=edubchain
S3_ACCESS_KEY_ID=edubchain
S3_SECRET_ACCESS_KEY=EduBchainMinio2026
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_FROM=no-reply@edubchain.local
SMTP_TLS=false
APP_BASE_URL=http://localhost:3000
APP_ENCRYPTION_KEY=<32-byte-base64>
```

## A.4. Kiểm tra

```bash
cd SC && npm test && npm run compile
cd BE && cargo fmt --check && cargo test --locked
cd FE && npm run typecheck && npm run build
npm run test:chain-flow
```

# PHỤ LỤC B. DANH SÁCH API TIÊU BIỂU

[TABLE:api_list]

# PHỤ LỤC C. KẾT QUẢ KIỂM THỬ VÀ GIAO DỊCH

## C.1. Kết quả test

[TABLE:test_summary]

## C.2. Giao dịch Sepolia

[TABLE:sepolia_tx]

## C.3. Ghi chú

Các giao dịch Sepolia là dữ liệu thử nghiệm, không phải tài sản thật. Transaction hash có thể được tra cứu trên Etherscan Sepolia. Nếu mạng bị reorg sâu hoặc RPC thay đổi, cần đối soát lại theo block hash và số xác nhận.

# PHỤ LỤC D. MÃ NGUỒN TIÊU BIỂU

## D.1. Chuẩn hóa payload chứng chỉ (Rust)

```rust
pub fn canonical(c: &Certificate) -> String {
    let p = Payload {
        version: if c.recipient_address.is_some() { 2 } else { 1 },
        certificate_id: c.id.to_string(),
        learner_ref: auth::token_hash(&format!("{}:{}", c.id, c.user_id)),
        course_id: c.course_id.to_string(),
        course_title: &c.course_title,
        score: c.score,
        issued_at: c.issued_at.to_rfc3339_opts(SecondsFormat::Secs, true),
        chain_id: c.chain_id,
        contract_address: c.contract_address.to_lowercase(),
        recipient_address: c.recipient_address.clone(),
    };
    serde_json::to_string(&p).expect("serializable certificate")
}
```

## D.2. Khóa chuyển nhượng NFT (Solidity)

```solidity
function _update(address to, uint256 tokenId, address auth)
    internal override returns (address)
{
    address from = _ownerOf(tokenId);
    if (from != address(0) && to != address(0)) {
        revert Soulbound();
    }
    return super._update(to, tokenId, auth);
}
```

## D.3. Kiểm tra thanh toán EDU (Rust)

```rust
let required = U256::from(price_tokens as u64) * U256::from(10).pow(U256::from(18));
let mut matched: Option<U256> = None;
for log in receipt["logs"].as_array().into_iter().flatten() {
    if !log["address"].as_str().is_some_and(|v| v.eq_ignore_ascii_case(&s.config.token)) {
        continue;
    }
    // kiểm tra topic Transfer, from, to và value >= required
}
let amount = matched.context("No matching EDU transfer to treasury")?;
```

