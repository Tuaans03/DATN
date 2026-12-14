const fs=require('fs');const p='tables.js';let s=fs.readFileSync(p,'utf8');
const old=`  comparison: {
    caption: 'So sánh chứng chỉ truyền thống và Edu-Bchain',
    headers: ['Tiêu chí', 'Chứng chỉ truyền thống', 'Edu-Bchain'],
    widths: [25, 35, 40],
    rows: [
      ['Xác minh độc lập', 'Phụ thuộc đơn vị cấp', 'Đối chiếu digest on-chain, QR'],
      ['Phát hiện sửa đổi', 'Khó nếu không có bản gốc', 'Digest Keccak-256, tampered'],
      ['Thu hồi', 'Có thể không công khai', 'Trạng thái on-chain, lịch sử'],
      ['Chi phí', 'Thấp', 'Gas testnet, lưu digest tối thiểu'],
      ['Quyền riêng tư', 'Dữ liệu tập trung', 'Không đưa PII lên chuỗi'],
      ['Phụ thuộc hạ tầng', 'Máy chủ cấp', 'RPC, contract, DB, S3'],
    ],
  },`;
const neu=`  comparison: {
    caption: 'So sánh Web2 thông thường và Edu-Bchain',
    headers: ['Khía cạnh', 'Web2 thông thường', 'Edu-Bchain (Web2 + blockchain)'],
    widths: [20, 34, 46],
    rows: [
      [
        'Mô hình tin cậy',
        'Máy chủ/CSDL của đơn vị cấp; người ngoài tin vào đơn vị',
        'Digest và trạng thái trên hợp đồng; vẫn tin issuer ở dữ liệu đầu vào',
      ],
      [
        'Xác minh',
        'Cổng tra cứu/API riêng, có thể ngừng hoạt động',
        'QR/URL công khai, đối chiếu digest on-chain không cần tài khoản',
      ],
      [
        'Phát hiện sửa đổi',
        'Sửa cơ sở dữ liệu có thể không bị phát hiện',
        'Digest lệch hoặc owner/locked sai → trạng thái tampered',
      ],
      [
        'Thu hồi',
        'Trạng thái nội bộ, không mang theo khi rời hệ thống',
        'Trạng thái on-chain, verifier đọc trực tiếp mỗi lần',
      ],
      [
        'Dữ liệu và riêng tư',
        'PII và dữ liệu học tập tập trung',
        'PII off-chain; chỉ digest, thời điểm, ví nhận và trạng thái lên chuỗi',
      ],
      [
        'Chi phí và hiệu năng',
        'Rẻ, nhanh, dễ mở rộng theo chiều ngang',
        'Thêm gas và độ trễ; chỉ ghi lượng dữ liệu tối thiểu',
      ],
      [
        'Phụ thuộc hạ tầng',
        'Máy chủ, cơ sở dữ liệu, cổng tra cứu',
        'Thêm RPC, hợp đồng, indexer; vẫn cần DB, S3 và SMTP',
      ],
      [
        'Điều không giải quyết',
        'Không có bằng chứng trung lập để bên ngoài đối chiếu',
        'Không bảo đảm dữ liệu đầu vào đúng, giá trị pháp lý, PII hay chất lượng nội dung',
      ],
    ],
  },`;
if(!s.includes(old)) throw new Error('comparison block not found');
s=s.replace(old,neu);fs.writeFileSync(p,s);
