# Bộ sản phẩm báo cáo — Nguyễn Quốc Tuấn

## File bàn giao

| File | Nội dung |
| --- | --- |
| `BaoCao_DATN_NguyenQuocTuan_2021601564.docx` | Báo cáo đầy đủ, có thể chỉnh sửa |
| `BaoCao_DATN_NguyenQuocTuan_2021601564.pdf` | Bản PDF 86 trang để in/nộp |
| `Poster_EduBchain_A3.pdf` | Poster A3 dọc |
| `Poster_EduBchain_A3.png` | Poster PNG 2480 × 3509 |
| `Slide_BaoVe_EduBchain_NguyenQuocTuan.pptx` | Slide bảo vệ 16:9, 18 slide, có speaker notes |
| `Slide_BaoVe_EduBchain_NguyenQuocTuan.pdf` | Bản PDF của slide |

## Cấu trúc

- `assets/screens/`: ảnh giao diện và evidence.
- `assets/diagrams/`: sơ đồ kiến trúc, ERD, sequence, use case.
- `assets/icons/`, `assets/haui-logo.*`: icon và logo dùng cho poster/slide.
- `source/`: nội dung Markdown, bảng dữ liệu và script dựng DOCX/PPTX.
- `poster.html`: nguồn poster, có thể chỉnh rồi in lại bằng Chrome.

## Lưu ý khi chỉnh sửa

- Báo cáo dùng Times New Roman 13, giãn dòng 1.5, lề trái 3.5 cm, phải 2 cm, trên/dưới 2.5 cm.
- Mục lục, danh mục bảng/hình là **danh sách tĩnh** khớp bản PDF 86 trang. Nếu sửa nội dung làm đổi số trang, cần dựng lại bằng `source/build_docx.js`.
- Slide dùng font Arial để tương thích PowerPoint trên máy khác.
- Poster dùng khổ A3; nếu cần A4, đổi `@page` và kích thước trong `poster.html` rồi in lại.
- Không đưa private key, mật khẩu SMTP/S3 hoặc seed phrase vào báo cáo/poster/slide.

## Thông tin bìa

- Sinh viên: Nguyễn Quốc Tuấn — MSSV 2021601564 — Lớp 2021DHCNTT02
- Ngành: Công nghệ thông tin — Khoa Công nghệ thông tin
- Trường Đại học Công nghiệp Hà Nội — Năm 2026
- GVHD: TS. Lê Thị Anh
