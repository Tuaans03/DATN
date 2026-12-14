-- Realistic demo catalogue: four instructors, five published courses, covers,
-- structured chapters, social-proof enrollments and Vietnamese reviews.
-- Idempotent: safe to run after `edu-bchain-api seed` as often as needed.

-- ---------- instructors ----------
INSERT INTO users (id,email,name,role,password_hash,email_verified,bio,headline,avatar_url,public_slug,portfolio_public,created_at)
SELECT '00000000-0000-0000-0000-000000000101','linh.pham@edubchain.local','Phạm Thu Linh','instructor',password_hash,true,
  'Smart contract engineer và auditor, từng làm việc với các giao thức DeFi trên EVM. Phụ trách review hợp đồng, kiểm thử fuzzing và quy trình release an toàn.',
  'Smart Contract Engineer · Auditor','https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80','pham-thu-linh',true,now()-interval '420 days'
FROM users WHERE email='teacher@edubchain.local'
ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name,role=EXCLUDED.role,email_verified=true,bio=EXCLUDED.bio,headline=EXCLUDED.headline,avatar_url=EXCLUDED.avatar_url,public_slug=EXCLUDED.public_slug,portfolio_public=true;

INSERT INTO users (id,email,name,role,password_hash,email_verified,bio,headline,avatar_url,public_slug,portfolio_public,created_at)
SELECT '00000000-0000-0000-0000-000000000102','bao.tran@edubchain.local','Trần Quốc Bảo','instructor',password_hash,true,
  'Full-stack engineer, xây dựng sản phẩm Web3 từ ví, indexer đến giao diện. Quan tâm đến trải nghiệm người dùng và độ tin cậy của giao dịch on-chain.',
  'Full-stack Engineer · Web3 Builder','https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80','tran-quoc-bao',true,now()-interval '380 days'
FROM users WHERE email='teacher@edubchain.local'
ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name,role=EXCLUDED.role,email_verified=true,bio=EXCLUDED.bio,headline=EXCLUDED.headline,avatar_url=EXCLUDED.avatar_url,public_slug=EXCLUDED.public_slug,portfolio_public=true;

INSERT INTO users (id,email,name,role,password_hash,email_verified,bio,headline,avatar_url,public_slug,portfolio_public,created_at)
SELECT '00000000-0000-0000-0000-000000000103','mai.le@edubchain.local','Lê Hoàng Mai','instructor',password_hash,true,
  'Chuyên gia bảo mật ứng dụng và cloud, làm việc với threat modeling, quản lý khóa và ứng cứu sự cố. Thường xuyên chia sẻ về bảo mật Web3 tại các cộng đồng kỹ thuật.',
  'Security Researcher · Cloud Security','https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80','le-hoang-mai',true,now()-interval '350 days'
FROM users WHERE email='teacher@edubchain.local'
ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name,role=EXCLUDED.role,email_verified=true,bio=EXCLUDED.bio,headline=EXCLUDED.headline,avatar_url=EXCLUDED.avatar_url,public_slug=EXCLUDED.public_slug,portfolio_public=true;

UPDATE users SET headline='Kỹ sư Blockchain · Giảng viên Edu-Bchain',
  bio='Hơn 8 năm phát triển backend và hạ tầng thanh toán; hiện tập trung vào Ethereum, ví và ứng dụng chứng chỉ số. Từng dẫn dắt các nhóm kỹ thuật tại VNG và một startup fintech.',
  avatar_url='https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  public_slug='nguyen-minh-anh',portfolio_public=true
WHERE email='teacher@edubchain.local';

INSERT INTO users (id,email,name,role,password_hash,email_verified,created_at)
SELECT '00000000-0000-0000-0000-000000000105','hà.nguyen@edubchain.local','Nguyễn Thu Hà','admin',password_hash,true,now()-interval '300 days'
FROM users WHERE email='admin@edubchain.local'
ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name,role='admin',email_verified=true;

-- ---------- learners used for reviews and social proof ----------
INSERT INTO users (id,email,name,role,password_hash,email_verified,created_at)
SELECT v.id::uuid,v.email,v.name,'student',s.password_hash,true,now()-(v.days::int||' days')::interval
FROM (VALUES
 ('00000000-0000-0000-0000-000000000201','ngocanh.nguyen@example.com','Nguyễn Ngọc Anh',210),
 ('00000000-0000-0000-0000-000000000202','minhtuan.do@example.com','Đỗ Minh Tuấn',195),
 ('00000000-0000-0000-0000-000000000203','haiyen.vu@example.com','Vũ Hải Yến',180),
 ('00000000-0000-0000-0000-000000000204','giabao.hoang@example.com','Hoàng Gia Bảo',165),
 ('00000000-0000-0000-0000-000000000205','duchuy.tran@example.com','Trần Đức Huy',150),
 ('00000000-0000-0000-0000-000000000206','thutrang.le@example.com','Lê Thu Trang',140),
 ('00000000-0000-0000-0000-000000000207','quockhanh.pham@example.com','Phạm Quốc Khánh',125),
 ('00000000-0000-0000-0000-000000000208','thanhha.bui@example.com','Bùi Thanh Hà',110),
 ('00000000-0000-0000-0000-000000000209','minhkhoa.ngo@example.com','Ngô Minh Khoa',95),
 ('00000000-0000-0000-0000-000000000210','thaovy.dang@example.com','Đặng Thảo Vy',80),
 ('00000000-0000-0000-0000-000000000211','anhdung.trinh@example.com','Trịnh Anh Dũng',65),
 ('00000000-0000-0000-0000-000000000212','phuongthao.mai@example.com','Mai Phương Thảo',50)
) AS v(id,email,name,days)
CROSS JOIN (SELECT password_hash FROM users WHERE email='student@edubchain.local' LIMIT 1) s
ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name,role='student',email_verified=true;

-- ---------- course presentation ----------
UPDATE courses c SET instructor_id=u.id,
  description=$desc$Khóa học nền tảng dành cho người mới: hiểu vì sao blockchain tồn tại, cách dữ liệu được xác thực, cách ví và chữ ký hoạt động, rồi đi đến smart contract, NFT và những giới hạn thực tế của công nghệ. Mỗi bài có ví dụ liên hệ với hệ thống chứng chỉ Edu-Bchain, giúp người học phân biệt rõ dữ liệu ngoài chuỗi và bằng chứng trên chuỗi.$desc$,
  cover_url='https://images.unsplash.com/photo-1639762681485-074b7f938ba0?auto=format&fit=crop&w=1600&q=80',
  price_tokens=199,quiz_question_count=5,quiz_time_limit_minutes=20,randomize_questions=true,randomize_options=true,
  pass_score=70,published=true,approval_status='approved',created_at=now()-interval '34 days'
FROM users u WHERE c.title='Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh' AND u.email='teacher@edubchain.local';

UPDATE courses c SET instructor_id=u.id,
  description=$desc$Khóa học thực hành dành cho người đã biết lập trình cơ bản: đi từ cú pháp Solidity, kiểu dữ liệu, event, modifier đến ERC-20, ERC-721, ERC-5192 và các lỗi bảo mật thường gặp. Cuối khóa, bạn tự viết và kiểm thử một hợp đồng chứng chỉ có thể thu hồi.$desc$,
  cover_url='https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=1600&q=80',
  price_tokens=149,quiz_question_count=5,quiz_time_limit_minutes=25,randomize_questions=true,randomize_options=true,
  pass_score=70,published=true,approval_status='approved',created_at=now()-interval '27 days'
FROM users u WHERE c.title='Solidity thực chiến: Viết Smart Contract an toàn' AND u.email='linh.pham@edubchain.local';

UPDATE courses c SET instructor_id=u.id,
  description=$desc$Khóa học thực hành cho lập trình viên frontend/backend: kết nối ví, đọc ghi hợp đồng, quản lý trạng thái giao dịch, xác thực bằng chữ ký, hiển thị NFT và vận hành DApp an toàn. Ví dụ xuyên suốt là một ứng dụng chứng chỉ số dùng Next.js và Sepolia.$desc$,
  cover_url='https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1600&q=80',
  price_tokens=0,quiz_question_count=5,quiz_time_limit_minutes=20,randomize_questions=true,randomize_options=true,
  pass_score=70,published=true,approval_status='approved',created_at=now()-interval '20 days'
FROM users u WHERE c.title='Xây dựng DApp với Next.js và Ethereum' AND u.email='bao.tran@edubchain.local';

UPDATE courses c SET instructor_id=u.id,
  description=$desc$Khóa học nâng cao về mô hình mối đe dọa, phishing, quản lý khóa, multisig, lỗi smart contract, oracle, bảo mật backend và quy trình ứng cứu sự cố. Phù hợp với người phát triển hoặc vận hành sản phẩm Web3 đã có kiến thức nền tảng.$desc$,
  cover_url='https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=1600&q=80',
  price_tokens=249,quiz_question_count=5,quiz_time_limit_minutes=25,randomize_questions=true,randomize_options=true,
  pass_score=70,published=true,approval_status='approved',created_at=now()-interval '13 days'
FROM users u WHERE c.title='Bảo mật Web3 và quản lý tài sản số' AND u.email='mai.le@edubchain.local';

UPDATE courses c SET instructor_id=u.id,
  description=$desc$Khóa nhập môn ngắn gọn dành cho người chưa từng dùng blockchain: sổ cái phân tán, hash, khóa công khai, giao dịch, gas và cách một chứng chỉ số được xác minh on-chain. Kết thúc khóa, bạn có thể đọc một giao dịch trên Etherscan và tự kiểm tra chứng chỉ Edu-Bchain.$desc$,
  cover_url='https://images.unsplash.com/photo-1622630998477-20aa696ecb05?auto=format&fit=crop&w=1600&q=80',
  price_tokens=0,quiz_question_count=3,quiz_time_limit_minutes=10,randomize_questions=true,randomize_options=true,
  pass_score=70,published=true,approval_status='approved',created_at=now()-interval '60 days'
FROM users u WHERE c.title='Nhập môn Blockchain' AND u.email='teacher@edubchain.local';

-- Hide the two thin legacy duplicates. They remain in the DB for old links.
UPDATE courses SET published=false,approval_status='draft'
WHERE title IN ('Smart Contract với Solidity','Phát triển ứng dụng Web3','Ứng dụng Blockchain trong giáo dục');

DELETE FROM courses
WHERE title IN ('Smart Contract với Solidity','Phát triển ứng dụng Web3') AND published=false;

UPDATE users SET active=false WHERE email='anhdung.trinh@example.com';

-- ---------- chapters ----------
INSERT INTO course_sections (id,course_id,title,position)
SELECT gen_random_uuid(),c.id,m.title,m.position
FROM (VALUES
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh',1,'Nền tảng: sổ cái và đồng thuận'),
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh',2,'Giao dịch, ví và bảo mật khóa'),
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh',3,'Ethereum và smart contract'),
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh',4,'Ứng dụng thực tế và giới hạn'),
 ('Solidity thực chiến: Viết Smart Contract an toàn',1,'Cú pháp và kiến trúc hợp đồng'),
 ('Solidity thực chiến: Viết Smart Contract an toàn',2,'Dữ liệu, event và quyền truy cập'),
 ('Solidity thực chiến: Viết Smart Contract an toàn',3,'Token và tiêu chuẩn ERC'),
 ('Solidity thực chiến: Viết Smart Contract an toàn',4,'Kiểm thử, audit và triển khai'),
 ('Xây dựng DApp với Next.js và Ethereum',1,'Kiến trúc DApp và kết nối ví'),
 ('Xây dựng DApp với Next.js và Ethereum',2,'Đọc ghi dữ liệu on-chain'),
 ('Xây dựng DApp với Next.js và Ethereum',3,'Trạng thái giao dịch và trải nghiệm người dùng'),
 ('Xây dựng DApp với Next.js và Ethereum',4,'Triển khai và vận hành'),
 ('Bảo mật Web3 và quản lý tài sản số',1,'Mô hình mối đe dọa Web3'),
 ('Bảo mật Web3 và quản lý tài sản số',2,'Quản lý khóa và ví'),
 ('Bảo mật Web3 và quản lý tài sản số',3,'Lỗ hổng smart contract'),
 ('Bảo mật Web3 và quản lý tài sản số',4,'Hạ tầng, oracle và ứng cứu sự cố')
) AS m(course_title,position,title)
JOIN courses c ON c.title=m.course_title
ON CONFLICT (course_id,position) DO UPDATE SET title=EXCLUDED.title;

UPDATE lessons l SET section_id=s.id
FROM courses c JOIN course_sections s ON s.course_id=c.id
WHERE l.course_id=c.id
  AND c.title IN ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','Solidity thực chiến: Viết Smart Contract an toàn','Xây dựng DApp với Next.js và Ethereum','Bảo mật Web3 và quản lý tài sản số')
  AND s.position = CASE WHEN l.position<=3 THEN 1 WHEN l.position<=6 THEN 2 WHEN l.position<=9 THEN 3 ELSE 4 END;

UPDATE course_sections s SET title='Kiến thức nền tảng'
FROM courses c WHERE s.course_id=c.id AND c.title='Nhập môn Blockchain' AND s.position=1;

DELETE FROM course_sections s USING courses c
WHERE s.course_id=c.id
  AND c.title IN ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','Solidity thực chiến: Viết Smart Contract an toàn','Xây dựng DApp với Next.js và Ethereum','Bảo mật Web3 và quản lý tài sản số')
  AND NOT EXISTS (SELECT 1 FROM lessons l WHERE l.section_id=s.id);

-- ---------- enrollments: varied, believable class sizes ----------
INSERT INTO enrollments (user_id,course_id,created_at)
SELECT u.id,c.id,now()-(v.days||' days')::interval
FROM (VALUES
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','ngocanh.nguyen@example.com',120),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','minhtuan.do@example.com',118),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','haiyen.vu@example.com',110),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','giabao.hoang@example.com',100),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','duchuy.tran@example.com',92),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','thutrang.le@example.com',84),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','quockhanh.pham@example.com',70),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','thanhha.bui@example.com',62),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','minhkhoa.ngo@example.com',55),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','thaovy.dang@example.com',40),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','anhdung.trinh@example.com',28),('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','phuongthao.mai@example.com',16),
 ('Solidity thực chiến: Viết Smart Contract an toàn','minhtuan.do@example.com',90),('Solidity thực chiến: Viết Smart Contract an toàn','haiyen.vu@example.com',85),('Solidity thực chiến: Viết Smart Contract an toàn','duchuy.tran@example.com',80),('Solidity thực chiến: Viết Smart Contract an toàn','thutrang.le@example.com',72),('Solidity thực chiến: Viết Smart Contract an toàn','quockhanh.pham@example.com',65),('Solidity thực chiến: Viết Smart Contract an toàn','thanhha.bui@example.com',58),('Solidity thực chiến: Viết Smart Contract an toàn','minhkhoa.ngo@example.com',44),('Solidity thực chiến: Viết Smart Contract an toàn','thaovy.dang@example.com',30),('Solidity thực chiến: Viết Smart Contract an toàn','anhdung.trinh@example.com',19),
 ('Xây dựng DApp với Next.js và Ethereum','ngocanh.nguyen@example.com',75),('Xây dựng DApp với Next.js và Ethereum','giabao.hoang@example.com',70),('Xây dựng DApp với Next.js và Ethereum','duchuy.tran@example.com',62),('Xây dựng DApp với Next.js và Ethereum','thutrang.le@example.com',55),('Xây dựng DApp với Next.js và Ethereum','quockhanh.pham@example.com',48),('Xây dựng DApp với Next.js và Ethereum','thanhha.bui@example.com',40),('Xây dựng DApp với Next.js và Ethereum','minhkhoa.ngo@example.com',33),('Xây dựng DApp với Next.js và Ethereum','thaovy.dang@example.com',25),('Xây dựng DApp với Next.js và Ethereum','anhdung.trinh@example.com',17),('Xây dựng DApp với Next.js và Ethereum','phuongthao.mai@example.com',9),
 ('Bảo mật Web3 và quản lý tài sản số','ngocanh.nguyen@example.com',60),('Bảo mật Web3 và quản lý tài sản số','minhtuan.do@example.com',55),('Bảo mật Web3 và quản lý tài sản số','haiyen.vu@example.com',50),('Bảo mật Web3 và quản lý tài sản số','duchuy.tran@example.com',42),('Bảo mật Web3 và quản lý tài sản số','thutrang.le@example.com',35),('Bảo mật Web3 và quản lý tài sản số','quockhanh.pham@example.com',24),('Bảo mật Web3 và quản lý tài sản số','thanhha.bui@example.com',12),
 ('Nhập môn Blockchain','giabao.hoang@example.com',55),('Nhập môn Blockchain','thanhha.bui@example.com',48),('Nhập môn Blockchain','minhkhoa.ngo@example.com',36),('Nhập môn Blockchain','thaovy.dang@example.com',22),('Nhập môn Blockchain','anhdung.trinh@example.com',11),('Nhập môn Blockchain','phuongthao.mai@example.com',5)
) AS v(course_title,email,days)
JOIN courses c ON c.title=v.course_title
JOIN users u ON u.email=v.email
ON CONFLICT DO NOTHING;

-- ---------- reviews ----------
INSERT INTO course_reviews (id,course_id,user_id,rating,comment,created_at,updated_at)
SELECT gen_random_uuid(),c.id,u.id,v.rating,v.comment,now()-(v.days||' days')::interval,now()
FROM (VALUES
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','ngocanh.nguyen@example.com',5,'Mình học cuối tuần, khoảng 3 buổi là xong. Phần Merkle tree và gas giải thích rất trực quan, không bị nặng toán.',18),
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','minhtuan.do@example.com',5,'Nội dung chắc, có ví dụ về chứng chỉ trên Sepolia nên dễ liên hệ với đồ án. Mong có thêm bài về rollup.',25),
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','haiyen.vu@example.com',4,'Phù hợp người mới. Video ngắn, tài liệu đọc kỹ, bài kiểm tra bám sát nội dung.',31),
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','giabao.hoang@example.com',5,'Giảng viên trả lời câu hỏi rõ ràng. Giá miễn phí nhưng chất lượng hơn nhiều khóa trả phí mình từng học.',38),
 ('Solidity thực chiến: Viết Smart Contract an toàn','duchuy.tran@example.com',5,'Bài về reentrancy và kiểm soát quyền truy cập rất thực tế. Mình đã áp dụng ngay vào contract của nhóm.',14),
 ('Solidity thực chiến: Viết Smart Contract an toàn','thutrang.le@example.com',4,'Code mẫu chạy được, phần test được giải thích từng bước. Khóa hơi nhanh ở đoạn assembly nhưng có tài liệu đọc thêm.',21),
 ('Solidity thực chiến: Viết Smart Contract an toàn','quockhanh.pham@example.com',4,'Giảng viên có kinh nghiệm audit, chia sẻ lỗi thường gặp rất sát thực tế. Đáng tiền nếu bạn nghiêm túc với smart contract.',29),
 ('Solidity thực chiến: Viết Smart Contract an toàn','ngocanh.nguyen@example.com',5,'Mình thích phần bài tập viết hợp đồng chứng chỉ và tự kiểm thử bằng Foundry. Học xong tự tin đọc code hơn nhiều.',35),
 ('Xây dựng DApp với Next.js và Ethereum','minhtuan.do@example.com',5,'Phần kết nối ví và xử lý trạng thái giao dịch rất chi tiết, đúng thứ mình cần cho dự án.',12),
 ('Xây dựng DApp với Next.js và Ethereum','haiyen.vu@example.com',4,'Mình thích cách tách server/client và xử lý lỗi khi người dùng đổi mạng. Cần biết React cơ bản trước khi học.',20),
 ('Xây dựng DApp với Next.js và Ethereum','giabao.hoang@example.com',5,'Có bài tập cuối khóa ghép toàn bộ luồng mint NFT, làm xong hiểu hơn nhiều.',27),
 ('Xây dựng DApp với Next.js và Ethereum','thutrang.le@example.com',4,'Nội dung cập nhật, dùng Next.js App Router. Phần indexer hơi ngắn nhưng đủ để bắt đầu.',34),
 ('Bảo mật Web3 và quản lý tài sản số','quockhanh.pham@example.com',5,'Phần threat model và quản lý khóa rất đáng đọc, không chỉ nói về smart contract.',9),
 ('Bảo mật Web3 và quản lý tài sản số','duchuy.tran@example.com',5,'Mình thích bài về multisig và cách ứng cứu khi ví bị compromise. Nội dung chuyên sâu, đáng học trước khi deploy.',16),
 ('Bảo mật Web3 và quản lý tài sản số','ngocanh.nguyen@example.com',4,'Hơi nặng với người mới nhưng bù lại có checklist thực hành và ví dụ về các vụ hack lớn.',23),
 ('Bảo mật Web3 và quản lý tài sản số','haiyen.vu@example.com',5,'Giảng viên giải thích các vụ hack lớn rất dễ hiểu. Mình đã áp dụng checklist vào dự án cá nhân.',30),
 ('Nhập môn Blockchain','minhtuan.do@example.com',5,'Khóa nhập môn ngắn gọn, đủ để hiểu các khái niệm trước khi học sâu.',15),
 ('Nhập môn Blockchain','thutrang.le@example.com',4,'Mình dùng khóa này để ôn phỏng vấn, phần hash và chữ ký giải thích rất rõ.',22),
 ('Nhập môn Blockchain','giabao.hoang@example.com',5,'Miễn phí, dễ tiếp cận, có chứng chỉ trên Sepolia để thử quy trình xác minh.',28)
) AS v(course_title,email,rating,comment,days)
JOIN courses c ON c.title=v.course_title
JOIN users u ON u.email=v.email
ON CONFLICT (course_id,user_id) DO UPDATE SET rating=EXCLUDED.rating,comment=EXCLUDED.comment,created_at=EXCLUDED.created_at,updated_at=now();

-- Keep aggregate counts honest for the demo.
ANALYZE courses;
ANALYZE users;

-- ---------- course announcements ----------
INSERT INTO course_announcements (id,course_id,author_id,title,body,created_at)
SELECT v.id::uuid,c.id,u.id,v.title,v.body,now()-(v.days||' days')::interval
FROM (VALUES
 ('00000000-0000-0000-0000-000000000301','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','teacher@edubchain.local','Lịch học tuần này & buổi hỏi đáp','Các bạn hoàn thành bài 1–3 trước thứ Sáu. Buổi hỏi đáp trực tuyến sẽ diễn ra lúc 20:00 thứ Bảy trên kênh của khóa học. Nhớ chuẩn bị câu hỏi về phần Merkle tree và gas.',6),
 ('00000000-0000-0000-0000-000000000302','Solidity thực chiến: Viết Smart Contract an toàn','linh.pham@edubchain.local','Cập nhật repo bài tập','Repo mẫu đã thêm bài kiểm thử Foundry cho phần ERC-721 và một hợp đồng mẫu bị lỗi reentrancy để các bạn thực hành audit. Các bạn pull bản mới trước buổi học tới.',4),
 ('00000000-0000-0000-0000-000000000303','Xây dựng DApp với Next.js và Ethereum','bao.tran@edubchain.local','Chuẩn bị môi trường cho buổi thực hành','Cài Node 22, tạo ví Sepolia và lấy ETH testnet từ faucet trước buổi học. Nếu dùng MetaMask, nhớ thêm mạng Sepolia và kiểm tra chain ID 11155111.',5),
 ('00000000-0000-0000-0000-000000000304','Bảo mật Web3 và quản lý tài sản số','mai.le@edubchain.local','Checklist trước khi deploy','Tuần này chúng ta tập trung vào multisig, quy trình ứng cứu khi ví bị compromise và checklist review trước khi deploy hợp đồng. Bài tập nhóm sẽ dùng checklist này để đánh giá một hợp đồng mẫu.',3),
 ('00000000-0000-0000-0000-000000000305','Nhập môn Blockchain','teacher@edubchain.local','Chào mừng & lộ trình khóa học','Khóa học gồm 3 bài ngắn, phù hợp để làm quen trước khi học các khóa chuyên sâu. Hoàn thành bài kiểm tra cuối khóa để nhận chứng chỉ thử nghiệm trên Sepolia.',9)
) AS v(id,course_title,email,title,body,days)
JOIN courses c ON c.title=v.course_title
JOIN users u ON u.email=v.email
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title,body=EXCLUDED.body,created_at=EXCLUDED.created_at;

-- ---------- Q&A with instructor answers ----------
INSERT INTO course_discussions (id,course_id,user_id,title,body,resolved,created_at,updated_at)
SELECT v.id::uuid,c.id,u.id,v.title,v.body,v.resolved,now()-(v.days||' days')::interval,now()
FROM (VALUES
 ('00000000-0000-0000-0000-000000000311','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','ngocanh.nguyen@example.com','Vì sao cần nhiều node thay vì một server?','Nếu chỉ một server giữ sổ cái thì vẫn có thể sửa dữ liệu. Nhiều node giúp việc xác thực không phụ thuộc một bên, đúng không ạ?',true,12),
 ('00000000-0000-0000-0000-000000000312','Solidity thực chiến: Viết Smart Contract an toàn','duchuy.tran@example.com','Khi nào dùng modifier, khi nào dùng require?','Em thấy nhiều contract dùng cả hai. Có nguyên tắc nào để chọn không, hay tùy phong cách?',true,8),
 ('00000000-0000-0000-0000-000000000313','Xây dựng DApp với Next.js và Ethereum','minhtuan.do@example.com','Xử lý khi người dùng đổi mạng trong ví','Khi user chuyển từ Sepolia sang mạng khác, app nên chặn thao tác hay tự gọi wallet_switchEthereumChain? Có cần hiển thị cảnh báo không?',true,6),
 ('00000000-0000-0000-0000-000000000314','Bảo mật Web3 và quản lý tài sản số','quockhanh.pham@example.com','Multisig 2/3 có đủ an toàn cho treasury?','Với treasury của một dự án nhỏ, 2/3 có hợp lý không hay nên dùng 3/5? Em đang cân nhắc giữa bảo mật và tốc độ xử lý.',true,4),
 ('00000000-0000-0000-0000-000000000315','Nhập môn Blockchain','thutrang.le@example.com','Chứng chỉ lưu on-chain hay off-chain?','Em thấy chứng chỉ có mã QR và dữ liệu trên Sepolia. Vậy toàn bộ nội dung chứng chỉ nằm on-chain hay chỉ hash?',true,7)
) AS v(id,course_title,email,title,body,resolved,days)
JOIN courses c ON c.title=v.course_title
JOIN users u ON u.email=v.email
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title,body=EXCLUDED.body,resolved=EXCLUDED.resolved,updated_at=now();

INSERT INTO discussion_answers (id,discussion_id,user_id,body,is_instructor,created_at)
SELECT v.id::uuid,v.discussion_id::uuid,u.id,v.body,true,now()-(v.days||' days')::interval
FROM (VALUES
 ('00000000-0000-0000-0000-000000000321','00000000-0000-0000-0000-000000000311','teacher@edubchain.local','Đúng vậy. Một server vẫn có thể bị sửa hoặc mất dữ liệu. Nhiều node độc lập giúp các bên kiểm chứng cùng một lịch sử giao dịch; càng nhiều node độc lập thì càng khó thay đổi dữ liệu mà không bị phát hiện.',10),
 ('00000000-0000-0000-0000-000000000322','00000000-0000-0000-0000-000000000312','linh.pham@edubchain.local','Modifier phù hợp để đóng gói điều kiện dùng lại ở nhiều hàm, ví dụ onlyOwner. require dùng cho kiểm tra đầu vào ngay tại hàm. Đừng lạm dụng modifier cho logic dài vì sẽ khó đọc và khó audit.',6),
 ('00000000-0000-0000-0000-000000000323','00000000-0000-0000-0000-000000000313','bao.tran@edubchain.local','Nên kiểm tra chain ID trước mỗi thao tác ghi, hiển thị cảnh báo nếu sai mạng và chỉ gọi wallet_switchEthereumChain khi người dùng chủ động bấm. Sau khi chuyển mạng, tạo lại provider và đọc lại trạng thái.',4),
 ('00000000-0000-0000-0000-000000000324','00000000-0000-0000-0000-000000000314','mai.le@edubchain.local','2/3 phù hợp cho treasury nhỏ nếu ba người giữ khóa độc lập và có quy trình thay người rõ ràng. Với treasury lớn hơn, 3/5 giảm rủi ro một người bị compromise. Điều quan trọng là test quy trình ứng cứu, không chỉ cấu hình ví.',2),
 ('00000000-0000-0000-0000-000000000325','00000000-0000-0000-0000-000000000315','teacher@edubchain.local','Dữ liệu đầy đủ được lưu off-chain để tiết kiệm chi phí; on-chain lưu hash, token ID và trạng thái thu hồi. Khi xác minh, hệ thống tính lại hash từ dữ liệu gốc rồi so với dữ liệu trên hợp đồng. Vì vậy sửa một ký tự trong chứng chỉ sẽ làm hash lệch.',3)
) AS v(id,discussion_id,email,body,days)
JOIN users u ON u.email=v.email
ON CONFLICT (id) DO UPDATE SET body=EXCLUDED.body,is_instructor=true;

-- A few instructor replies make the review section feel lived-in.
UPDATE course_reviews r SET instructor_reply='Cảm ơn em đã chia sẻ. Phần rollup sẽ được bổ sung trong bản cập nhật tới của khóa học.',replied_at=now()-interval '12 days'
FROM courses c, users u WHERE r.course_id=c.id AND r.user_id=u.id AND c.title='Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh' AND u.email='minhtuan.do@example.com';

UPDATE course_reviews r SET instructor_reply='Cảm ơn em. Nếu cần thêm ví dụ về assembly, em xem tài liệu đọc thêm ở bài 8 nhé.',replied_at=now()-interval '9 days'
FROM courses c, users u WHERE r.course_id=c.id AND r.user_id=u.id AND c.title='Solidity thực chiến: Viết Smart Contract an toàn' AND u.email='thutrang.le@example.com';

UPDATE course_reviews r SET instructor_reply='Cảm ơn em. Checklist trong bài cuối có thể dùng trực tiếp cho buổi review nội bộ.',replied_at=now()-interval '5 days'
FROM courses c, users u WHERE r.course_id=c.id AND r.user_id=u.id AND c.title='Bảo mật Web3 và quản lý tài sản số' AND u.email='haiyen.vu@example.com';


-- ---------- verified EDU payments for revenue screens ----------
INSERT INTO course_payments
 (id,user_id,course_id,tx_hash,amount_tokens,token_address,payer_address,block_number,created_at,original_price_tokens,discount_tokens)
SELECT gen_random_uuid(),u.id,c.id,
  '0x'||md5('demo-payment-'||c.title||u.email),
  c.price_tokens,'0xf2eCf86615F48799165282f94A919EC3c378e6Aa',
  '0x'||substr(md5('demo-payer-'||u.email),1,40),
  12262000+(abs(hashtext(u.email||c.title))%4000),
  now()-(v.days||' days')::interval,c.price_tokens,0
FROM (VALUES
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','ngocanh.nguyen@example.com',68),
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','minhtuan.do@example.com',54),
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','haiyen.vu@example.com',39),
 ('Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','giabao.hoang@example.com',21),
 ('Solidity thực chiến: Viết Smart Contract an toàn','duchuy.tran@example.com',47),
 ('Solidity thực chiến: Viết Smart Contract an toàn','thutrang.le@example.com',33),
 ('Solidity thực chiến: Viết Smart Contract an toàn','quockhanh.pham@example.com',18),
 ('Bảo mật Web3 và quản lý tài sản số','ngocanh.nguyen@example.com',26),
 ('Bảo mật Web3 và quản lý tài sản số','minhtuan.do@example.com',11)
) AS v(course_title,email,days)
JOIN courses c ON c.title=v.course_title
JOIN users u ON u.email=v.email
ON CONFLICT (user_id,course_id) DO NOTHING;

-- Spread and enrich the audit trail so the admin screen has a believable timeline.
UPDATE audit_logs SET created_at=now()-((id%28)||' days')::interval
WHERE created_at>now()-interval '1 day';

INSERT INTO audit_logs (actor_id,action,entity_id,details,created_at)
SELECT u.id,v.action,c.id,v.details::jsonb,now()-(v.days||' days')::interval
FROM (VALUES
 ('linh.pham@edubchain.local','course.created','Solidity thực chiến: Viết Smart Contract an toàn','{"lessons":12,"chapters":4}',31),
 ('bao.tran@edubchain.local','course.cover_updated','Xây dựng DApp với Next.js và Ethereum','{"media":"cover"}',23),
 ('mai.le@edubchain.local','course.published','Bảo mật Web3 và quản lý tài sản số','{"approval":"approved"}',12)
) AS v(email,action,course_title,details,days)
JOIN users u ON u.email=v.email
JOIN courses c ON c.title=v.course_title
WHERE NOT EXISTS (SELECT 1 FROM audit_logs a WHERE a.action=v.action AND a.entity_id=c.id);

-- ---------- quiz attempts for realistic pass-rate analytics ----------
INSERT INTO quiz_attempts (id,user_id,course_id,score,passed,snapshot,created_at,started_at,submitted_at,time_spent_seconds)
SELECT v.id::uuid,u.id,c.id,v.score,v.score>=70,'{}'::jsonb,
  now()-(v.days||' days')::interval,
  now()-(v.days||' days')::interval-interval '22 minutes',
  now()-(v.days||' days')::interval,
  900+(v.score*3)
FROM (VALUES
 ('00000000-0000-0000-0000-000000000401','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','ngocanh.nguyen@example.com',100,41),
 ('00000000-0000-0000-0000-000000000402','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','minhtuan.do@example.com',92,37),
 ('00000000-0000-0000-0000-000000000403','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','haiyen.vu@example.com',88,33),
 ('00000000-0000-0000-0000-000000000404','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','giabao.hoang@example.com',76,28),
 ('00000000-0000-0000-0000-000000000405','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','duchuy.tran@example.com',72,24),
 ('00000000-0000-0000-0000-000000000406','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','thutrang.le@example.com',64,20),
 ('00000000-0000-0000-0000-000000000407','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','quockhanh.pham@example.com',58,16),
 ('00000000-0000-0000-0000-000000000408','Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh','thanhha.bui@example.com',96,11),
 ('00000000-0000-0000-0000-000000000409','Nhập môn Blockchain','minhkhoa.ngo@example.com',100,18),
 ('00000000-0000-0000-0000-000000000410','Nhập môn Blockchain','thaovy.dang@example.com',90,14),
 ('00000000-0000-0000-0000-000000000411','Nhập môn Blockchain','anhdung.trinh@example.com',80,9),
 ('00000000-0000-0000-0000-000000000412','Nhập môn Blockchain','phuongthao.mai@example.com',70,6),
 ('00000000-0000-0000-0000-000000000413','Nhập môn Blockchain','ngocanh.nguyen@example.com',60,4)
) AS v(id,course_title,email,score,days)
JOIN courses c ON c.title=v.course_title
JOIN users u ON u.email=v.email
ON CONFLICT (id) DO NOTHING;

-- ---------- diverse-course instructors and covers ----------
INSERT INTO users (id,email,name,role,password_hash,email_verified,bio,headline,avatar_url,public_slug,portfolio_public,created_at)
SELECT '00000000-0000-0000-0000-000000000106','linh.do@edubchain.local','Đỗ Khánh Linh','instructor',password_hash,true,
  'Product designer và chuyên gia learning experience, từng thiết kế sản phẩm giáo dục cho nhiều nhóm người học. Tập trung vào nghiên cứu người dùng, accessibility và thiết kế dựa trên bằng chứng.',
  'Product Designer · Learning Experience','https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80','do-khanh-linh',true,now()-interval '260 days'
FROM users WHERE email='teacher@edubchain.local'
ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name,role=EXCLUDED.role,email_verified=true,bio=EXCLUDED.bio,headline=EXCLUDED.headline,avatar_url=EXCLUDED.avatar_url,public_slug=EXCLUDED.public_slug,portfolio_public=true;

INSERT INTO users (id,email,name,role,password_hash,email_verified,bio,headline,avatar_url,public_slug,portfolio_public,created_at)
SELECT '00000000-0000-0000-0000-000000000107','quan.vu@edubchain.local','Vũ Minh Quân','instructor',password_hash,true,
  'Data & AI engineer, xây dựng pipeline dữ liệu và hệ thống RAG cho sản phẩm giáo dục. Quan tâm đến chất lượng dữ liệu, đánh giá mô hình và các nguyên tắc đạo đức khi dùng AI.',
  'Data & AI Engineer','https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80','vu-minh-quan',true,now()-interval '240 days'
FROM users WHERE email='teacher@edubchain.local'
ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name,role=EXCLUDED.role,email_verified=true,bio=EXCLUDED.bio,headline=EXCLUDED.headline,avatar_url=EXCLUDED.avatar_url,public_slug=EXCLUDED.public_slug,portfolio_public=true;

UPDATE courses c SET instructor_id=u.id,
  cover_url='https://images.unsplash.com/photo-1559028012-481c04fa702d?auto=format&fit=crop&w=1600&q=80',
  price_tokens=0,quiz_question_count=5,quiz_time_limit_minutes=20,randomize_questions=true,randomize_options=true,
  published=true,approval_status='approved',created_at=now()-interval '9 days'
FROM users u WHERE c.title='Thiết kế trải nghiệm học tập: UI/UX thực chiến' AND u.email='linh.do@edubchain.local';

UPDATE courses c SET instructor_id=u.id,
  cover_url='https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1600&q=80',
  price_tokens=99,quiz_question_count=5,quiz_time_limit_minutes=20,randomize_questions=true,randomize_options=true,
  published=true,approval_status='approved',created_at=now()-interval '8 days'
FROM users u WHERE c.title='Phân tích dữ liệu học tập với SQL và dashboard' AND u.email='quan.vu@edubchain.local';

UPDATE courses c SET instructor_id=u.id,
  cover_url='https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=1600&q=80',
  price_tokens=0,quiz_question_count=5,quiz_time_limit_minutes=20,randomize_questions=true,randomize_options=true,
  published=true,approval_status='approved',created_at=now()-interval '7 days'
FROM users u WHERE c.title='AI ứng dụng trong giáo dục: Prompt, RAG và đạo đức' AND u.email='quan.vu@edubchain.local';

UPDATE courses c SET instructor_id=u.id,
  cover_url='https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1600&q=80',
  price_tokens=0,quiz_question_count=5,quiz_time_limit_minutes=15,randomize_questions=true,randomize_options=true,
  published=true,approval_status='approved',created_at=now()-interval '6 days'
FROM users u WHERE c.title='Thuyết trình và bảo vệ đồ án: từ ý tưởng đến demo' AND u.email='teacher@edubchain.local';

INSERT INTO course_sections (id,course_id,title,position)
SELECT gen_random_uuid(),c.id,m.title,m.position
FROM (VALUES
 ('Thiết kế trải nghiệm học tập: UI/UX thực chiến',1,'Nghiên cứu và tư duy thiết kế'),
 ('Thiết kế trải nghiệm học tập: UI/UX thực chiến',2,'Prototype, kiểm thử và hoàn thiện'),
 ('Phân tích dữ liệu học tập với SQL và dashboard',1,'Truy vấn và mô hình dữ liệu'),
 ('Phân tích dữ liệu học tập với SQL và dashboard',2,'Dashboard và kể chuyện bằng dữ liệu'),
 ('AI ứng dụng trong giáo dục: Prompt, RAG và đạo đức',1,'Prompt và RAG trong học tập'),
 ('AI ứng dụng trong giáo dục: Prompt, RAG và đạo đức',2,'Đánh giá, an toàn và đạo đức'),
 ('Thuyết trình và bảo vệ đồ án: từ ý tưởng đến demo',1,'Kể chuyện và thiết kế slide'),
 ('Thuyết trình và bảo vệ đồ án: từ ý tưởng đến demo',2,'Demo, thuyết trình và Q&A')
) AS m(course_title,position,title)
JOIN courses c ON c.title=m.course_title
ON CONFLICT (course_id,position) DO UPDATE SET title=EXCLUDED.title;

UPDATE lessons l SET section_id=s.id
FROM courses c JOIN course_sections s ON s.course_id=c.id
WHERE l.course_id=c.id
  AND c.title IN ('Thiết kế trải nghiệm học tập: UI/UX thực chiến','Phân tích dữ liệu học tập với SQL và dashboard','AI ứng dụng trong giáo dục: Prompt, RAG và đạo đức','Thuyết trình và bảo vệ đồ án: từ ý tưởng đến demo')
  AND s.position = CASE WHEN l.position<=4 THEN 1 ELSE 2 END;

DELETE FROM course_sections s USING courses c
WHERE s.course_id=c.id
  AND c.title IN ('Thiết kế trải nghiệm học tập: UI/UX thực chiến','Phân tích dữ liệu học tập với SQL và dashboard','AI ứng dụng trong giáo dục: Prompt, RAG và đạo đức','Thuyết trình và bảo vệ đồ án: từ ý tưởng đến demo')
  AND NOT EXISTS (SELECT 1 FROM lessons l WHERE l.section_id=s.id);
