> Registry hiện tại là NFT ERC-721 / ERC-5192. Xem [SEPOLIA_NFT_DEPLOYMENT.json](SEPOLIA_NFT_DEPLOYMENT.json) và [NFT.md](NFT.md). Các bản ghi v1 được giữ riêng làm bằng chứng lịch sử.

# Triển khai hợp đồng và kết nối Ethereum Sepolia

## 1. Chuẩn bị

- Sepolia chain ID: `11155111` (`0xaa36a7`).
- RPC Sepolia hỗ trợ JSON-RPC: `eth_chainId`, `eth_getCode`, `eth_call`, `eth_getTransactionCount`, `eth_gasPrice`, `eth_estimateGas`, `eth_sendRawTransaction`, `eth_getTransactionReceipt`, `eth_getTransactionByHash`, `eth_getBlockByNumber`, `eth_blockNumber`.
- Ví thử nghiệm có ETH Sepolia để trả gas; không cần người học kết nối MetaMask.
- Cấu hình hợp đồng và quyền issuer là thao tác của người quản trị đồ án.

Cài compiler và bộ công cụ trong `SC/` bằng `npm ci`. Không cần Foundry hay Hardhat: source dùng `solc`, `ethers` và `node:test`; Ganache chỉ dùng cho kiểm thử cục bộ.

## 2. Triển khai

Từ `SC/`, sao chép `.env.example` thành `.env`, tự điền:

```dotenv
SEPOLIA_RPC_URL=https://YOUR_SEPOLIA_RPC
DEPLOYER_PRIVATE_KEY=YOUR_TESTNET_PRIVATE_KEY
CONTRACT_ADDRESS=
```

Các placeholder phải được thay trên máy của bạn; không commit `.env`.

```sh
npm run compile
npm test
npm run deploy:sepolia
```

Script từ chối mạng có chain ID khác Sepolia. Bản ghi deployment được lưu ngay sau khi gửi giao dịch, trước khi chờ hai xác nhận; nếu đã có `deployments/sepolia.json`, script không tự deploy thêm. Hãy đối chiếu giao dịch cũ trước khi chủ động lưu trữ bản ghi cũ và triển khai một hợp đồng mới. Owner và issuer ban đầu là địa chỉ ví deploy. Địa chỉ hợp đồng và transaction hash được ghi trong `SC/deployments/sepolia.json` (ignored). Sau khi deploy, lưu bản sao bản ghi này trong nơi quản lý cấu hình của bạn, không cần lưu private key kèm theo.

Nếu mất kết nối sau khi script đã in hash giao dịch, hãy tra giao dịch đó trước khi chạy lại deploy để tránh tạo thêm hợp đồng. Địa chỉ và hash của deployment có thể công khai; private key thì không.

Explorer: https://sepolia.etherscan.io . Compiler Solidity 0.8.38, optimizer 200 runs, EVM target Shanghai. Constructor nhận một `address initialOwner`. Có thể dùng source trong `contracts/CertificateRegistry.sol` và các thông số này để xác minh source hợp đồng trên explorer; script không tự gọi dịch vụ xác minh explorer.

## 3. Ví cấp chứng chỉ

Có thể dùng ví deploy cho demo đơn giản hoặc tạo một ví testnet khác cho backend. Với ví backend khác owner, điền địa chỉ hợp đồng vào `SC/.env`, rồi chạy từ `SC/`:

```sh
npm run set-issuer -- 0xDIA_CHI_VI_BACKEND true
```

Script yêu cầu signer là owner và chờ hai xác nhận. Địa chỉ trong ví dụ là placeholder, cần thay bằng địa chỉ Ethereum hợp lệ. Tắt quyền bằng `false`. Chủ sở hữu vẫn có thể thu hồi; issuer gốc cũng có thể thu hồi chứng chỉ do chính mình cấp kể cả khi quyền cấp mới đã bị tắt.

Ownership chuyển qua hai bước `transferOwnership` và `acceptOwnership`; quyền issuer của từng ví là một danh sách độc lập, không tự chuyển khi đổi owner. Không có UI quản lý khóa ví trong frontend.

## 4. Cấu hình backend

Điền `BE/.env`:

```dotenv
SEPOLIA_RPC_URL=https://YOUR_SEPOLIA_RPC
CHAIN_ID=11155111
CONTRACT_ADDRESS=0xYOUR_DEPLOYED_REGISTRY
ISSUER_PRIVATE_KEY=YOUR_TESTNET_ISSUER_PRIVATE_KEY
CHAIN_CONFIRMATIONS=2
```

Khởi động lại `cargo run` sau khi thay đổi cấu hình. Chỉ chạy một ứng dụng sử dụng ví cấp này để tránh xung đột nonce ngoài hệ thống. Các instance API cùng PostgreSQL dùng advisory lock để chỉ một worker xử lý hàng đợi.

Worker kiểm tra chain ID và bytecode hợp đồng trước khi ký. Nếu không đủ quyền, thiếu gas hoặc RPC lỗi, tác vụ được giữ lại và thử lại sau, kèm `last_error` trong màn hình quản lý. Giao dịch bị revert có trạng thái `failed`; sau khi sửa nguyên nhân, giảng viên/quản trị viên dùng nút “Thử lại”.

Nếu thay hợp đồng, thêm các địa chỉ cũ được tin tưởng vào `TRUSTED_CONTRACT_ADDRESSES` trong `BE/.env` (phân cách bằng dấu phẩy) để tiếp tục xác minh chứng chỉ cũ. Địa chỉ hiện tại trong `CONTRACT_ADDRESS` được tin cậy tự động. Hệ thống từ chối kết luận hợp lệ cho registry ngoài danh sách này, kể cả nếu ai đó thay địa chỉ trong database. Worker từ chối xử lý tác vụ cũ nếu địa chỉ không còn khớp cấu hình. Hãy hoàn tất hàng đợi cũ trước khi đổi hợp đồng hoặc vận hành một worker riêng với cấu hình cũ.

## 5. Kịch bản demo

1. Đăng nhập người học, ghi danh, hoàn thành bài học, làm bài kiểm tra đạt ngưỡng.
2. Chọn “Yêu cầu cấp chứng chỉ”. Hệ thống tạo chứng chỉ và outbox trong cùng giao dịch PostgreSQL.
3. Worker ký và lưu raw transaction + hash trước khi phát giao dịch.
4. Xem trạng thái chờ, đang xác nhận, đã ghi nhận. Nhấn cập nhật hoặc kiểm tra lại; giao diện không có polling liên tục.
5. Mở trang xác minh, so sánh hash, xem giao dịch trên Sepolia Etherscan. Chia sẻ liên kết hoặc QR.
6. Giảng viên yêu cầu thu hồi kèm lý do. Sau khi đủ xác nhận, trang xác minh hiển thị đã thu hồi.

## 6. Xác minh độc lập

Tải bằng chứng JSON từ trang chứng chỉ. Cấu hình `CONTRACT_ADDRESS` đáng tin trong `SC/.env` từ nguồn riêng (địa chỉ đã deploy), không tự tin địa chỉ do một tệp không rõ nguồn gốc cung cấp.

Từ `SC/`:

```sh
npm run verify -- /duong/dan/edu-bchain-MA_CHUNG_CHI.json
```

Script kiểm tra network, registry, certificate key, hash payload và dữ liệu hợp đồng ở block có ít nhất hai xác nhận; đồng thời từ chối nếu trạng thái mới nhất đã thu hồi. Không cần private key để xác minh. Kết luận chỉ có ý nghĩa với hợp đồng/issuer mà người xác minh tin tưởng.

## 7. Xử lý sự cố

| Triệu chứng | Cách kiểm tra |
| --- | --- |
| Chưa cấu hình hợp đồng | Điền `BE/.env` với địa chỉ deploy thật, khởi động lại API |
| Queued kéo dài | Kiểm tra có cấu hình signer, ví đủ ETH thử nghiệm, issuer được bật, RPC truy cập được |
| Submitted kéo dài | Tra hash trên explorer; có thể thiếu gas price hoặc mạng đang chậm |
| Nonce bị xung đột | Không dùng ví worker đồng thời trong công cụ khác; đối chiếu pending nonce và các giao dịch ngoài hệ thống |
| RPC timeout | Không tạo mã chứng chỉ mới; worker tra hash và gửi lại cùng raw transaction |
| Chứng chỉ `failed` | Giao dịch đã revert sau xác nhận; sửa nguyên nhân, dùng nút thử lại |
| CORS / thao tác bị 403 | Dùng đúng `FRONTEND_ORIGIN`, mặc định `http://localhost:3000` |

Worker chưa có chức năng tăng gas/thay thế giao dịch kẹt tự động; tác vụ đầu hàng đợi có thể chặn các tác vụ tiếp theo để bảo toàn thứ tự nonce. Cần theo dõi explorer và xử lý ví vận hành trong tình huống này. Không sửa trạng thái database để giả lập giao dịch thành công.

Tài liệu gốc: [Ethereum networks](https://ethereum.org/en/developers/docs/networks/), [Solidity security considerations](https://docs.soliditylang.org/en/latest/security-considerations.html).

## 8. Chạy lại kiểm thử trên Sepolia thật

Từ `SC/`, sau khi cấu hình `.env` và `BE/.env`:

```sh
RUN_SEPOLIA_TESTS=1 npm run test:sepolia
```

Lệnh này dùng ETH Sepolia thật của ví thử nghiệm để cấp và thu hồi một chứng chỉ mới. Không chạy trong CI mặc định. Script dùng database riêng `edubchain_sepolia_test`, tự tạo nếu tài khoản PostgreSQL có quyền CREATEDB; có thể đặt `TEST_DATABASE_URL` trỏ đến một database test riêng khác. Không dùng database chính. Dữ liệu test được giữ để tra cứu; bản ghi tiến trình trong `SC/deployments/sepolia-test.json` không chứa private key. Nếu bị gián đoạn, kiểm tra các hash và outbox trước khi chạy lại để tránh chi thêm gas testnet cho một lượt thử mới.

Lượt kiểm thử ngày 30/10/2026 đã đạt; registry và các transaction hash được lưu trong [SEPOLIA_DEPLOYMENT.json](SEPOLIA_DEPLOYMENT.json).

## 9. Triển khai phiên bản NFT vào hợp đồng mới

Không thể thay bytecode registry v1 đã deploy. Bản NFT dùng hợp đồng mới, được lưu riêng bằng lệnh sau từ `SC/`:

```sh
DEPLOYMENT_FILE=deployments/sepolia-nft.json npm run deploy:sepolia
```

Script từ chối ghi đè file deployment đã tồn tại. Khi deploy một lần mới, chọn tên file mới để giữ lịch sử; không chạy lại lệnh trên chỉ để khởi động ứng dụng. Địa chỉ NFT hiện hành đã được cập nhật trong `SC/.env` và `BE/.env`. BE giữ địa chỉ v1 trong `TRUSTED_CONTRACT_ADDRESSES`. Migration `0002_soulbound_wallets.sql` được áp dụng tự động khi API khởi động. Xem [NFT.md](NFT.md) để biết luồng nhận NFT và bằng chứng kiểm thử.

## 10. Lần chạy 23/11/2026

Đã chạy lại smoke test trên Sepolia công khai với registry hiện tại:

```sh
cd SC
RUN_SEPOLIA_TESTS=1 npm run test:sepolia
```

Kết quả: mint và revoke thành công, đủ 2 xác nhận, hash Rust/ethers khớp, phát hiện sửa dữ liệu DB, restart worker phục hồi đúng transaction. Báo cáo: [SEPOLIA_NFT_SMOKE_2026-11-23.json](SEPOLIA_NFT_SMOKE_2026-11-23.json).

Ngoài ra, `npm run demo:certificate` đã tạo một chứng chỉ valid trong DB demo chính:

- Certificate: `4ca9aace-7f1b-459e-948d-f5e200cadbd4`
- Mint: [0xc0c3bd4c…3b648c](https://sepolia.etherscan.io/tx/0xc0c3bd4c9e890672109687a7a2770f75ed7722e6560d110ca108d862413b648c)

Chạy `npm run check:env` trước khi demo để xác nhận chain ID, bytecode, quyền issuer, số dư và heartbeat.

Chứng chỉ revoked demo trong DB chính: `1a3448fe-0fbe-488f-bc26-93eab91494e3`; mint [0x50c6a889…fc2edb](https://sepolia.etherscan.io/tx/0x50c6a889b4cbf13dcea58143c794c09ea068acb405d382734459b62e86fc2edb), revoke [0xcdfd4929…781fbc](https://sepolia.etherscan.io/tx/0xcdfd49290e494245aa5701c24b92878d6c8bcee1691235e1d5dc96a89f781fbc).

Lần chạy E2E trình duyệt ngày 23/11/2026 dùng chứng chỉ `2fe74f40-afd9-409b-b969-3f8f905bad71`: mint [0x2acc7e1e…02ec20](https://sepolia.etherscan.io/tx/0x2acc7e1edadb8cb11ff5f956cbfd26050ade36fc47b109c544429a5c3502ec20), revoke [0x02554ed0…2c0e53](https://sepolia.etherscan.io/tx/0x02554ed0857b21d90f227eb2bf25bfe4be09e4f2baf5e3bb5b081d53b62c0e53). Worker vẫn xử lý đúng sau khi thêm bảng thông báo và các endpoint mới.

Batch ngày 23/11/2026: cấp chứng chỉ cho 4 khóa mới (4 mint) và thu hồi chứng chỉ Solidity (1 revoke). Báo cáo: [COURSE_CERTIFICATES_2026-11-23.json](COURSE_CERTIFICATES_2026-11-23.json). Registry và issuer hiện tại vẫn là registry NFT `0xf5Be...B7bc`.

## 11. Token EDU và khóa trả phí (23/11/2026)

- EduToken: [`0xf2eCf86615F48799165282f94A919EC3c378e6Aa`](https://sepolia.etherscan.io/address/0xf2eCf86615F48799165282f94A919EC3c378e6Aa)
- Deploy tx: [0x3f33f9f5…5c2c84](https://sepolia.etherscan.io/tx/0x3f33f9f58b5b790c4f5661dab9fd336cf0888aa5b5346ba052558e9b995c2c84)
- Treasury: `0x7F27BDe4B3C9A322fC2FC8626B7c6341576603c2`
- Khóa trả phí: “Xây dựng DApp” 20 EDU; “Bảo mật Web3” 30 EDU.
- E2E thanh toán: faucet 0.002 ETH + 100 EDU, học viên trả 20 EDU, backend xác minh, ghi danh và cấp chứng chỉ. Payment tx [0xce059958…e21933](https://sepolia.etherscan.io/tx/0xce059958b38d3aecd648d1d14fe0cd45530bf16b57470cf62ce75205ebe21933), mint [0x44e67bb4…162a76](https://sepolia.etherscan.io/tx/0x44e67bb414d5717544917810f3978d5197946556fe62336c0174caf9fc162a76).
- Báo cáo: [PAID_COURSE_2026-11-23.json](PAID_COURSE_2026-11-23.json).

## Kiểm thử vai trò đến giao dịch — 08/12/2026

- Mint chứng chỉ học viên A: `0xd4cbf241a0ac7d1ba70120beea7148e6ddeba3d6e835af1e422cc90d01eaea64` (block 12294540).
- Revoke chứng chỉ A bởi admin: `0xeab1522862191b1500ea4ed1fb042b32c4d4d26af78e24c1bf73162892a372b3` (block 12294555).
- Mint chứng chỉ học viên B: `0xa76a4e9aaf2a245fab813ef63ace75d3e0883a3067e1e90b8ded94a6babe610a` (block 12294550).
- Revoke chứng chỉ B sau đề nghị của giảng viên, admin duyệt: `0xe875bdd882776536b130b896c2660b5b22a076d7e55aa666a1f59cd9e89ba76d` (block 12294568).
- Cả 4 receipt có `status=1`; `/verify` chuyển `valid → revoked`.
