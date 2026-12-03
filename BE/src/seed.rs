use serde_json::json;
use sqlx::PgPool;
use uuid::Uuid;

pub async fn run(db: &PgPool) -> anyhow::Result<()> {
    let password = std::env::var("DEMO_PASSWORD")
        .map_err(|_| anyhow::anyhow!("DEMO_PASSWORD must be set explicitly before seeding"))?;
    anyhow::ensure!(
        password.len() >= 10 && password.len() <= 128,
        "DEMO_PASSWORD requires 10–128 bytes"
    );
    let hash = crate::auth::hash_password(&password)?;
    let admin = Uuid::from_u128(1);
    let teacher = Uuid::from_u128(2);
    let student = Uuid::from_u128(3);
    let mut tx = db.begin().await?;
    for (id, email, name, role) in [
        (
            admin,
            "admin@edubchain.local",
            "Quản trị Edu-Bchain",
            "admin",
        ),
        (
            teacher,
            "teacher@edubchain.local",
            "Nguyễn Minh Anh",
            "instructor",
        ),
        (
            student,
            "student@edubchain.local",
            "Trần Hoàng Nam",
            "student",
        ),
    ] {
        sqlx::query("INSERT INTO users(id,email,name,role,password_hash,email_verified) VALUES($1,$2,$3,$4,$5,true) ON CONFLICT DO NOTHING").bind(id).bind(email).bind(name).bind(role).bind(&hash).execute(&mut *tx).await?;
    }
    sqlx::query("INSERT INTO categories(name) VALUES('Blockchain'),('Lập trình'),('Web3') ON CONFLICT DO NOTHING")
        .execute(&mut *tx)
        .await?;
    let titles = [
        (
            "Nhập môn Blockchain",
            "Hiểu cách một mạng phi tập trung lưu trữ và xác minh dữ liệu. Khám phá block, hash, cơ chế đồng thuận và ứng dụng thực tế trong giáo dục.",
            "Blockchain",
            "Cơ bản",
        ),
        (
            "Smart Contract với Solidity",
            "Từ biến và kiểu dữ liệu đến kiểm soát quyền truy cập. Tự xây dựng hợp đồng chứng chỉ và tìm hiểu các nguyên tắc kiểm thử hợp đồng.",
            "Lập trình",
            "Trung cấp",
        ),
        (
            "Phát triển ứng dụng Web3",
            "Kết nối giao diện với Ethereum, đọc dữ liệu hợp đồng, theo dõi giao dịch và thiết kế trải nghiệm xác minh chứng chỉ minh bạch.",
            "Web3",
            "Trung cấp",
        ),
    ];
    for (i, (title, desc, category, level)) in titles.iter().enumerate() {
        let cid = Uuid::from_u128(100 + i as u128);
        let created=sqlx::query("INSERT INTO courses(id,instructor_id,title,description,category,level) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING").bind(cid).bind(teacher).bind(title).bind(desc).bind(category).bind(level).execute(&mut *tx).await?.rows_affected()>0;
        if !created {
            continue;
        }
        sqlx::query("INSERT INTO course_sections(id,course_id,title,position) VALUES($1,$2,'Nội dung khóa học',1) ON CONFLICT DO NOTHING")
            .bind(Uuid::from_u128(200 + i as u128))
            .bind(cid)
            .execute(&mut *tx)
            .await?;
        let lessons: Vec<(&str, &str)> = match i {
            0 => vec![
                (
                    "Blockchain là gì?",
                    "Blockchain là một sổ cái được chia sẻ giữa các nút mạng. Các giao dịch được nhóm thành block; mỗi block tham chiếu hash của block trước. Việc thay đổi lịch sử đòi hỏi thỏa mãn các quy tắc đồng thuận của mạng.\n\nTrong Edu-Bchain, thông tin chi tiết được quản lý trong PostgreSQL. Hợp đồng trên Sepolia chỉ ghi hash của chứng chỉ. Khi xác minh, hệ thống tính lại hash và so sánh với bằng chứng trên chuỗi.\n\nBlockchain không bảo đảm dữ liệu nhập ban đầu là đúng. Quy trình cấp quyền và kiểm tra điều kiện học tập vẫn cần được bảo vệ.",
                ),
                (
                    "Hash và tính toàn vẹn dữ liệu",
                    "Hàm hash ánh xạ dữ liệu có độ dài tùy ý thành một giá trị có độ dài cố định. Cùng dữ liệu và cùng cách mã hóa sẽ cho cùng hash; thay đổi dữ liệu thường dẫn đến hash khác.\n\nEdu-Bchain dùng Keccak-256 với payload JSON có thứ tự trường và thời gian UTC được quy định rõ. Keccak-256 trong Ethereum khác SHA3-256 chuẩn NIST.\n\nChỉ công khai hash không đồng nghĩa với ẩn danh tuyệt đối. Không đưa dữ liệu nhạy cảm hoặc dữ liệu dễ đoán trực tiếp lên chuỗi.",
                ),
                (
                    "Ethereum và mạng thử nghiệm Sepolia",
                    "Ethereum thực thi Smart Contract trên máy ảo EVM. Gửi giao dịch thay đổi trạng thái cần phí gas; đọc trạng thái qua eth_call không tạo giao dịch.\n\nSepolia có chain ID 11155111 và sử dụng ETH thử nghiệm. Không sử dụng tài sản thật cho đồ án. Giao dịch có thể bị chậm, thất bại hoặc gặp tái tổ chức chuỗi.\n\nChỉ đánh dấu chứng chỉ xác nhận sau khi kiểm tra receipt thành công và đủ số block xác nhận.",
                ),
            ],
            1 => vec![
                (
                    "Cấu trúc hợp đồng Solidity",
                    "Một Smart Contract định nghĩa trạng thái và các hàm thay đổi hoặc đọc trạng thái đó. Solidity có các kiểu address, uint256, bytes32, mapping và struct.\n\nHợp đồng CertificateRegistry lưu mã chứng chỉ dưới dạng bytes32, hash dữ liệu, địa chỉ đơn vị cấp, thời gian cấp và cờ thu hồi. Dữ liệu này không thể thay thế bằng thao tác chỉnh sửa database.",
                ),
                (
                    "Phân quyền và thu hồi chứng chỉ",
                    "Không phải địa chỉ nào cũng được cấp chứng chỉ. Chủ sở hữu hợp đồng quản lý danh sách issuer. Hàm issue kiểm tra quyền trước khi ghi dữ liệu.\n\nThu hồi không xóa bằng chứng đã cấp: hợp đồng chuyển cờ revoked sang true và phát sự kiện. Người xác minh luôn phải kiểm tra cờ này.\n\nChuyển quyền sở hữu gồm hai bước để địa chỉ mới xác nhận nhận quyền.",
                ),
                (
                    "Kiểm thử hợp đồng",
                    "Kiểm thử cần bao gồm luồng thành công và trường hợp bị từ chối: ví không có quyền, cấp trùng mã, hash rỗng, thu hồi mã không tồn tại và thu hồi lặp.\n\nBộ kiểm thử của đồ án chạy trên EVM cục bộ; triển khai Sepolia là một bước riêng cần RPC và ví có ETH thử nghiệm. Kiểm thử local không chứng minh đã triển khai thành công trên Sepolia.",
                ),
            ],
            _ => vec![
                (
                    "Kết nối ứng dụng và RPC",
                    "JSON-RPC là giao diện để ứng dụng đọc block, gọi hợp đồng và gửi giao dịch đã ký. API của đồ án kiểm tra eth_chainId trước khi thao tác với mạng.\n\nGiao diện không nhận khóa riêng của đơn vị cấp. Backend ký giao dịch và lưu bản đã ký trong hàng đợi trước khi gửi để có thể phục hồi sau lỗi mạng.",
                ),
                (
                    "Vòng đời giao dịch",
                    "Giao dịch trải qua các trạng thái được tạo, ký, gửi, được đưa vào block và đủ số xác nhận. Một lần gọi RPC bị timeout không có nghĩa giao dịch thất bại.\n\nHệ thống cần tra cứu bằng transaction hash trước khi gửi lại. Gửi lại cùng raw transaction giữ nguyên hash và giúp tránh tạo một giao dịch cấp trùng.",
                ),
                (
                    "Thiết kế trang xác minh",
                    "Trang xác minh nhận mã chứng chỉ, đọc bằng chứng trên Sepolia và so sánh hash. Kết quả có thể là hợp lệ, bị sửa, đã thu hồi, đang xác nhận hoặc chưa thể kiểm tra.\n\nNếu RPC không truy cập được, phải hiển thị trạng thái chưa xác minh thay vì kết luận chứng chỉ hợp lệ. Các liên kết explorer cần gắn đúng chain ID và địa chỉ hợp đồng.",
                ),
            ],
        };
        for (position, (title, content)) in lessons.iter().enumerate() {
            sqlx::query(
                "INSERT INTO lessons(id,course_id,section_id,title,content,position) VALUES($1,$2,$3,$4,$5,$6)",
            )
            .bind(Uuid::new_v4())
            .bind(cid)
            .bind(Uuid::from_u128(200 + i as u128))
            .bind(title)
            .bind(content)
            .bind((position + 1) as i32)
            .execute(&mut *tx)
            .await?;
        }
        let qs = match i {
            0 => vec![
                (
                    "Dữ liệu nào nên được lưu trên Blockchain trong Edu-Bchain?",
                    vec![
                        "Mật khẩu học viên",
                        "Hash chứng chỉ",
                        "Toàn bộ đáp án bài thi",
                        "Email cá nhân",
                    ],
                    1,
                ),
                (
                    "Chain ID của Sepolia là bao nhiêu?",
                    vec!["1", "137", "11155111", "56"],
                    2,
                ),
                (
                    "Hash có vai trò chính nào?",
                    vec![
                        "Đối chiếu tính toàn vẹn dữ liệu",
                        "Mã hóa có thể giải mã",
                        "Bảo đảm dữ liệu đầu vào luôn đúng",
                        "Thay thế quyền truy cập",
                    ],
                    0,
                ),
            ],
            1 => vec![
                (
                    "Ai được gọi hàm issue trong CertificateRegistry?",
                    vec![
                        "Mọi người",
                        "Chỉ người học",
                        "Địa chỉ được cấp quyền issuer",
                    ],
                    2,
                ),
                (
                    "Thu hồi chứng chỉ được thực hiện như thế nào?",
                    vec![
                        "Xóa toàn bộ Blockchain",
                        "Đặt cờ revoked và phát sự kiện",
                        "Sửa hash để khớp dữ liệu mới",
                    ],
                    1,
                ),
                (
                    "Vì sao cần kiểm thử cấp trùng mã?",
                    vec![
                        "Để kiểm tra tính duy nhất của chứng chỉ",
                        "Để giảm phí gas về 0",
                        "Để cho phép sửa chứng chỉ cũ",
                    ],
                    0,
                ),
            ],
            _ => vec![
                (
                    "RPC timeout sau khi gửi giao dịch có nghĩa là gì?",
                    vec![
                        "Chắc chắn giao dịch thất bại",
                        "Cần đối chiếu transaction hash",
                        "Có thể cấp lại ngay bằng mã mới",
                    ],
                    1,
                ),
                (
                    "Khóa ký cấp chứng chỉ nên nằm ở đâu?",
                    vec![
                        "Trong mã frontend",
                        "Trong Git công khai",
                        "Trong cấu hình bảo mật phía dịch vụ",
                    ],
                    2,
                ),
                (
                    "Khi RPC không truy cập được, trang xác minh nên báo gì?",
                    vec![
                        "Chứng chỉ hợp lệ",
                        "Chứng chỉ giả",
                        "Chưa thể xác minh, hãy thử lại",
                    ],
                    2,
                ),
            ],
        };
        for (prompt, options, correct) in qs {
            sqlx::query("INSERT INTO questions(id,course_id,prompt,options,correct_index,correct_indices,type) VALUES($1,$2,$3,$4,$5,$6,'single')").bind(Uuid::new_v4()).bind(cid).bind(prompt).bind(json!(options)).bind(correct).bind(json!([correct])).execute(&mut *tx).await?;
        }
        sqlx::query("UPDATE courses SET published=true,approval_status='approved' WHERE id=$1")
            .bind(cid)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    tracing::info!(
        "Demo seed ready: admin@edubchain.local, teacher@edubchain.local, student@edubchain.local; password is DEMO_PASSWORD. Existing records were not overwritten."
    );
    Ok(())
}
