> Cập nhật: kết quả nâng cấp NFT hiện hành xem [NFT.md](NFT.md); các giao dịch registry v1 bên dưới được giữ nguyên làm lịch sử kiểm thử.

# Kiểm thử E2E từ giao diện tới Smart Contract Sepolia

Ngày kiểm tra: 30/10/2026. Kết quả: **PASS**.

## Phạm vi đã thực hiện

Thao tác bằng trình duyệt Chrome trên bản production build Next.js tại localhost, API Rust thật, PostgreSQL riêng `edubchain_sepolia_test`, registry thật trên Ethereum Sepolia (chain ID 11155111). Không giả lập giao dịch hoặc receipt.

1. Đăng ký tài khoản người học thử nghiệm từ giao diện.
2. Ghi danh khóa học, mở bài học và đánh dấu hoàn thành.
3. Làm bài kiểm tra qua giao diện, nhận điểm 100/100 từ Rust.
4. Bấm yêu cầu cấp chứng chỉ; worker Rust ký, lưu outbox và gửi giao dịch `issue` lên Sepolia.
5. Bấm kiểm tra lại; trang chứng chỉ hiển thị “Xác minh hợp lệ” và liên kết transaction cấp.
6. Đăng xuất, đăng nhập giảng viên, tìm đúng chứng chỉ và gửi yêu cầu thu hồi kèm lý do.
7. Đăng nhập admin, mở “Thu hồi chứng chỉ”, duyệt đề nghị; chờ đủ xác nhận, bấm kiểm tra lại; trang hiển thị “Đã thu hồi” và cả hai transaction hash.

Mã chứng chỉ: `95a89dc5-ef07-40cc-aecf-ed1469d4ad6d`. Hợp đồng: `0xc3c448F306E95133Eb9863627de55D3DE2Cbbe4E`.

## Giao dịch và event đã đối chiếu

| Thao tác | Giao dịch Sepolia | Block | Event từ registry |
| --- | --- | --- | --- |
| Cấp | [0xa8d57844239b12a04aeb8cc6599571352ca30c656a8f5a40524f2d4479b40586](https://sepolia.etherscan.io/tx/0xa8d57844239b12a04aeb8cc6599571352ca30c656a8f5a40524f2d4479b40586) | 12024269 | CertificateIssued |
| Thu hồi | [0xd7ec692fc9f4c11c748d9326ea6d2b4d87542d49ae68fbc6172c44f79c64ac4e](https://sepolia.etherscan.io/tx/0xd7ec692fc9f4c11c748d9326ea6d2b4d87542d49ae68fbc6172c44f79c64ac4e) | 12024278 | CertificateRevoked |

Cả hai receipt status 1, đủ ít nhất 2 xác nhận. Kiểm tra độc lập bằng ethers.js đối chiếu:

- Network 11155111, `transaction.to` và `receipt.to` là registry cấu hình.
- `transaction.from` là ví issuer, không phải một transaction bất kỳ có sẵn.
- Calldata gọi đúng `issue` hoặc `revoke`, tham chiếu đúng certificate key.
- Block hash của receipt khớp canonical block.
- Log được phát từ chính địa chỉ registry; certificate key, digest, issuer/người thu hồi khớp dữ liệu ứng dụng.
- Getter hợp đồng sau cùng trả đúng digest và `revoked=true`.
- Kiểm tra âm: dùng transaction thật nhưng certificate key sai bị bộ kiểm chứng từ chối.

Transaction được ví issuer gửi **tới** Smart Contract; hợp đồng thực thi và phát event trong receipt. Bằng chứng không chỉ là hash được lưu trong database.

## Ảnh trước và sau thu hồi

Trước thu hồi, trang xác minh hợp lệ:

![Chứng chỉ hợp lệ](evidence/sepolia-ui-valid.jpg)

Sau thu hồi, trang hiển thị giao dịch cấp và thu hồi:

![Chứng chỉ đã thu hồi](evidence/sepolia-ui-revoked.jpg)

## Tái lập và bằng chứng

- [Kết quả máy đọc được](E2E_SEPOLIA.json).
- `SC/scripts/check-registry-transaction.mjs`: kiểm tra transaction, calldata, receipt và event.
- Bộ `SC/scripts/test-sepolia.mjs` gọi cùng bộ kiểm tra event; chạy từ `SC/` với `RUN_SEPOLIA_TESTS=1 npm run test:sepolia` để kiểm thử API/worker trên Sepolia. Lệnh này gửi các giao dịch mới và dùng ETH thử nghiệm.
- Bộ `SC/scripts/test-flow.mjs` đã chạy lại thành công trên EVM cục bộ, bao gồm các kiểm tra event vừa bổ sung. CI mặc định chỉ chạy EVM cục bộ, không tự gửi giao dịch Sepolia.
- Lượt thao tác giao diện trong tài liệu này được thực hiện trực tiếp qua trình duyệt; chưa phải bộ UI test tự động chạy trong CI.

Dữ liệu người học là dữ liệu thử nghiệm; tiến độ học trong database chính không bị thay đổi. Chứng chỉ của lượt test này đã được thu hồi chủ động để hoàn tất kịch bản. Các server chạy thử dùng database test được dừng sau nghiệm thu; muốn xem lại bản ghi trên ứng dụng, chạy backend với database test tương ứng. Mặc định `BE/.env` vẫn dùng database chính.
