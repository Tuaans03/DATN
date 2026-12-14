const path = require('path');
const fs = require('fs');
const PptxGenJS = require('pptxgenjs');

const ROOT = path.resolve(__dirname, '..');
const A = (p) => path.join(ROOT, 'assets', p);
const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE';
pptx.author = 'Nguyễn Quốc Tuấn';
pptx.subject = 'Đồ án tốt nghiệp Edu-Bchain';
pptx.title = 'Xây dựng nền tảng học trực tuyến Edu-Bchain ứng dụng công nghệ Blockchain';
pptx.company = 'Đại học Công nghiệp Hà Nội';
pptx.lang = 'vi-VN';
pptx.theme = {
  headFontFace: 'Arial',
  bodyFontFace: 'Arial',
  lang: 'vi-VN',
};

const C = {
  purple: '6C4CF1',
  purpleDark: '4B2FD6',
  purpleLight: 'F1EDFF',
  ink: '1B1730',
  muted: '6D6880',
  line: 'E8E4F3',
  blue: '00529C',
  gold: 'F5B800',
  green: '2E8B6E',
  red: 'C0392B',
  white: 'FFFFFF',
  bg: 'FAF9FE',
};
const W = 13.333;
const H = 7.5;

function footer(slide, n, dark = false) {
  slide.addShape(pptx.ShapeType.rect, { x: 0, y: H - 0.32, w: W, h: 0.32, fill: { color: dark ? '2B1B55' : C.white }, line: { color: dark ? '2B1B55' : C.line, width: 0.5 } });
  slide.addText('Edu-Bchain · Đồ án tốt nghiệp 2026 · Nguyễn Quốc Tuấn', {
    x: 0.45, y: H - 0.31, w: 8.6, h: 0.25, fontSize: 8, color: dark ? 'CFC5F0' : C.muted, fontFace: 'Arial',
  });
  slide.addText(String(n), {
    x: W - 1.0, y: H - 0.31, w: 0.55, h: 0.25, fontSize: 8, color: dark ? 'CFC5F0' : C.muted, align: 'right',
  });
}
function title(slide, text, sub) {
  slide.addText(text, { x: 0.65, y: 0.42, w: 11.6, h: 0.7, fontSize: 26, bold: true, color: C.ink, fontFace: 'Arial' });
  if (sub) slide.addText(sub, { x: 0.67, y: 1.08, w: 11.6, h: 0.4, fontSize: 12, color: C.muted });
  slide.addShape(pptx.ShapeType.rect, { x: 0.67, y: 1.56, w: 1.05, h: 0.06, fill: { color: C.purple }, line: { color: C.purple } });
}
function eyebrow(slide, text, color = C.purple) {
  slide.addText(text.toUpperCase(), { x: 0.67, y: 0.22, w: 8, h: 0.25, fontSize: 9, bold: true, color, charSpacing: 1.5 });
}
function card(slide, x, y, w, h, titleText, body, color = C.purple) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.08, fill: { color: C.white }, line: { color: C.line, width: 1 } });
  slide.addShape(pptx.ShapeType.rect, { x, y, w: 0.07, h, fill: { color }, line: { color } });
  slide.addText(titleText, { x: x + 0.22, y: y + 0.12, w: w - 0.35, h: 0.32, fontSize: 13, bold: true, color: C.ink });
  slide.addText(body, { x: x + 0.22, y: y + 0.48, w: w - 0.38, h: h - 0.58, fontSize: 10.5, color: C.muted, valign: 'top', breakLine: false });
}
function bullets(slide, items, x, y, w, h, size = 14, color = C.ink) {
  slide.addText(items.map((t) => ({ text: t, options: { bullet: { code: '2022' }, breakLine: true } })), {
    x, y, w, h, fontSize: size, color, valign: 'top', lineSpacingMultiple: 1.15,
  });
}
function imageCard(slide, file, x, y, w, h, caption) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.06, fill: { color: C.white }, line: { color: C.line, width: 1 } });
  try {
    slide.addImage({ path: A(file), x: x + 0.08, y: y + 0.08, w: w - 0.16, h: h - 0.42, sizingCrop: true });
  } catch (e) {}
  if (caption) slide.addText(caption, { x: x + 0.12, y: y + h - 0.33, w: w - 0.24, h: 0.24, fontSize: 8, color: C.muted });
}

// 1. Title
{
  const s = pptx.addSlide();
  s.background = { color: '24164D' };
  s.addShape(pptx.ShapeType.ellipse, { x: 9.2, y: -1.7, w: 5.8, h: 5.8, fill: { color: '6C4CF1' }, line: { color: '6C4CF1' } });
  s.addShape(pptx.ShapeType.ellipse, { x: 10.4, y: 2.1, w: 4.3, h: 4.3, fill: { color: '8568F3' }, line: { color: '8568F3' }, transparency: 35 });
  s.addImage({ path: A('haui-logo.png'), x: 0.7, y: 0.55, w: 2.5, h: 1.05 });
  s.addText('ĐẠI HỌC CÔNG NGHIỆP HÀ NỘI', { x: 0.72, y: 1.7, w: 7, h: 0.3, fontSize: 11, bold: true, color: 'DCD3FF', charSpacing: 1.2 });
  s.addText('KHOA CÔNG NGHỆ THÔNG TIN', { x: 0.72, y: 2.0, w: 7, h: 0.3, fontSize: 10, color: 'BFB3EA' });
  s.addText('ĐỒ ÁN TỐT NGHIỆP ĐẠI HỌC', { x: 0.72, y: 2.65, w: 7.8, h: 0.4, fontSize: 13, bold: true, color: 'F5B800', charSpacing: 1.5 });
  s.addText('Xây dựng nền tảng học trực tuyến\nEdu-Bchain ứng dụng\ncông nghệ Blockchain', { x: 0.68, y: 3.15, w: 8.6, h: 2.05, fontSize: 30, bold: true, color: C.white, lineSpacingMultiple: 1.05 });
  s.addText('Sinh viên: Nguyễn Quốc Tuấn  ·  MSSV 2021601564  ·  Lớp 2021DHCNTT02\nGVHD: TS. Lê Thị Anh  ·  Hà Nội – 2026', { x: 0.72, y: 5.65, w: 9.4, h: 0.75, fontSize: 11, color: 'DCD3FF', lineSpacingMultiple: 1.3 });
  s.addText('HỌC THẬT · GIÁ TRỊ THẬT · KIỂM CHỨNG ON-CHAIN', { x: 0.72, y: 6.55, w: 8, h: 0.3, fontSize: 9, bold: true, color: 'F5B800', charSpacing: 1.2 });
}

// 2. Agenda
{
  const s = pptx.addSlide();
  eyebrow(s, 'Nội dung trình bày');
  title(s, 'Từ vấn đề đến bằng chứng on-chain', 'Bốn phần chính trong 12–15 phút bảo vệ');
  const items = [
    ['01', 'Tổng quan & mục tiêu', 'Bài toán chứng chỉ số, phạm vi và giá trị của Blockchain'],
    ['02', 'Kiến trúc & thiết kế', 'Next.js, Rust, PostgreSQL, hợp đồng ERC-721/ERC-5192'],
    ['03', 'Kết quả & kiểm thử', 'Chức năng, S3/SMTP/2FA, Sepolia và giao diện'],
    ['04', 'Đánh giá & hướng phát triển', 'Ưu điểm, hạn chế và bài học triển khai'],
  ];
  items.forEach(([n, t, d], i) => {
    const x = 0.7 + (i % 2) * 6.2;
    const y = 1.95 + Math.floor(i / 2) * 2.35;
    s.addShape(pptx.ShapeType.roundRect, { x, y, w: 5.8, h: 1.9, rectRadius: 0.09, fill: { color: i === 0 ? C.purpleLight : C.white }, line: { color: C.line } });
    s.addText(n, { x: x + 0.2, y: y + 0.18, w: 0.65, h: 0.5, fontSize: 22, bold: true, color: C.purple });
    s.addText(t, { x: x + 0.85, y: y + 0.2, w: 4.7, h: 0.4, fontSize: 15, bold: true, color: C.ink });
    s.addText(d, { x: x + 0.85, y: y + 0.7, w: 4.6, h: 0.9, fontSize: 10.5, color: C.muted });
  });
  footer(s, 2);
}

// 3. Problem
{
  const s = pptx.addSlide();
  eyebrow(s, 'Đặt vấn đề');
  title(s, 'Chứng chỉ học trực tuyến thiếu một điểm neo tin cậy', 'Khi dữ liệu chỉ nằm trong một máy chủ trung tâm');
  card(s, 0.7, 1.9, 3.85, 1.55, 'Khó xác minh độc lập', 'Người tuyển dụng phải tin vào cổng tra cứu hoặc liên hệ đơn vị cấp.');
  card(s, 4.75, 1.9, 3.85, 1.55, 'Dễ bị sửa đổi', 'Bản PDF, bảng điểm và database có thể không còn khớp nhau.', C.gold);
  card(s, 8.8, 1.9, 3.85, 1.55, 'Thiếu bằng chứng trung lập', 'Đơn vị cấp vừa tạo dữ liệu vừa xác nhận dữ liệu.', C.blue);
  s.addText('Edu-Bchain trả lời ba câu hỏi:', { x: 0.7, y: 3.85, w: 5, h: 0.35, fontSize: 13, bold: true, color: C.ink });
  bullets(s, [
    'Ai đã hoàn thành khóa học?',
    'Kết quả có bị sửa sau khi cấp không?',
    'Chứng chỉ còn hiệu lực hay đã bị thu hồi?',
  ], 0.75, 4.3, 5.4, 1.5, 13);
  imageCard(s, 'screens/verify-revoked-2026-11-23.jpg', 6.55, 3.75, 6.1, 3.05, 'Trạng thái revoked được đối chiếu với hợp đồng');
  footer(s, 3);
}

// 4. Goals
{
  const s = pptx.addSlide();
  eyebrow(s, 'Mục tiêu & phạm vi');
  title(s, 'Một nền tảng, ba vai trò, nhiều lớp bằng chứng', 'Tập trung vào học tập thật và chứng chỉ có thể kiểm chứng');
  card(s, 0.7, 1.9, 3.8, 1.45, 'Người học', 'Ghi danh, học, ghi chú, quiz, bài tập, ví, chứng chỉ, portfolio.');
  card(s, 4.7, 1.9, 3.8, 1.45, 'Giảng viên', 'Chương, bài, câu hỏi, bài tập, thông báo, coupon, doanh thu.', C.blue);
  card(s, 8.7, 1.9, 3.8, 1.45, 'Quản trị viên', 'Người dùng, duyệt khóa, danh mục, thu hồi, batch, audit.', C.gold);
  s.addText('Ngoài phạm vi', { x: 0.72, y: 3.75, w: 3, h: 0.3, fontSize: 11, bold: true, color: C.red });
  s.addText('Livestream · mobile app · AI chấm tự luận · tiền thật · KMS/HSM · EIP-1271', { x: 0.72, y: 4.05, w: 11.9, h: 0.35, fontSize: 10.5, color: C.muted });
  s.addText('Kết quả cần đạt', { x: 0.72, y: 4.65, w: 4, h: 0.3, fontSize: 11, bold: true, color: C.green });
  bullets(s, [
    'Quản lý khóa học, bài giảng, kiểm tra, bài tập và kết quả.',
    'Cấp chứng chỉ NFT, liên kết ví, xác minh và thu hồi.',
    'Có báo cáo, kiểm thử và bằng chứng giao dịch Sepolia.',
  ], 0.78, 5.05, 11.8, 1.35, 12.5);
  footer(s, 4);
}

// 5. Theory
{
  const s = pptx.addSlide();
  eyebrow(s, 'Cơ sở lý thuyết');
  title(s, 'Blockchain giữ bằng chứng, không giữ toàn bộ dữ liệu', 'Digest Keccak-256 + ERC-721 + ERC-5192');
  card(s, 0.7, 1.9, 3.8, 1.55, 'Digest', 'Payload JSON chuẩn hóa → Keccak-256. Sửa một trường → digest khác.', C.purple);
  card(s, 4.7, 1.9, 3.8, 1.55, 'ERC-721', 'Mỗi chứng chỉ là một token duy nhất, gắn với người học và khóa học.', C.blue);
  card(s, 8.7, 1.9, 3.8, 1.55, 'ERC-5192', 'Token bị khóa, không thể chuyển nhượng; thu hồi vẫn giữ lịch sử.', C.green);
  s.addText('Nguyên tắc thiết kế', { x: 0.72, y: 3.85, w: 4, h: 0.3, fontSize: 11, bold: true, color: C.ink });
  bullets(s, [
    'Không đưa email, họ tên, điểm chi tiết lên chuỗi.',
    'Chỉ ghi digest, mã chứng chỉ, thời điểm, ví nhận và trạng thái.',
    'Xác minh đối chiếu DB + digest + ownerOf + Locked + metadata.',
  ], 0.78, 4.25, 11.8, 1.5, 12.5);
  s.addShape(pptx.ShapeType.roundRect, { x: 0.7, y: 5.85, w: 11.9, h: 0.65, rectRadius: 0.08, fill: { color: C.purpleLight }, line: { color: C.purpleLight } });
  s.addText('Blockchain không tự chứng minh dữ liệu đầu vào đúng — quy trình cấp và kiểm thử vẫn là điểm tin cậy.', { x: 0.95, y: 5.98, w: 11.4, h: 0.35, fontSize: 10.5, italic: true, color: C.purpleDark });
  footer(s, 5);
}

// 6. Stack
{
  const s = pptx.addSlide();
  eyebrow(s, 'Công nghệ');
  title(s, 'Bốn lớp công nghệ, một luồng dữ liệu thống nhất', 'Next.js · Rust/Axum · PostgreSQL · Solidity');
  const stack = [
    ['Next.js 16', 'App Router · TypeScript · proxy /api'],
    ['Rust Axum', 'API · worker · SQLx · Tokio'],
    ['PostgreSQL 16', '39 bảng · transaction · JSONB'],
    ['Solidity 0.8.38', 'ERC-721 · ERC-5192 · ERC-20'],
    ['S3 / MinIO', 'Avatar · tài nguyên · bài tập'],
    ['SMTP / Mailpit', 'Email giao dịch · outbox'],
  ];
  stack.forEach(([t, d], i) => {
    const x = 0.7 + (i % 3) * 4.0;
    const y = 1.95 + Math.floor(i / 3) * 1.75;
    s.addShape(pptx.ShapeType.roundRect, { x, y, w: 3.75, h: 1.45, rectRadius: 0.08, fill: { color: C.white }, line: { color: C.line } });
    s.addText(t, { x: x + 0.2, y: y + 0.18, w: 3.35, h: 0.35, fontSize: 14, bold: true, color: C.ink });
    s.addText(d, { x: x + 0.2, y: y + 0.62, w: 3.3, h: 0.55, fontSize: 9.5, color: C.muted });
  });
  s.addText('Bảo mật: Argon2id · session hash · 2FA TOTP · email token · presigned URL · RBAC', { x: 0.72, y: 5.65, w: 11.8, h: 0.35, fontSize: 10.5, bold: true, color: C.green });
  s.addText('Hạ tầng local: PostgreSQL 5432 · API 8080 · Next.js 3000 · MinIO 9000 · Mailpit 1025/8025', { x: 0.72, y: 6.05, w: 11.8, h: 0.35, fontSize: 9.5, color: C.muted });
  footer(s, 6);
}

// 7. Architecture
{
  const s = pptx.addSlide();
  eyebrow(s, 'Kiến trúc');
  title(s, 'Tách giao diện, nghiệp vụ, dữ liệu và Blockchain', 'Next.js proxy giữ cookie; Rust API kiểm soát toàn bộ quyền');
  const box = (x, y, w, h, t, d, color) => {
    s.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.08, fill: { color: C.white }, line: { color: C.line, width: 1.2 } });
    s.addShape(pptx.ShapeType.rect, { x, y, w: 0.08, h, fill: { color }, line: { color } });
    s.addText(t, { x: x + 0.2, y: y + 0.12, w: w - 0.35, h: 0.3, fontSize: 13, bold: true, color: C.ink });
    s.addText(d, { x: x + 0.2, y: y + 0.45, w: w - 0.35, h: h - 0.5, fontSize: 9.5, color: C.muted });
  };
  const arrow = (x1, y1, x2, y2) => s.addShape(pptx.ShapeType.line, { x: x1, y: y1, w: x2 - x1, h: y2 - y1, line: { color: C.purple, width: 1.5, endArrowType: 'triangle' } });
  box(0.7, 2.0, 2.9, 1.25, 'Trình duyệt', 'Next.js UI\nMetaMask / ví EOA', C.purple);
  box(4.55, 2.0, 3.05, 1.25, 'Next.js server', 'Route Handler /api\nproxy cookie same-origin', C.blue);
  box(8.52, 2.0, 3.9, 1.25, 'Rust Axum API', 'REST · RBAC · transaction\nSQLx · presign S3', C.purple);
  box(8.52, 3.7, 3.9, 1.1, 'Worker + scanner', 'Outbox ký giao dịch\nScanner backup read-only', C.gold);
  box(4.55, 4.25, 3.05, 1.1, 'PostgreSQL 16', 'nguồn dữ liệu chính\n39 bảng · JSONB · audit', C.green);
  box(0.7, 4.25, 2.9, 1.1, 'S3 / SMTP', 'MinIO · Mailpit\npresigned URL · outbox', C.blue);
  box(8.52, 5.25, 3.9, 1.05, 'Ethereum Sepolia', 'CertificateRegistry · EduToken\nERC-721 · ERC-5192 · ERC-20', C.purple);
  arrow(3.62, 2.62, 4.5, 2.62);
  arrow(7.62, 2.62, 8.47, 2.62);
  arrow(10.5, 3.28, 10.5, 3.65);
  arrow(8.47, 4.2, 7.65, 4.2);
  arrow(4.5, 2.95, 4.5, 4.2);
  arrow(3.62, 4.8, 4.5, 4.8);
  arrow(10.5, 4.82, 10.5, 5.2);
  s.addText('HTTPS cookie · REST · JSON', { x: 3.45, y: 2.28, w: 1.2, h: 0.2, fontSize: 7.5, color: C.purple });
  s.addText('SQL', { x: 7.35, y: 4.0, w: 0.5, h: 0.2, fontSize: 7.5, color: C.purple });
  s.addText('RPC + receipt', { x: 10.65, y: 4.95, w: 1.4, h: 0.2, fontSize: 7.5, color: C.purple });
  footer(s, 7);
}

// 8. Data model
{
  const s = pptx.addSlide();
  eyebrow(s, 'Dữ liệu');
  title(s, '39 bảng, chia theo miền nghiệp vụ', 'Ràng buộc unique + transaction + khóa hàng');
  imageCard(s, 'diagrams/erd_core.png', 0.7, 1.8, 6.1, 4.85, 'ERD lõi: người dùng, khóa học, chứng chỉ, thanh toán');
  imageCard(s, 'diagrams/erd_assessment.png', 7.0, 1.8, 5.65, 4.85, 'ERD kiểm tra, bài tập, hỏi đáp, thành tích');
  s.addText('Unique: email · enrollment · certificate · review · coupon redemption · active quiz session', { x: 0.75, y: 6.78, w: 11.8, h: 0.3, fontSize: 9.5, color: C.muted });
  footer(s, 8);
}

// 9. Smart contract
{
  const s = pptx.addSlide();
  eyebrow(s, 'Smart contract');
  title(s, 'CertificateRegistry: NFT khóa chuyển nhượng', 'Owner → Issuer → mint/revoke; token vẫn thuộc người học');
  card(s, 0.7, 1.9, 3.8, 1.55, 'issue()', 'Mint tokenId = uint256(id), lưu digest, khóa token.', C.purple);
  card(s, 4.7, 1.9, 3.8, 1.55, 'revoke()', 'Đánh dấu revoked, phát MetadataUpdate, giữ token.', C.red);
  card(s, 8.7, 1.9, 3.8, 1.55, 'locked()', 'ERC-5192: chặn transfer/approve trước và sau thu hồi.', C.green);
  s.addText('Sự kiện & kiểm tra', { x: 0.72, y: 3.8, w: 4, h: 0.3, fontSize: 11, bold: true, color: C.ink });
  bullets(s, [
    'CertificateIssued · CertificateRevoked · Locked · MetadataUpdate.',
    'Owner2Step · issuer mapping · chống cấp trùng · chống digest rỗng.',
    'tokenURI trả metadata JSON/Base64 + ảnh SVG từ trạng thái hợp đồng.',
  ], 0.78, 4.2, 11.8, 1.45, 12);
  s.addText('Registry: 0xf5Be3bb63c113c0976d05A82CE4D6Fa46253B7bc', { x: 0.72, y: 5.95, w: 11.8, h: 0.3, fontSize: 10, bold: true, color: C.blue });
  s.addText('Token EDU: 0xf2eCf86615F48799165282f94A919EC3c378e6Aa', { x: 0.72, y: 6.3, w: 11.8, h: 0.3, fontSize: 10, bold: true, color: C.blue });
  footer(s, 9);
}

// 10. Issuance flow
{
  const s = pptx.addSlide();
  eyebrow(s, 'Luồng cấp chứng chỉ');
  title(s, 'Outbox giữ giao dịch trước khi gửi lên Sepolia', 'Không mất yêu cầu, không cấp trùng khi RPC lỗi');
  s.addImage({ path: A('diagrams/sequence_cert.png'), x: 1.55, y: 1.7, w: 10.2, h: 5.35, sizingContain: true });
  footer(s, 10);
}

// 11. Verify & revoke
{
  const s = pptx.addSlide();
  eyebrow(s, 'Xác minh & thu hồi');
  title(s, 'Kết luận dựa trên nhiều nguồn, không chỉ database', 'Digest + ownerOf + Locked + metadata + trạng thái thu hồi');
  imageCard(s, 'screens/verify-valid-2026-11-23.jpg', 0.7, 1.8, 5.95, 4.9, 'Chứng chỉ hợp lệ');
  imageCard(s, 'screens/verify-revoked-2026-11-23.jpg', 6.85, 1.8, 5.8, 4.9, 'Chứng chỉ đã thu hồi');
  s.addText('Trạng thái: valid · revoked · tampered · pending · unavailable', { x: 0.75, y: 6.82, w: 11.8, h: 0.3, fontSize: 10, bold: true, color: C.purple });
  footer(s, 11);
}

// 12. Assessment
{
  const s = pptx.addSlide();
  eyebrow(s, 'Kiểm tra & đánh giá');
  title(s, 'Ngân hàng câu hỏi, nhiều loại câu, timer và bài tập', 'Chấm điểm ở backend, snapshot từng lượt');
  imageCard(s, 'screens/04-quiz.jpg', 0.7, 1.8, 6.1, 3.15, 'Quiz nhiều đáp án, timer 15 phút');
  imageCard(s, 'screens/05-assignment.jpg', 7.0, 1.8, 5.65, 3.15, 'Bài tập đã chấm điểm và phản hồi');
  card(s, 0.7, 5.15, 3.8, 1.25, '3 loại câu', 'Một đáp án · nhiều đáp án · đúng/sai.');
  card(s, 4.7, 5.15, 3.8, 1.25, 'Random & timer', 'Chọn N câu, đảo đáp án, tự nộp khi hết giờ.', C.blue);
  card(s, 8.7, 5.15, 3.8, 1.25, 'Sổ điểm', 'Tiến độ · quiz · bài tập · chứng chỉ · CSV.', C.green);
  footer(s, 12);
}

// 13. Instructor/admin
{
  const s = pptx.addSlide();
  eyebrow(s, 'Giảng viên & quản trị');
  title(s, 'Từ soạn nội dung đến doanh thu và duyệt khóa', 'Các công cụ vận hành cần thiết cho một nền tảng thật');
  imageCard(s, 'screens/12-coupons.jpg', 0.7, 1.8, 4.0, 4.9, 'Mã giảm giá theo khóa');
  imageCard(s, 'screens/13-approvals.jpg', 4.9, 1.8, 4.0, 4.9, 'Admin duyệt khóa học');
  imageCard(s, 'screens/07-transcript.jpg', 9.1, 1.8, 3.55, 4.9, 'Sổ điểm & thành tích');
  s.addText('Coupon · duyệt khóa · doanh thu · batch CSV · thông báo · danh mục · audit', { x: 0.75, y: 6.82, w: 11.8, h: 0.3, fontSize: 10, color: C.muted });
  footer(s, 13);
}

// 14. Security & infra
{
  const s = pptx.addSlide();
  eyebrow(s, 'Bảo mật & hạ tầng');
  title(s, '2FA, email, S3 và quản lý phiên', 'Bảo vệ tài khoản và tệp trong một hệ thống học tập');
  imageCard(s, 'screens/08-2fa.jpg', 0.7, 1.8, 6.0, 4.9, 'Thiết lập 2FA QR + quản lý phiên');
  card(s, 6.95, 1.85, 5.65, 1.35, '2FA TOTP', 'Secret mã hóa AES-256-GCM · 8 recovery codes · challenge 5 phút.', C.purple);
  card(s, 6.95, 3.35, 5.65, 1.35, 'Email SMTP', 'Outbox + worker + retry; verify email, reset password, thông báo.', C.blue);
  card(s, 6.95, 4.85, 5.65, 1.35, 'S3 presigned URL', 'Avatar, bìa, tài nguyên, bài tập; bucket private, URL có hạn.', C.green);
  s.addText('Argon2id · session hash · Origin check · WSS /ws · scanner backup · audit', { x: 0.75, y: 6.82, w: 11.8, h: 0.3, fontSize: 10, color: C.muted });
  footer(s, 14);
}

// 15. Demo student journey
{
  const s = pptx.addSlide();
  eyebrow(s, 'Trải nghiệm người học');
  title(s, 'Lộ trình rõ ràng, thao tác nhanh, thành quả được ghi nhận', 'Từ catalog, lộ trình cá nhân đến ghi chú và chứng chỉ PDF');
  imageCard(s, 'screens/15-pathway.jpg', 0.7, 1.8, 4.0, 3.15, 'Lộ trình học tập cá nhân');
  imageCard(s, 'screens/17-command-palette.jpg', 4.9, 1.8, 4.0, 3.15, 'Bảng lệnh Ctrl/Cmd+K');
  imageCard(s, 'screens/10-qa.jpg', 9.1, 1.8, 3.55, 3.15, 'Hỏi đáp có giảng viên');
  imageCard(s, 'screens/11-certificate.jpg', 0.7, 5.1, 6.1, 1.9, 'Chứng chỉ PDF có QR');
  imageCard(s, 'screens/06-notes.jpg', 7.0, 5.1, 5.65, 1.9, 'Ghi chú & bookmark');
  footer(s, 15);
}

// 16. Testing
{
  const s = pptx.addSlide();
  eyebrow(s, 'Kiểm thử');
  title(s, 'Kết quả thực tế, không chỉ mô tả', '10 integration test Rust · 3 test Solidity · chain-flow · Sepolia');
  const rows = [
    ['Hạng mục', 'Kết quả'],
    ['Rust integration + unit', '10 + 2 đạt'],
    ['Solidity EVM', '3 đạt'],
    ['Chain-flow local', 'Đạt'],
    ['Frontend typecheck/build', 'Đạt'],
    ['S3 / SMTP / 2FA / PDF', 'Đạt (live)'],
    ['WSS + scanner backup', 'Đạt (live)'],
    ['UI/UX + Lighthouse', '100/100/100'],
    ['Role E2E → Sepolia tx', '2 mint + 2 revoke'],
    ['Sepolia mint/revoke/paid', 'Đạt (tx hash)'],
  ];
  s.addTable(rows.map((r, i) => r.map((c) => ({ text: c, options: { bold: i === 0, color: i === 0 ? C.white : C.ink, fill: i === 0 ? C.purple : C.white, fontSize: 9.5 } }))), {
    x: 0.7, y: 1.95, w: 6.3, h: 3.8, border: { type: 'solid', color: C.line, pt: 1 }, rowH: 0.4, colW: [3.6, 2.7],
  });
  imageCard(s, 'screens/13-approvals.jpg', 7.2, 1.95, 5.45, 2.25, 'Duyệt khóa học');
  imageCard(s, 'screens/11-certificate.jpg', 7.2, 4.45, 5.45, 2.25, 'PDF chứng chỉ');
  s.addText('Chi tiết: docs/KIEM_THU.md · ảnh evidence · transaction hash trong báo cáo', { x: 0.75, y: 6.05, w: 6.2, h: 0.35, fontSize: 9.5, color: C.muted });
  footer(s, 16);
}

// 17. Evaluation
{
  const s = pptx.addSlide();
  eyebrow(s, 'Đánh giá');
  title(s, 'Điểm mạnh và giới hạn được nêu rõ', 'Không tuyên bố quá mức về Blockchain');
  card(s, 0.7, 1.9, 5.85, 2.2, 'Điểm mạnh', '• Quy trình đầy đủ từ ghi danh đến chứng chỉ\n• Kiến trúc tách lớp, dễ mở rộng\n• Bảo mật: 2FA, session hash, RBAC\n• Lộ trình, command palette, WCAG AA', C.green);
  card(s, 6.8, 1.9, 5.85, 2.2, 'Hạn chế', '• Chưa có KMS/HSM, multisig\n• Chưa bump gas/thay nonce tự động\n• Chưa EIP-1271, khôi phục ví\n• Chưa antivirus, load test, E2E đầy đủ', C.red);
  card(s, 0.7, 4.4, 5.85, 1.75, 'Bài học', '• Blockchain chỉ là lớp bằng chứng\n• Transaction phải được lưu trước khi gửi\n• Test phải chạy trên DB thật và mạng thật', C.purple);
  card(s, 6.8, 4.4, 5.85, 1.75, 'Hướng phát triển', '• Mobile app, AI hỗ trợ học tập\n• KMS/multisig, EIP-1271, IPFS\n• Queue dashboard, cảnh báo vận hành', C.blue);
  footer(s, 17);
}

// 18. Conclusion
{
  const s = pptx.addSlide();
  s.background = { color: '24164D' };
  s.addShape(pptx.ShapeType.ellipse, { x: 9.8, y: -1.8, w: 5.5, h: 5.5, fill: { color: '6C4CF1' }, line: { color: '6C4CF1' } });
  s.addText('KẾT LUẬN', { x: 0.8, y: 0.75, w: 6, h: 0.35, fontSize: 11, bold: true, color: 'F5B800', charSpacing: 2 });
  s.addText('Edu-Bchain đã chứng minh\nmột mô hình chứng chỉ\ncó thể kiểm chứng.', { x: 0.78, y: 1.35, w: 9.4, h: 2.4, fontSize: 30, bold: true, color: C.white, lineSpacingMultiple: 1.05 });
  s.addText('Ba lớp: học tập thật · dữ liệu có kiểm soát · bằng chứng on-chain.\nHạn chế được nêu rõ; hướng phát triển tiếp tục hoàn thiện hạ tầng và trải nghiệm.', { x: 0.82, y: 4.05, w: 9.2, h: 1.1, fontSize: 12, color: 'DCD3FF', lineSpacingMultiple: 1.3 });
  s.addText('Cảm ơn thầy cô và các bạn đã lắng nghe', { x: 0.82, y: 5.85, w: 9, h: 0.5, fontSize: 18, bold: true, color: 'F5B800' });
  s.addText('Nguyễn Quốc Tuấn · 2021601564 · 2021DHCNTT02', { x: 0.82, y: 6.45, w: 8, h: 0.3, fontSize: 10, color: 'DCD3FF' });
  footer(s, 18, true);
}

// Notes
const notes = {
  1: 'Kính chào hội đồng. Em là Nguyễn Quốc Tuấn, thực hiện đề tài Edu-Bchain dưới sự hướng dẫn của TS. Lê Thị Anh.',
  2: 'Bài trình bày gồm bốn phần: tổng quan, kiến trúc, kết quả kiểm thử và đánh giá.',
  3: 'Vấn đề không chỉ là thiếu chứng chỉ số, mà là thiếu một điểm neo để xác minh độc lập và phát hiện sửa đổi.',
  4: 'Phạm vi tập trung vào ba vai trò và chứng chỉ; các phần livestream, mobile, AI, tiền thật để hướng phát triển.',
  5: 'Điểm cốt lõi là digest và NFT khóa chuyển nhượng; dữ liệu cá nhân vẫn nằm ngoài chuỗi.',
  6: 'Bốn lớp công nghệ chính; S3 và SMTP là hạ tầng bổ sung cho tệp và email.',
  7: 'Next.js proxy giữ cookie same-origin; Rust API kiểm soát quyền; worker tách khỏi request.',
  8: '39 bảng chia theo miền; các unique constraint và transaction bảo vệ toàn vẹn.',
  9: 'Hợp đồng chỉ ghi digest và trạng thái; token bị khóa để tránh chuyển nhượng chứng chỉ.',
  10: 'Outbox lưu raw transaction trước khi gửi; đây là điểm quan trọng để phục hồi khi RPC lỗi.',
  11: 'Trang xác minh đọc lại chain mỗi lần; trạng thái revoked/tampered được phân biệt rõ.',
  12: 'Quiz hỗ trợ nhiều loại câu, timer, random; bài tập nộp tệp S3 và được chấm điểm.',
  13: 'Giảng viên có coupon, doanh thu, duyệt khóa; admin có batch, thu hồi, audit.',
  14: '2FA TOTP, email outbox, S3 presigned URL là các bổ sung bảo mật/hạ tầng.',
  15: 'Lộ trình cá nhân gợi ý bước tiếp theo; bảng lệnh Ctrl/Cmd+K tìm khóa học, bài học và giảng viên; giao diện đạt WCAG AA và responsive 390 px.',
  16: 'Kết quả test thực tế: 10 integration Rust, 3 Solidity, chain-flow; Lighthouse 100/100/100 và 2 mint + 2 revoke thật theo ba vai trò trên Sepolia.',
  17: 'Điểm mạnh và hạn chế được nêu rõ; không tuyên bố Blockchain giải quyết mọi vấn đề.',
  18: 'Kết luận và cảm ơn hội đồng.',
};
for (let i = 1; i <= 18; i += 1) {
  const slide = pptx.slides[i - 1];
  if (slide && notes[i]) slide.addNotes(notes[i]);
}

const out = path.join(ROOT, 'Slide_BaoVe_EduBchain_NguyenQuocTuan.pptx');
pptx.writeFile({ fileName: out }).then(() => console.log('WROTE', out));
