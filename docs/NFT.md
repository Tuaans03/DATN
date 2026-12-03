# Chứng chỉ NFT Edu-Bchain

Bản hiện hành ngày 30/10/2026 sử dụng **ERC-721 và ERC-5192 (Soulbound)** trên Ethereum Sepolia, chain ID `11155111`. NFT được cấp vào ví người học đã ký xác thực quyền sở hữu. NFT khóa vĩnh viễn, không chuyển nhượng, không phê duyệt người chuyển và không burn. Thu hồi làm chứng chỉ mất hiệu lực nhưng giữ NFT trong ví để bảo toàn lịch sử.

## Triển khai và giao dịch đã kiểm chứng

- Hợp đồng: [0xf5Be3bb63c113c0976d05A82CE4D6Fa46253B7bc](https://sepolia.etherscan.io/address/0xf5Be3bb63c113c0976d05A82CE4D6Fa46253B7bc).
- Deploy: [0xf4a9bbcc…494d3e](https://sepolia.etherscan.io/tx/0xf4a9bbccf3dd2066d88c93a02fccc2efada4b161e5f2a4749c7142840f494d3e).
- Mint: [0x7623e7d7…3e0c51](https://sepolia.etherscan.io/tx/0x7623e7d70c009cec6abfd03b3bea3b21db6060f8c7efc6315065c2cd6e3e0c51), receipt thành công, có `Transfer`, `Locked` và `CertificateIssued`.
- Thu hồi: [0xe80e4821…fd928f2](https://sepolia.etherscan.io/tx/0xe80e48215c1aa9b9b97b7b644819c3741a3e022ba0dc537cfa9bb6f52fd928f2), receipt thành công, có `CertificateRevoked`.
- Mã chứng chỉ test: `7f5d6a17-b02a-4a52-ad75-690549c6cf61`.
- Ví nhận test: `0xd7fF77aAC7a20B93e1da1ec5bf1f3850ceA9E6cc`.
- Token ID: `75348521022254007070529102213725545621159377351403062002784778230149562026154`.

Bản ghi công khai: [SEPOLIA_NFT_DEPLOYMENT.json](SEPOLIA_NFT_DEPLOYMENT.json). Chứng chỉ test hiện **đã thu hồi chủ động** để kiểm tra đầy đủ vòng đời. Ví người học test được tạo trong bộ nhớ của script, không dùng để nhận chứng chỉ thực tế.

## Luồng sử dụng

1. Người học đăng nhập, kết nối MetaMask tại trang chứng chỉ hoặc khóa học đã ghi danh, chuyển mạng Sepolia.
2. Ký thông điệp liên kết ví. Backend kiểm tra chữ ký EIP-191, tài khoản, địa chỉ, nonce và thời hạn 5 phút; challenge chỉ dùng một lần. Không nhập private key vào website.
3. Hoàn thành bài học và đạt bài kiểm tra, rồi yêu cầu chứng chỉ. Backend chốt địa chỉ nhận vào payload v2 và hash dữ liệu.
4. Worker lưu giao dịch đã ký vào PostgreSQL trước khi broadcast, mint bằng ví issuer, chờ xác nhận. Người học không cần ETH để ký liên kết ví hay nhận NFT.
5. Trang xác minh đối chiếu hash, registry tin cậy, receipt, trạng thái thu hồi, `ownerOf`, chuẩn hợp đồng và `locked=true`. Có thể tải bằng chứng JSON và chạy CLI xác minh độc lập.

Nếu ví không tự hiển thị NFT, nhập thủ công địa chỉ hợp đồng và token ID trên mạng Sepolia. Metadata và SVG được sinh trực tiếp trong `tokenURI`; trạng thái đổi từ `VALID` sang `REVOKED` sau thu hồi. Không ghi tên, email hoặc điểm lên chuỗi; địa chỉ ví và quan hệ sở hữu NFT vẫn là dữ liệu công khai. Payload đầy đủ được cấp theo quyền truy cập của ứng dụng.

Ví nhận được cố định sau khi tạo yêu cầu NFT. Bản này hỗ trợ ví EOA ký EIP-191; EIP-1271 và quy trình khôi phục khi mất ví chưa được triển khai. OpenZeppelin Contracts được khóa tại phiên bản `5.0.2` trong package và lockfile.

## Kết quả kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Solidity trên EVM cục bộ | 3 test đạt: chuẩn NFT, mint/metadata/thu hồi, chặn chuyển/phê duyệt, quyền và ownership |
| Rust và PostgreSQL | 2 unit + 8 integration tests đạt (cập nhật 23/11/2026); gồm chữ ký sai, tài khoản khác, replay, ví trùng, challenge hết hạn, phân trang, đổi mật khẩu, thông báo và khóa trả phí token |
| Next.js | Typecheck và production build đạt |
| E2E cục bộ | Học → thi → ký liên kết ví → cấp NFT → restart worker → phát hiện sửa dữ liệu → thu hồi đạt |
| E2E Sepolia thật | Mint vào đúng ví, owner/locked/metadata đúng, từ chối chuyển bằng lỗi `Soulbound`, thu hồi giữ owner và locked đạt |
| CLI xác minh độc lập | Đối chiếu hash/owner/locked và từ chối chứng chỉ đã thu hồi |
| Giao diện Chrome | Hiển thị chuẩn, chủ sở hữu, token ID, khóa chuyển nhượng, transaction và ảnh NFT trạng thái thu hồi đúng |

Chữ ký và giao dịch E2E được thực hiện bằng script với ví test. Thao tác xác nhận chữ ký qua cửa sổ extension MetaMask chưa được kiểm thử tương tác; không coi kiểm thử script là kiểm thử toàn bộ extension.

![Trang xác minh chứng chỉ NFT đã thu hồi](evidence/sepolia-nft.jpg)

## Tương thích registry cũ

Registry v1 tại `0xc3c448F306E95133Eb9863627de55D3DE2Cbbe4E` được giữ trong danh sách tin cậy để xác minh lịch sử. Payload v1 không có địa chỉ nhận; payload v2 có địa chỉ nhận và NFT. Chứng chỉ v1 không tự biến thành NFT. Các giao dịch v1 trong [E2E_SEPOLIA.md](E2E_SEPOLIA.md) là bằng chứng lịch sử riêng.

Tài liệu chuẩn: [ERC-721](https://eips.ethereum.org/EIPS/eip-721), [ERC-5192](https://eips.ethereum.org/EIPS/eip-5192).

## Cập nhật kiểm chứng 23/11/2026

- Chứng chỉ valid trong DB demo: `4ca9aace-7f1b-459e-948d-f5e200cadbd4`.
- Mint: [0xc0c3bd4c…3b648c](https://sepolia.etherscan.io/tx/0xc0c3bd4c9e890672109687a7a2770f75ed7722e6560d110ca108d862413b648c), receipt thành công; NFT thuộc ví `0x71ca606D4850dE8682e5FFcF6000fd166B34376d`, `locked=true`.
- Smoke test mint + revoke: [SEPOLIA_NFT_SMOKE_2026-11-23.json](SEPOLIA_NFT_SMOKE_2026-11-23.json).
- Mint test: [0x899e15f6…1dedec2](https://sepolia.etherscan.io/tx/0x899e15f6edb8c17f2a2f67717adee37a063fdcc35b0bc640cc51ef4fb1dedec2).
- Revoke test: [0x0f37007d…3e1d94](https://sepolia.etherscan.io/tx/0x0f37007ddc760c6b05374f816e727747a5d8d7b716b91f24559ca584913e1d94).
- Trang xác minh đã kiểm tra bằng Chrome: hiển thị trạng thái hợp lệ, owner, token ID, khóa chuyển nhượng, giao dịch mint, QR và ảnh NFT on-chain.
- Chứng chỉ revoked trong DB demo: `1a3448fe-0fbe-488f-bc26-93eab91494e3`, mint [0x50c6a889…fc2edb](https://sepolia.etherscan.io/tx/0x50c6a889b4cbf13dcea58143c794c09ea068acb405d382734459b62e86fc2edb), revoke [0xcdfd4929…781fbc](https://sepolia.etherscan.io/tx/0xcdfd49290e494245aa5701c24b92878d6c8bcee1691235e1d5dc96a89f781fbc); NFT vẫn thuộc ví và locked.
- E2E trình duyệt đầy đủ: chứng chỉ `2fe74f40-afd9-409b-b969-3f8f905bad71`, mint [0x2acc7e1e…02ec20](https://sepolia.etherscan.io/tx/0x2acc7e1edadb8cb11ff5f956cbfd26050ade36fc47b109c544429a5c3502ec20), revoke [0x02554ed0…2c0e53](https://sepolia.etherscan.io/tx/0x02554ed0857b21d90f227eb2bf25bfe4be09e4f2baf5e3bb5b081d53b62c0e53); owner đúng ví, locked, metadata REVOKED sau thu hồi.
- Lần chạy Sepolia lại sau nâng cấp chức năng: [SEPOLIA_NFT_SMOKE_2026-11-23_RERUN.json](SEPOLIA_NFT_SMOKE_2026-11-23_RERUN.json), mint `0xcf71de23…fa76a6`, revoke `0x14d1d4c8…b7dac3`.
- Batch ngày 23/11/2026: cấp chứng chỉ cho 4 khóa mới và thu hồi chứng chỉ Solidity; báo cáo [COURSE_CERTIFICATES_2026-11-23.json](COURSE_CERTIFICATES_2026-11-23.json). DB demo có 7 chứng chỉ trên 5 khóa.
- Khóa trả phí bằng EDU: học viên trả 20 EDU cho khóa DApp rồi nhận chứng chỉ NFT; payment tx `0xce059958…e21933`, mint tx `0x44e67bb4…162a76`, certificate `fdef154b-90a9-4321-83bf-70074de3723a`.
