// Seeds four realistic, fully populated courses through the running API.
// Idempotent: existing published courses with enough lessons/questions are skipped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const parseEnv = (text) => {
  const result = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[match[1]] = value;
  }
  return result;
};
const be = parseEnv(fs.readFileSync(path.join(root, 'BE/.env'), 'utf8'));
const base = (process.env.SEED_API_URL || 'http://127.0.0.1:8080') + '/api';
const password = be.DEMO_PASSWORD;
if (!password) throw new Error('DEMO_PASSWORD is required in BE/.env');
const teacherEmail = process.env.SEED_TEACHER_EMAIL || 'teacher@edubchain.local';

const courses = [
  {
    title: 'Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh',
    description:
      'Khóa học nền tảng dành cho người mới: hiểu vì sao blockchain tồn tại, cách dữ liệu được xác thực, cách ví và chữ ký hoạt động, rồi đi đến smart contract, NFT và những giới hạn thực tế của công nghệ.\n\nMỗi bài có ví dụ liên hệ với hệ thống chứng chỉ Edu-Bchain, giúp người học phân biệt rõ dữ liệu ngoài chuỗi và bằng chứng trên chuỗi.',
    category: 'Blockchain',
    level: 'Cơ bản',
    pass_score: 70,
    lessons: [
      {
        title: 'Blockchain giải quyết vấn đề gì?',
        video_url: 'https://www.youtube.com/watch?v=SSo_EIwHSd4',
        content:
          'Blockchain ra đời để giải quyết bài toán tin cậy giữa nhiều bên không cần một trung gian duy nhất nắm toàn bộ sổ sách. Trong hệ thống truyền thống, ngân hàng, nền tảng hoặc cơ quan cấp chứng chỉ giữ dữ liệu gốc; người khác phải tin vào quy trình và bản ghi của họ. Blockchain thay đổi điểm tin cậy bằng cách để nhiều nút cùng lưu một chuỗi dữ liệu đã được xác thực theo quy tắc chung.\n\nBa thuộc tính thường được nhắc đến là chống sửa đổi, công khai kiểm chứng và vận hành phi tập trung. Tuy nhiên, blockchain không tự bảo đảm dữ liệu đầu vào đúng. Nếu người nhập liệu hoặc đơn vị cấp chứng chỉ gian lận ngay từ đầu, chuỗi vẫn ghi lại một bằng chứng sai. Vì vậy cần đặt blockchain trong một quy trình nghiệp vụ có kiểm soát, không xem nó là giải pháp vạn năng.',
      },
      {
        title: 'Sổ cái phân tán và cơ chế đồng thuận',
        video_url: 'https://www.youtube.com/watch?v=bBC-nXj3Ng4',
        content:
          'Sổ cái phân tán là bản ghi giao dịch được sao chép hoặc chia sẻ giữa nhiều nút. Các nút phải thống nhất thứ tự giao dịch để tránh chi tiêu trùng. Cơ chế đồng thuận là tập luật giúp mạng lưới đạt thống nhất đó, ví dụ Proof of Work yêu cầu tính toán tốn năng lượng, còn Proof of Stake chọn người xác thực dựa trên lượng tài sản bị khóa.\n\nĐồng thuận không chỉ là “máy tính bỏ phiếu”. Nó gắn với chi phí kinh tế, thời gian và quy tắc cuối cùng. Một giao dịch có thể được đưa vào block nhưng vẫn bị thay đổi nếu chuỗi tái tổ chức ở độ sâu lớn. Người xây dựng ứng dụng cần biết mức xác nhận phù hợp với giá trị giao dịch và chấp nhận rằng không có mạng nào miễn nhiễm hoàn toàn với sự cố.',
      },
      {
        title: 'Hàm băm và tính bất biến',
        content:
          'Hàm băm nhận dữ liệu có độ dài tùy ý và trả về một giá trị cố định. Cùng dữ liệu và cùng thuật toán sẽ cho cùng kết quả; chỉ thay đổi một ký tự thường làm hash thay đổi hoàn toàn. Ethereum dùng Keccak-256, không phải SHA3-256 chuẩn NIST. Trong Edu-Bchain, payload chứng chỉ được chuẩn hóa thành chuỗi UTF-8 cố định rồi băm để tạo digest.\n\nTính bất biến của blockchain đến từ việc mỗi block tham chiếu hash của block trước. Muốn sửa một giao dịch cũ, kẻ tấn công phải làm lại toàn bộ chuỗi phía sau và chiếm được đồng thuận của mạng. Hash không phải mã hóa và không che giấu dữ liệu; ai có dữ liệu gốc vẫn có thể kiểm tra. Vì vậy không nên đưa thông tin cá nhân nhạy cảm lên chuỗi chỉ vì nghĩ rằng hash làm dữ liệu trở nên vô hình.',
      },
      {
        title: 'Khóa công khai, khóa riêng và chữ ký số',
        content:
          'Ví Ethereum chứa một cặp khóa. Khóa công khai tạo ra địa chỉ nhận, còn khóa riêng dùng để ký giao dịch hoặc thông điệp. Chữ ký chứng minh người ký sở hữu khóa riêng mà không tiết lộ khóa. Người xác minh dùng khóa công khai để kiểm tra chữ ký và địa chỉ khôi phục được.\n\nTrong Edu-Bchain, sinh viên ký một thông điệp liên kết ví theo EIP-191. Backend kiểm tra chữ ký, nonce và thời hạn trước khi lưu địa chỉ. Không ai được yêu cầu nhập seed phrase hoặc private key vào website. Nếu một trang yêu cầu “xác minh ví” bằng cách nhập khóa riêng, đó gần như chắc chắn là lừa đảo. Bảo vệ khóa là trách nhiệm quan trọng nhất của người dùng Web3.',
      },
      {
        title: 'Giao dịch, gas và nonce',
        content:
          'Một giao dịch Ethereum gồm người gửi, người nhận, dữ liệu, giá trị, gas limit, gas price và nonce. Gas là đơn vị đo công việc tính toán; phí thực tế phụ thuộc giá gas và lượng gas tiêu thụ. Giao dịch thất bại vẫn có thể tốn phí nếu đã được đưa vào block. Nonce là số thứ tự tăng dần của mỗi tài khoản, giúp chống phát lại và buộc thứ tự giao dịch.\n\nNếu một giao dịch có nonce thấp bị kẹt, các giao dịch sau có thể chờ theo. Hệ thống outbox của Edu-Bchain lưu raw transaction trước khi broadcast để có thể gửi lại đúng giao dịch thay vì tạo giao dịch mới. Khi vận hành ví issuer, không nên dùng cùng khóa ở nhiều công cụ vì dễ xung đột nonce. Theo dõi pending nonce và receipt là kỹ năng bắt buộc khi làm việc với mạng thật.',
      },
      {
        title: 'Block, Merkle tree và xác nhận giao dịch',
        content:
          'Block chứa danh sách giao dịch, hash block trước, thời gian, người tạo và các trường đồng thuận. Merkle tree tóm tắt toàn bộ giao dịch bằng một root hash, cho phép chứng minh một giao dịch thuộc block mà không cần tải toàn bộ dữ liệu. Block hash thay đổi nếu bất kỳ trường nào trong header thay đổi.\n\nSố xác nhận là số block được xây sau block chứa giao dịch. Càng nhiều xác nhận, chi phí đảo ngược càng cao, nhưng không có ngưỡng tuyệt đối cho mọi trường hợp. Edu-Bchain mặc định chờ hai xác nhận và đọc lại registry ở block ổn định trước khi kết luận. Trang xác minh vẫn đọc chain mỗi lần để tránh biến trạng thái DB thành bằng chứng duy nhất.',
      },
      {
        title: 'Ethereum và máy ảo EVM',
        content:
          'Ethereum là mạng blockchain lập trình được. Mỗi tài khoản có thể là tài khoản sở hữu khóa (EOA) hoặc tài khoản hợp đồng. EVM là máy ảo thực thi bytecode của hợp đồng, với bộ nhớ, storage và các opcode có chi phí gas. Giao dịch gọi hợp đồng có thể thay đổi trạng thái toàn cầu; lời gọi chỉ đọc qua eth_call không tạo giao dịch.\n\nSepolia là mạng thử nghiệm có chain ID 11155111, dùng ETH thử để kiểm thử. Chain ID giúp phân biệt mạng và chống ký nhầm giao dịch sang mạng khác. Trong đồ án, backend kiểm tra chain ID và bytecode hợp đồng trước khi ký. Đây là lớp bảo vệ quan trọng: một RPC cấu hình sai có thể khiến hệ thống tưởng mình đang ở Sepolia trong khi thực tế không phải.',
      },
      {
        title: 'Smart contract là gì?',
        video_url: 'https://www.youtube.com/watch?v=gyMwXuJrbJQ',
        content:
          'Smart contract là chương trình chạy trên blockchain. Sau khi triển khai, mã và trạng thái của hợp đồng có thể được nhiều người đọc và gọi theo quy tắc đã định. Hợp đồng không tự động “hiểu” ý định con người; nó chỉ làm đúng những gì được viết. Một lỗi logic có thể dẫn đến mất tiền hoặc dữ liệu sai vĩnh viễn.\n\nHợp đồng CertificateRegistry của Edu-Bchain lưu digest, issuer, thời gian và trạng thái thu hồi. Việc cấp và thu hồi là giao dịch có phân quyền. Smart contract phù hợp với quy tắc rõ ràng, ít thay đổi và cần bằng chứng công khai. Với logic thay đổi thường xuyên, nên giữ phần nghiệp vụ ở backend và chỉ ghi bằng chứng tối thiểu lên chuỗi.',
      },
      {
        title: 'Token, NFT và các chuẩn ERC',
        content:
          'Token là tài sản hoặc quyền được biểu diễn bằng hợp đồng. ERC-20 định nghĩa token thay thế được, phù hợp với điểm thưởng hoặc token tiện ích. ERC-721 định nghĩa NFT, mỗi token có ID riêng và chủ sở hữu riêng. ERC-5192 bổ sung khái niệm token bị khóa, thường gọi là soulbound, không thể chuyển nhượng.\n\nMetadata NFT thường được trỏ tới JSON chứa tên, mô tả và ảnh. Nếu metadata nằm ngoài chuỗi, người xác minh phụ thuộc vào máy chủ hoặc IPFS. Edu-Bchain sinh metadata và SVG trực tiếp trong tokenURI để giảm phụ thuộc bên ngoài. Tuy nhiên, ảnh đẹp không chứng minh chứng chỉ hợp lệ; cần kiểm tra digest, chủ sở hữu và trạng thái thu hồi trên hợp đồng.',
      },
      {
        title: 'Ví, seed phrase và quản lý khóa',
        content:
          'Seed phrase là chuỗi từ dùng để tái tạo toàn bộ ví theo chuẩn BIP-39. Ai có seed phrase có thể tạo lại private key và kiểm soát tài sản. Ví nóng kết nối Internet thuận tiện nhưng có bề mặt tấn công lớn; ví lạnh hoặc ví phần cứng giảm rủi ro nhưng bất tiện hơn. Multisig yêu cầu nhiều chữ ký, phù hợp với quỹ hoặc ví issuer của tổ chức.\n\nKhông lưu seed phrase trong ảnh, email, ghi chú đồng bộ hoặc repository. Khi làm đồ án, chỉ dùng ví testnet và không tái sử dụng khóa thật. Backend giữ private key issuer trong biến môi trường; đây là giải pháp đơn giản cho demo nhưng chưa đủ cho production. Hướng nâng cấp là KMS/HSM, phân quyền vận hành và quy trình luân chuyển khóa.',
      },
      {
        title: 'Ứng dụng thực tế của blockchain',
        content:
          'Blockchain có giá trị khi nhiều bên cần chia sẻ một bằng chứng mà không muốn phụ thuộc hoàn toàn vào một bên. Trong giáo dục, chứng chỉ số có thể được xác minh công khai, phát hiện sửa đổi và thu hồi khi cần. Trong chuỗi cung ứng, dữ liệu truy xuất có thể được neo bằng hash để kiểm tra tính toàn vẹn. Trong tài chính, thanh toán và tài sản số là các ứng dụng quen thuộc nhưng cũng chịu nhiều rủi ro pháp lý.\n\nMột ứng dụng blockchain tốt không đưa mọi thứ lên chuỗi. Nó xác định rõ dữ liệu nào cần công khai, ai được ghi, chi phí giao dịch bao nhiêu và ai chịu trách nhiệm khi sai. Edu-Bchain chọn lưu hash chứng chỉ thay vì họ tên, email hoặc điểm chi tiết. Cách thiết kế này cân bằng giữa khả năng kiểm chứng và quyền riêng tư, đồng thời giữ chi phí ở mức phù hợp cho đồ án.',
      },
      {
        title: 'Giới hạn của blockchain và hiểu đúng về phi tập trung',
        content:
          'Blockchain không giải quyết mọi vấn đề về tin cậy. Nó có thể chậm, tốn phí và khó thay đổi khi logic sai. Dữ liệu công khai có thể bị phân tích để suy ra thông tin cá nhân. Quyền quản trị hợp đồng, danh sách issuer và oracle vẫn là các điểm tin cậy. Nếu một tổ chức kiểm soát phần lớn quyền, hệ thống chỉ “phi tập trung” trên hình thức.\n\nHiểu đúng giới hạn giúp thiết kế trung thực hơn. Edu-Bchain ghi rõ ví issuer tập trung, chưa hỗ trợ khôi phục ví, chưa theo dõi reorg sâu và phụ thuộc RPC. Những điểm này không làm đồ án kém giá trị; chúng cho thấy người làm hiểu công nghệ đến đâu. Một báo cáo tốt nên trình bày cả kết quả đạt được và rủi ro còn lại thay vì chỉ nói blockchain là giải pháp hoàn hảo.',
      },
    ],
    questions: [
      {
        prompt: 'Blockchain phù hợp nhất với bài toán nào?',
        options: [
          'Khi chỉ một người dùng và không cần chia sẻ dữ liệu',
          'Khi nhiều bên cần chia sẻ bằng chứng mà không muốn phụ thuộc hoàn toàn vào một trung gian',
          'Khi cần lưu ảnh dung lượng lớn với chi phí thấp',
          'Khi muốn thay đổi dữ liệu lịch sử thường xuyên',
        ],
        correct_index: 1,
      },
      {
        prompt: 'Điều gì xảy ra khi chỉ thay đổi một byte trong dữ liệu đầu vào của hàm băm?',
        options: [
          'Hash giữ nguyên nếu dữ liệu cùng độ dài',
          'Hash thay đổi hoàn toàn trong hầu hết trường hợp',
          'Hash chỉ đổi ở ký tự cuối',
          'Hàm băm báo lỗi và dừng',
        ],
        correct_index: 1,
      },
      {
        prompt: 'Private key của ví Ethereum được dùng chính để làm gì?',
        options: [
          'Công khai địa chỉ nhận token',
          'Ký giao dịch hoặc thông điệp chứng minh quyền sở hữu',
          'Tăng tốc độ đồng bộ blockchain',
          'Lưu trữ metadata của NFT',
        ],
        correct_index: 1,
      },
      {
        prompt: 'Nonce trong giao dịch Ethereum có vai trò gì?',
        options: [
          'Xác định thứ tự giao dịch của một tài khoản và chống phát lại',
          'Đo lượng dữ liệu của giao dịch',
          'Thay thế chain ID khi ký',
          'Tự động tăng gas khi mạng tắc',
        ],
        correct_index: 0,
      },
      {
        prompt: 'ERC-721 là tiêu chuẩn dành cho loại tài sản nào?',
        options: [
          'Token thay thế được như ERC-20',
          'NFT có ID riêng và chủ sở hữu riêng',
          'Chứng chỉ bị khóa vĩnh viễn theo ERC-5192',
          'Giao dịch thanh toán bằng ETH',
        ],
        correct_index: 1,
      },
      {
        prompt:
          'Vì sao ứng dụng nên chờ đủ số block xác nhận trước khi kết luận giao dịch thành công?',
        options: [
          'Để giảm rủi ro giao dịch bị đảo ngược do tái tổ chức chuỗi',
          'Để giảm giá gas xuống bằng 0',
          'Để backend không cần lưu transaction hash',
          'Để người dùng không phải ký giao dịch',
        ],
        correct_index: 0,
      },
    ],
  },
  {
    title: 'Solidity thực chiến: Viết Smart Contract an toàn',
    description:
      'Khóa học dành cho người đã biết lập trình cơ bản: đi từ cú pháp Solidity, kiểu dữ liệu, event, modifier đến ERC-20, ERC-721, ERC-5192 và các lỗi bảo mật thường gặp.\n\nNội dung bám sát cách CertificateRegistry của Edu-Bchain được thiết kế, kiểm thử và triển khai trên Sepolia.',
    category: 'Lập trình',
    level: 'Trung cấp',
    pass_score: 75,
    lessons: [
      {
        title: 'Cấu trúc một hợp đồng Solidity',
        video_url: 'https://www.youtube.com/watch?v=ipwxYa-F1uY',
        content:
          'Một file Solidity thường bắt đầu bằng SPDX license và pragma phiên bản. Tiếp theo là contract, nơi khai báo biến trạng thái, constructor, modifier, event và hàm. Constructor chạy một lần khi triển khai; biến trạng thái được lưu trong storage của hợp đồng và tốn gas khi thay đổi.\n\nCần pin phiên bản compiler trong dự án để kết quả biên dịch tái lập được. Với OpenZeppelin, nên khóa phiên bản thư viện và đọc kỹ hợp đồng kế thừa. Một hợp đồng nhỏ nhưng rõ ràng dễ kiểm thử và audit hơn một hợp đồng lớn chứa nhiều logic không cần thiết. Trong đồ án, CertificateRegistry giữ trạng thái tối thiểu và tách phần nội dung sang PostgreSQL.',
      },
      {
        title: 'Kiểu dữ liệu, biến trạng thái và hàm',
        content:
          'Solidity có các kiểu số nguyên có dấu và không dấu, address, bool, bytes, string và kiểu do người dùng định nghĩa. Từ 0.8, phép toán số nguyên tự kiểm tra tràn số và revert khi vượt giới hạn. Vị trí dữ liệu memory, storage và calldata quyết định chi phí và khả năng thay đổi.\n\nTham số calldata chỉ đọc và thường rẻ hơn memory; storage là nơi lưu lâu dài và tốn gas nhất. Hàm view không thay đổi trạng thái, có thể gọi miễn phí qua eth_call. Hàm pure không đọc trạng thái. Việc đặt tên rõ ràng và giữ hàm ngắn giúp giảm lỗi logic, đặc biệt khi hợp đồng xử lý quyền và tài sản.',
      },
      {
        title: 'Mapping, struct và event',
        content:
          'Mapping lưu cặp khóa-giá trị và không thể liệt kê toàn bộ khóa nếu không có cấu trúc phụ. Struct gom nhiều trường liên quan, ví dụ Certificate gồm digest, issuer, issuedAt và revoked. Event ghi log ra ngoài storage, giúp ứng dụng theo dõi thay đổi mà không cần đọc toàn bộ trạng thái.\n\nEvent có indexed để tìm kiếm theo chủ đề. Tuy nhiên, event không thay thế storage nếu hợp đồng cần đọc lại dữ liệu. Một thiết kế tốt thường lưu trạng thái tối thiểu trong storage và phát event cho các thay đổi quan trọng. Khi kiểm thử, cần kiểm tra cả giá trị trả về và event để bảo đảm giao dịch thực sự phát sinh đúng bằng chứng.',
      },
      {
        title: 'Visibility, modifier và kiểm soát quyền',
        content:
          'Solidity có public, external, internal và private cho hàm và biến. Public tạo getter tự động; external thường rẻ hơn cho tham số calldata; internal cho phép hợp đồng con gọi; private chỉ trong hợp đồng hiện tại. Không có visibility nào bảo vệ dữ liệu on-chain khỏi người đọc trực tiếp.\n\nModifier là cách đóng gói điều kiện kiểm tra trước khi chạy hàm. onlyOwner thường được dùng cho thao tác quản trị. Với quyền quan trọng, nên dùng Ownable2Step để tránh chuyển nhầm địa chỉ. Kiểm soát quyền phải được kiểm thử bằng trường hợp âm: ví không có quyền, owner cũ sau khi chuyển giao và issuer đã bị tắt.',
      },
      {
        title: 'Kế thừa và thư viện OpenZeppelin',
        content:
          'Kế thừa cho phép hợp đồng mở rộng hành vi từ hợp đồng khác. Cần hiểu thứ tự kế thừa, override và super để tránh logic không mong muốn. OpenZeppelin cung cấp ERC-20, ERC-721, Ownable, Base64 và các tiện ích đã được kiểm thử rộng rãi.\n\nKhông nên tự viết lại các chuẩn phổ biến nếu không có lý do đặc biệt. Tuy nhiên, thư viện không thay thế việc hiểu logic. Cần pin phiên bản, đọc thay đổi giữa các bản và kiểm tra interface. Trong CertificateRegistry, ERC721 và Ownable2Step được kế thừa, còn Base64 và Strings hỗ trợ metadata on-chain. Việc giữ phiên bản 5.0.2 giúp kết quả biên dịch và hành vi ổn định.',
      },
      {
        title: 'ERC-20: Token chuẩn và các cạm bẫy',
        content:
          'ERC-20 định nghĩa totalSupply, balanceOf, transfer, allowance, approve và transferFrom. Token có thể đại diện cho điểm thưởng, quyền truy cập hoặc tài sản trong ứng dụng. Chuẩn này đơn giản nhưng có nhiều cạm bẫy khi tích hợp.\n\nCạm bẫy nổi tiếng là approve race: người dùng thay đổi allowance từ giá trị lớn sang giá trị khác có thể bị chi tiêu cả hai lần nếu giao dịch chen giữa. Cách xử lý là yêu cầu đặt allowance về 0 trước hoặc dùng hàm tăng/giảm allowance. Không nên giả định mọi token ERC-20 đều trả về bool giống nhau; một số token cũ không tuân thủ đầy đủ. Khi tích hợp bên thứ ba, cần kiểm tra địa chỉ hợp đồng và decimals.',
      },
      {
        title: 'ERC-721: NFT và metadata',
        content:
          'ERC-721 gắn mỗi token với một ID duy nhất và một chủ sở hữu. Các hàm quan trọng gồm ownerOf, balanceOf, safeTransferFrom, approve và tokenURI. safeMint kiểm tra hợp đồng nhận có triển khai onERC721Received hay không, tránh mint vào địa chỉ không thể xử lý token.\n\nMetadata thường là JSON chứa name, description, image và attributes. tokenURI có thể trỏ tới IPFS, HTTP hoặc data URI. Nếu dùng data URI, hợp đồng tự sinh metadata và ảnh, giảm phụ thuộc dịch vụ ngoài nhưng làm tăng chi phí đọc và kích thước. Cần kiểm tra ownerOf và tokenURI sau khi mint, đồng thời bảo đảm metadata không chứa thông tin cá nhân nhạy cảm.',
      },
      {
        title: 'ERC-5192: Soulbound token',
        content:
          'ERC-5192 mở rộng ERC-721 với khái niệm token bị khóa. Hàm locked(tokenId) trả về true nếu token không thể chuyển nhượng. Đây là chuẩn phù hợp với chứng chỉ, huy hiệu hoặc danh tính gắn với một người và không nên bị bán.\n\nĐể thực sự khóa, hợp đồng phải chặn chuyển nhượng và phê duyệt. CertificateRegistry ghi đè _update để từ chối mọi thay đổi chủ sở hữu sau mint, đồng thời cho approve và setApprovalForAll revert. Revoke chỉ đánh dấu mất hiệu lực, không burn và không chuyển token. Cần kiểm thử cả trước và sau thu hồi: token vẫn thuộc ví, vẫn locked và metadata chuyển sang REVOKED.',
      },
      {
        title: 'Kiểm thử hợp đồng với Ganache và ethers',
        content:
          'Kiểm thử hợp đồng cần chạy trên EVM thật hoặc môi trường mô phỏng sát thực tế. Ganache cung cấp chain ID tùy chọn, tài khoản thử và block tức thời. ethers giúp deploy, gọi hàm, ký và đọc receipt. Bộ test nên kiểm tra trạng thái, event và các trường hợp revert.\n\nKhông chỉ kiểm tra luồng thành công. Cần thử ví không có quyền, cấp trùng ID, digest rỗng, recipient zero, chuyển nhượng token soulbound và thu hồi lặp. Với lỗi revert, nên kiểm tra đúng custom error thay vì chỉ bắt “có lỗi”. Kết quả test trên EVM cục bộ không chứng minh đã triển khai thành công trên Sepolia; cần thêm smoke test testnet và đối chiếu receipt/event.',
      },
      {
        title: 'Lỗi bảo mật phổ biến',
        content:
          'Reentrancy xảy ra khi hợp đồng gọi bên ngoài trước khi cập nhật trạng thái, cho phép bên ngoài gọi lại và khai thác. Cách phòng là checks-effects-interactions và reentrancy guard. Lỗi kiểm soát quyền thường do thiếu modifier hoặc dùng tx.origin thay vì msg.sender. Lỗi số học đã giảm từ Solidity 0.8 nhưng vẫn cần hiểu phép chia và dấu.\n\nCác lỗi khác gồm front-running, oracle manipulation, lộ private key và cấu hình sai mạng. Không có công cụ nào thay thế việc đọc code và mô hình hóa tấn công. Với hợp đồng nhỏ, nên giữ bề mặt tấn công tối thiểu, không thêm nâng cấp phức tạp nếu chưa cần. Mọi thay đổi quyền và logic cấp phát phải có test âm và audit nội bộ.',
      },
      {
        title: 'Tối ưu gas và thiết kế dữ liệu',
        content:
          'Gas là chi phí thực thi. Ghi storage tốn hơn đọc, tạo storage mới tốn hơn cập nhật. Đóng gói biến nhỏ vào cùng slot có thể tiết kiệm, nhưng đôi khi làm code khó đọc. Dùng calldata cho tham số chỉ đọc, tránh vòng lặp không giới hạn và cân nhắc event thay cho dữ liệu không cần đọc lại.\n\nTối ưu gas không nên đánh đổi tính đúng đắn hoặc khả năng kiểm thử. Với đồ án, chi phí mint một NFT nhỏ hơn nhiều so với việc lưu toàn bộ nội dung chứng chỉ on-chain. Thiết kế đúng là chỉ ghi hash và trạng thái tối thiểu. Trước khi tối ưu, hãy đo gas thực tế bằng estimateGas và receipt, sau đó mới thay đổi cấu trúc dữ liệu.',
      },
      {
        title: 'Deploy, xác minh và bảo trì',
        content:
          'Deploy hợp đồng là gửi giao dịch tạo bytecode. Cần kiểm tra chain ID, constructor, owner ban đầu và lưu lại địa chỉ, transaction hash, block. Sau deploy, nên xác minh source trên explorer và kiểm tra bytecode tồn tại. Không nên deploy lại chỉ vì ứng dụng chưa khởi động; hãy kiểm tra giao dịch cũ trước.\n\nHợp đồng bất biến có nghĩa logic không thể sửa dễ dàng. Muốn nâng cấp, thường phải deploy hợp đồng mới và giữ danh sách registry cũ để xác minh dữ liệu lịch sử. Cần hoàn tất hàng đợi giao dịch cũ trước khi đổi địa chỉ. Bảo trì gồm theo dõi issuer, số dư ví, quyền owner, event bất thường và quy trình thu hồi khi phát hiện sai sót.',
      },
    ],
    questions: [
      {
        prompt: 'Khi nào nên dùng calldata thay vì memory cho tham số hàm?',
        options: [
          'Khi tham số chỉ đọc và không cần sao chép vào bộ nhớ',
          'Khi cần sửa tham số bên trong hàm',
          'Khi tham số là biến trạng thái',
          'Khi muốn lưu tham số vĩnh viễn vào storage',
        ],
        correct_index: 0,
      },
      {
        prompt: 'Modifier onlyOwner chủ yếu bảo vệ điều gì?',
        options: [
          'Chặn mọi người đọc dữ liệu on-chain',
          'Giới hạn hàm chỉ được gọi bởi chủ sở hữu hợp đồng',
          'Tự động tăng gas khi gọi hàm',
          'Mã hóa tham số đầu vào',
        ],
        correct_index: 1,
      },
      {
        prompt: 'Vì sao approve race trong ERC-20 nguy hiểm?',
        options: [
          'Vì allowance có thể bị chi tiêu theo cả giá trị cũ và mới nếu giao dịch chen giữa',
          'Vì ERC-20 không có hàm transfer',
          'Vì token ERC-20 không thể chia nhỏ',
          'Vì approve luôn làm mất token',
        ],
        correct_index: 0,
      },
      {
        prompt: 'Cơ chế nào khiến token ERC-5192 không thể chuyển nhượng?',
        options: [
          'Chỉ cần đặt tên token là Soulbound',
          'Chặn _update và các hàm approve/setApprovalForAll',
          'Xóa token khỏi storage sau khi mint',
          'Yêu cầu người nhận trả phí gas gấp đôi',
        ],
        correct_index: 1,
      },
      {
        prompt: 'Cách phòng reentrancy phổ biến là gì?',
        options: [
          'Gọi bên ngoài trước rồi mới cập nhật trạng thái',
          'Áp dụng checks-effects-interactions và reentrancy guard',
          'Dùng tx.origin để xác thực người gọi',
          'Tăng gas limit thật cao',
        ],
        correct_index: 1,
      },
      {
        prompt: 'Vì sao không nên dùng tx.origin để kiểm tra quyền?',
        options: [
          'Vì tx.origin không tồn tại trong Solidity',
          'Vì nó có thể bị lợi dụng qua hợp đồng trung gian trong tấn công phishing',
          'Vì tx.origin chỉ hoạt động trên Sepolia',
          'Vì tx.origin luôn trả về địa chỉ zero',
        ],
        correct_index: 1,
      },
    ],
  },
  {
    title: 'Xây dựng DApp với Next.js và Ethereum',
    description:
      'Khóa học thực hành cho lập trình viên frontend/backend: kết nối ví, đọc ghi hợp đồng, quản lý trạng thái giao dịch, xác thực bằng chữ ký, hiển thị NFT và vận hành DApp an toàn.\n\nVí dụ xuyên suốt là một ứng dụng chứng chỉ số tương tự Edu-Bchain, dùng Next.js, ethers và API Rust.',
    category: 'Web3',
    level: 'Trung cấp',
    pass_score: 75,
    lessons: [
      {
        title: 'Kiến trúc một DApp',
        content:
          'DApp thường gồm giao diện web, ví người dùng, RPC provider, hợp đồng on-chain và backend nghiệp vụ. Giao diện không nên giữ private key. Ví ký giao dịch hoặc thông điệp; backend xác minh chữ ký và thực hiện các thao tác cần quyền. RPC là cửa ngõ đọc ghi blockchain và cũng là điểm phụ thuộc bên ngoài.\n\nCần vẽ rõ ranh giới tin cậy: dữ liệu nào từ người dùng, dữ liệu nào từ backend, dữ liệu nào đọc trực tiếp từ chain. Một DApp tốt không che giấu lỗi RPC hoặc kết luận hợp lệ khi chưa đọc được bằng chứng. Kiến trúc của Edu-Bchain tách Next.js, Rust API, PostgreSQL và worker ký giao dịch. Cách tách này giúp bảo vệ khóa issuer và giữ logic nghiệp vụ dễ kiểm thử hơn.',
      },
      {
        title: 'Kết nối ví bằng EIP-1193',
        content:
          'EIP-1193 định nghĩa giao diện provider mà ví như MetaMask inject vào trình duyệt. Ứng dụng gọi request để lấy tài khoản, chuyển mạng hoặc gửi giao dịch. Ví có thể phát event accountsChanged và chainChanged; giao diện phải cập nhật trạng thái khi người dùng đổi tài khoản hoặc mạng.\n\nKhông nên giả định window.ethereum luôn tồn tại. Cần có trạng thái “chưa cài ví” và hướng dẫn rõ ràng. Trước khi ký, kiểm tra chain ID mong muốn, thường là Sepolia 11155111. Nếu ví đang ở mạng khác, yêu cầu chuyển mạng hoặc hiển thị cảnh báo. Không tự động ký giao dịch khi người dùng chưa xem nội dung; mọi hành động quan trọng cần có bước xác nhận.',
      },
      {
        title: 'Đọc dữ liệu hợp đồng với ethers',
        content:
          'ethers cung cấp Provider để đọc trạng thái và Signer để ký. Với hàm view, ứng dụng dùng contract.function() hoặc eth_call, không tạo giao dịch và không tốn gas. Có thể chỉ định blockTag để đọc ở block cụ thể, hữu ích khi cần trạng thái ổn định thay vì latest.\n\nKhi đọc dữ liệu quan trọng, nên kiểm tra cả block number và hash để phát hiện thay đổi bất thường. Không nên tin hoàn toàn vào cache phía client. Với NFT, cần đọc ownerOf, locked và tokenURI; với chứng chỉ, cần đọc digest, issuer và revoked. Kết quả đọc chain là bằng chứng tại thời điểm gọi, không phải bảo đảm vĩnh viễn. Giao diện nên hiển thị thời điểm kiểm tra để người dùng hiểu ngữ cảnh.',
      },
      {
        title: 'Ghi dữ liệu và ký giao dịch',
        content:
          'Ghi dữ liệu cần Signer và một giao dịch. Ứng dụng chuẩn bị calldata, ước lượng gas, gửi giao dịch và chờ receipt. Ví sẽ hiển thị nội dung giao dịch để người dùng xác nhận. Không nên tự động điền địa chỉ hợp đồng từ nguồn không tin cậy hoặc cho phép thay đổi địa chỉ nhận mà không kiểm tra.\n\nSau khi gửi, cần phân biệt transaction hash với receipt. Hash chỉ chứng minh giao dịch đã được gửi; receipt mới cho biết thành công hay thất bại. Giao dịch có thể pending lâu do gas thấp hoặc nonce kẹt. Giao diện nên hiển thị trạng thái rõ ràng và cho phép tra explorer. Với hệ thống có backend ký thay, người dùng không cần ETH nhưng vẫn cần thấy bằng chứng giao dịch trên chain.',
      },
      {
        title: 'Quản lý trạng thái giao dịch',
        content:
          'Một giao dịch trải qua các trạng thái như chuẩn bị, đã ký, đã gửi, đã vào block, đủ xác nhận hoặc thất bại. Giao diện cần ánh xạ trạng thái kỹ thuật sang ngôn ngữ dễ hiểu và không hiển thị “thành công” quá sớm. Nếu backend có outbox, trạng thái DB có thể khác trạng thái chain tại một thời điểm.\n\nNên hiển thị nguồn của từng trạng thái: DB, receipt hay đọc hợp đồng. Khi người dùng bấm làm mới, ứng dụng nên đọc lại chain thay vì chỉ đọc cache. Với thao tác thu hồi, cần phân biệt “đã gửi yêu cầu”, “đang chờ xác nhận” và “đã thu hồi trên chain”. Cách trình bày trung thực giúp tránh hiểu nhầm và tăng độ tin cậy của sản phẩm.',
      },
      {
        title: 'Xử lý lỗi RPC và retry',
        content:
          'RPC có thể timeout, trả lỗi tạm thời hoặc bị giới hạn tần suất. Không nên coi timeout là giao dịch thất bại. Với giao dịch đã ký, cần lưu hash và raw transaction để có thể tra cứu hoặc gửi lại đúng dữ liệu. Retry phải idempotent; gửi lại cùng raw transaction sẽ giữ nguyên hash và tránh cấp trùng.\n\nVới đọc dữ liệu, nên có timeout, thử lại có giới hạn và hiển thị lỗi rõ ràng. Tránh retry vô hạn làm quá tải RPC. Nếu nhiều instance cùng ghi, cần cơ chế khóa hoặc hàng đợi để tránh xung đột nonce. Edu-Bchain dùng PostgreSQL advisory lock và worker đơn ký. Đây là ví dụ về việc giải quyết nhất quán ở tầng hệ thống thay vì chỉ thêm nút “thử lại” trên giao diện.',
      },
      {
        title: 'Bảo vệ khóa và biến môi trường',
        content:
          'Private key không bao giờ được gửi xuống trình duyệt hoặc lưu trong localStorage. Biến môi trường phía server chỉ nên đọc ở server component, route handler hoặc backend. Với Next.js, biến không có tiền tố NEXT_PUBLIC không bị đưa vào bundle client, nhưng vẫn cần kiểm tra cấu hình và log. Không in khóa ra console, không commit file .env.\n\nRPC URL có thể chứa API key; cũng cần bảo vệ tương tự. Proxy cùng origin giúp trình duyệt không gọi trực tiếp backend nội bộ và giảm rò rỉ cấu hình. Tuy nhiên proxy không thay thế xác thực. Mọi endpoint quản trị vẫn phải kiểm tra quyền ở backend. Khi triển khai production, nên dùng secret manager, KMS và quy trình luân chuyển khóa thay vì file .env trên máy chủ.',
      },
      {
        title: 'Xác thực bằng chữ ký EIP-191',
        content:
          'EIP-191 định nghĩa cách ký thông điệp có tiền tố, giúp tránh nhầm với giao dịch. Ứng dụng tạo thông điệp chứa domain, địa chỉ, chain ID, nonce và thời hạn. Người dùng ký bằng ví; backend khôi phục địa chỉ và so sánh với địa chỉ yêu cầu. Nonce phải dùng một lần và có hạn để chống replay.\n\nThông điệp cần rõ mục đích, ví dụ “liên kết ví với tài khoản”, và không chứa nội dung mơ hồ có thể bị lợi dụng. Backend phải kiểm tra tài khoản đang đăng nhập, challenge còn hạn và chưa dùng. Không nhận chữ ký từ nguồn khác hoặc bỏ qua kiểm tra domain. Với ví hợp đồng, cần EIP-1271; nếu chưa hỗ trợ, phải nói rõ giới hạn thay vì tuyên bố tương thích mọi ví.',
      },
      {
        title: 'Hiển thị NFT và metadata on-chain',
        content:
          'tokenURI trả về một URI. Với data URI, ứng dụng cần decode Base64 và parse JSON an toàn. Ảnh có thể là SVG Base64; cần tránh chèn trực tiếp HTML từ nguồn không tin cậy. Nếu metadata trỏ tới HTTP, cần xử lý lỗi, cache và CORS. Không nên hiển thị metadata như bằng chứng nếu chưa kiểm tra ownerOf và trạng thái hợp đồng.\n\nTrong Edu-Bchain, metadata và SVG được sinh trực tiếp từ trạng thái hợp đồng. Trạng thái VALID/REVOKED phản ánh cờ revoked. Tuy nhiên, người xác minh vẫn phải kiểm tra digest và registry tin cậy. Hình ảnh đẹp chỉ là lớp trình bày. Một NFT cũ có thể trông hợp lệ nhưng thuộc hợp đồng giả; cần đối chiếu địa chỉ hợp đồng và chain ID.',
      },
      {
        title: 'Xác minh công khai và QR',
        content:
          'Trang xác minh công khai nhận mã chứng chỉ, dựng lại payload, tính hash và so sánh với dữ liệu chain. Kết quả cần phân biệt hợp lệ, bị sửa, đã thu hồi, đang chờ, chưa có trên chuỗi và không đọc được RPC. Không được trả “hợp lệ” khi chưa đủ bằng chứng. QR chỉ là cách chia sẻ liên kết, không phải bằng chứng tự thân.\n\nNên hiển thị contract address, chain ID, transaction hash và thời điểm đọc chain. Người dùng có thể tải bằng chứng JSON và in PDF, nhưng tài liệu tải xuống vẫn cần được kiểm tra độc lập. Với chứng chỉ NFT, kiểm tra thêm ownerOf, locked và metadata. Nếu registry không nằm trong danh sách tin cậy, kết quả phải là untrusted_registry dù hash khớp.',
      },
      {
        title: 'Kiểm thử DApp',
        content:
          'Kiểm thử DApp cần nhiều tầng: unit cho hàm thuần, integration cho API và database, contract test trên EVM, E2E cho luồng người dùng. Mock RPC giúp kiểm tra lỗi mạng nhưng không thay thế test với chain thật. Với giao dịch, cần kiểm tra idempotency, restart worker và phát hiện sửa dữ liệu.\n\nBộ test nên có trường hợp âm: sai chữ ký, challenge hết hạn, ví trùng, thiếu quyền, thiếu xác nhận, registry giả và RPC lỗi. Test trên Sepolia có chi phí và rủi ro riêng; chỉ chạy khi có opt-in và dùng database tách biệt. Kết quả test phải được ghi lại cùng ngày, môi trường và transaction hash để người khác có thể đối chiếu.',
      },
      {
        title: 'Triển khai và vận hành DApp',
        video_url: 'https://www.youtube.com/watch?v=gyMwXuJrbJQ',
        content:
          'Triển khai DApp gồm build frontend, cấu hình API URL, HTTPS, cookie Secure và reverse proxy. Backend cần database, migrations, worker và health check. Không public database ra Internet. Nên có log, metric, cảnh báo số dư ví issuer và hàng đợi giao dịch. Một health check đơn giản không đủ để biết worker còn sống.\n\nKhi nâng cấp hợp đồng, cần hoàn tất hàng đợi cũ, thêm địa chỉ cũ vào trusted list và cập nhật cấu hình. Luôn có kế hoạch rollback và backup database. Với đồ án, môi trường local và Sepolia là đủ để trình diễn; production thật cần thêm audit, KMS, giám sát và quy trình ứng cứu sự cố. Ghi rõ giới hạn giúp người đánh giá hiểu sản phẩm đang ở mức nào.',
      },
    ],
    questions: [
      {
        prompt: 'Vì sao private key không được đặt trong frontend?',
        options: [
          'Vì frontend không thể đọc biến môi trường',
          'Vì mọi dữ liệu gửi xuống trình duyệt đều có thể bị người dùng hoặc mã độc đọc',
          'Vì private key chỉ dùng trên Sepolia',
          'Vì frontend không hỗ trợ ký giao dịch',
        ],
        correct_index: 1,
      },
      {
        prompt: 'eth_call khác eth_sendTransaction ở điểm nào?',
        options: [
          'eth_call chỉ đọc trạng thái và không tạo giao dịch tốn gas',
          'eth_call luôn thay đổi storage',
          'eth_sendTransaction không cần chữ ký',
          'eth_call chỉ dùng cho NFT',
        ],
        correct_index: 0,
      },
      {
        prompt: 'Vì sao cần chờ receipt thay vì chỉ kiểm tra transaction hash?',
        options: [
          'Vì hash chỉ chứng minh giao dịch đã gửi, chưa chứng minh đã thực thi thành công',
          'Vì receipt rẻ hơn hash',
          'Vì hash không tồn tại trên Sepolia',
          'Vì receipt chứa private key',
        ],
        correct_index: 0,
      },
      {
        prompt: 'EIP-191 thường được dùng để làm gì trong DApp?',
        options: [
          'Ký thông điệp xác thực mà không tạo giao dịch on-chain',
          'Nén dữ liệu blockchain',
          'Tạo địa chỉ hợp đồng mới',
          'Tăng tốc độ đồng bộ block',
        ],
        correct_index: 0,
      },
      {
        prompt: 'tokenURI của NFT trả về thông tin gì?',
        options: [
          'URI trỏ tới metadata của token',
          'Private key của chủ sở hữu',
          'Gas price hiện tại',
          'Danh sách tất cả giao dịch của ví',
        ],
        correct_index: 0,
      },
      {
        prompt: 'Khi RPC không đọc được dữ liệu, trang xác minh nên kết luận thế nào?',
        options: [
          'Chứng chỉ hợp lệ vì đã từng được cấp',
          'Chưa thể xác minh và hướng dẫn thử lại',
          'Chứng chỉ giả',
          'Tự động thu hồi chứng chỉ',
        ],
        correct_index: 1,
      },
    ],
  },
  {
    title: 'Bảo mật Web3 và quản lý tài sản số',
    description:
      'Khóa học nâng cao về mô hình mối đe dọa, phishing, quản lý khóa, multisig, lỗi smart contract, oracle, bảo mật backend và quy trình ứng cứu sự cố.\n\nPhù hợp với người phát triển DApp, vận hành ví issuer hoặc chuẩn bị bảo vệ đồ án có yếu tố blockchain.',
    category: 'Bảo mật',
    level: 'Nâng cao',
    pass_score: 80,
    lessons: [
      {
        title: 'Mô hình mối đe dọa trong Web3',
        content:
          'Bảo mật bắt đầu bằng việc xác định tài sản cần bảo vệ: khóa, quyền issuer, dữ liệu người dùng, uy tín chứng chỉ và số dư ví. Tác nhân có thể là người dùng tò mò, kẻ lừa đảo, người vận hành sai, nhà cung cấp RPC hoặc chủ hợp đồng độc hại. Mỗi ranh giới tin cậy cần được mô tả rõ.\n\nMô hình STRIDE giúp phân loại giả mạo, sửa đổi, chối bỏ, lộ thông tin, từ chối dịch vụ và leo thang quyền. Với Web3, cần thêm rủi ro mất khóa, phê duyệt độc hại, oracle thao túng và reorg. Một mô hình mối đe dọa tốt không cần dài; nó cần chỉ ra tài sản nào quan trọng, ai có thể tấn công và biện pháp nào thực sự được triển khai.',
      },
      {
        title: 'Phishing và phê duyệt độc hại',
        content:
          'Phishing Web3 thường dùng trang giả, quảng cáo độc hại hoặc tin nhắn giả danh dự án. Người dùng bị dụ ký thông điệp hoặc phê duyệt token cho địa chỉ của kẻ tấn công. Với NFT, phê duyệt setApprovalForAll có thể cho phép chuyển toàn bộ bộ sưu tập. Với token, allowance lớn có thể bị rút cạn.\n\nPhòng tránh bằng cách kiểm tra domain, địa chỉ hợp đồng và nội dung giao dịch trước khi ký. Không ký thông điệp mơ hồ hoặc yêu cầu “xác minh ví” bằng seed phrase. Định kỳ thu hồi approval không dùng. Ví multisig và ví lạnh giảm thiệt hại nếu một thiết bị bị xâm nhập. Giáo dục người dùng là biện pháp quan trọng nhất vì giao dịch on-chain thường không thể hoàn tác.',
      },
      {
        title: 'Quản lý khóa: hot wallet, cold wallet, multisig',
        content:
          'Hot wallet kết nối Internet, thuận tiện cho số tiền nhỏ và thao tác thường xuyên. Cold wallet giữ khóa offline, phù hợp với tài sản lớn. Multisig yêu cầu nhiều chữ ký từ nhiều người hoặc thiết bị, giảm rủi ro một khóa bị lộ. MPC chia khóa thành nhiều phần mà không tạo seed phrase duy nhất.\n\nKhông có lựa chọn nào miễn nhiễm. Multisig vẫn có thể bị tấn công nếu đa số người ký bị lừa hoặc thiết bị bị chiếm. Cần phân tách vai trò, quy trình phê duyệt và nhật ký. Với đồ án, ví issuer trong biến môi trường là điểm yếu đã biết. Báo cáo nên nêu rõ hướng nâng cấp lên KMS/HSM, multisig và luân chuyển khóa trước khi dùng cho tài sản thật.',
      },
      {
        title: 'Bảo vệ seed phrase và thiết bị',
        content:
          'Seed phrase là chìa khóa cuối cùng để khôi phục ví. Không lưu trong ảnh, email, cloud note hoặc repository. Không nhập vào website, chatbot hay tiện ích không rõ nguồn gốc. Nên ghi ra giấy hoặc dùng ví phần cứng, cất ở nơi an toàn và có phương án dự phòng khi mất thiết bị.\n\nMã độc có thể đọc clipboard, chụp màn hình hoặc thay địa chỉ ví. Khi chuyển tài sản, nên kiểm tra toàn bộ địa chỉ, không chỉ vài ký tự đầu cuối. Dùng thiết bị riêng cho giao dịch lớn và cập nhật hệ điều hành. Không chia sẻ seed phrase với “nhân viên hỗ trợ”; không có tổ chức hợp pháp nào cần seed phrase của bạn.',
      },
      {
        title: 'Kiểm tra giao dịch trước khi ký',
        content:
          'Trước khi ký, cần đọc địa chỉ hợp đồng, hàm được gọi, giá trị, gas và tác động dự kiến. Ví tốt sẽ hiển thị các trường này, nhưng người dùng vẫn phải kiểm tra. Có thể mô phỏng giao dịch bằng eth_call hoặc công cụ mô phỏng để xem thay đổi trạng thái. Nếu ví hiển thị “tương tác không xác định”, nên dừng lại.\n\nĐịa chỉ giống nhau vài ký tự đầu có thể là bẫy. Hợp đồng có thể dùng proxy hoặc tự hủy để thay đổi hành vi. Không ký giao dịch từ liên kết không rõ nguồn. Với thao tác quản trị như đổi owner hoặc cấp issuer, nên kiểm tra hai lần và có người thứ hai xác nhận. Giao dịch on-chain không có nút hoàn tác.',
      },
      {
        title: 'Reentrancy và lỗi Solidity',
        content:
          'Reentrancy xảy ra khi hợp đồng gọi bên ngoài trước khi cập nhật trạng thái. Bên ngoài có thể gọi lại hàm và khai thác trạng thái cũ. Cách phòng là cập nhật trạng thái trước khi gọi bên ngoài, dùng reentrancy guard và giới hạn quyền gọi. Cần kiểm tra cả hàm nhận ETH và các callback ERC-721.\n\nCác lỗi khác gồm kiểm soát quyền sai, dùng tx.origin, thiếu kiểm tra đầu vào, lặp không giới hạn, phụ thuộc timestamp và random không an toàn. Solidity 0.8 giảm lỗi tràn số nhưng không loại bỏ logic sai. Kiểm thử nên có trường hợp tấn công và assert đúng custom error. Audit nội bộ và test tự động giúp phát hiện sớm nhưng không thay thế đánh giá độc lập.',
      },
      {
        title: 'Oracle manipulation và flash loan',
        content:
          'Hợp đồng không tự biết giá thị trường hoặc dữ liệu ngoài chuỗi. Oracle đưa dữ liệu vào, nhưng có thể bị thao túng nếu chỉ dựa vào một nguồn thanh khoản mỏng. Flash loan cho phép vay và trả trong một giao dịch, tạo điều kiện thao túng giá tạm thời. Giao thức thiếu bảo vệ có thể cho phép rút tài sản với giá sai.\n\nPhòng tránh bằng TWAP, nhiều nguồn dữ liệu, kiểm tra độ lệch, circuit breaker và giới hạn thay đổi trong một khoảng thời gian. Không dùng giá spot từ một pool duy nhất cho quyết định tài chính quan trọng. Với đồ án giáo dục, oracle có thể không cần; nếu có, phải ghi rõ giả định và rủi ro. Đừng thêm oracle chỉ để sản phẩm trông “Web3” hơn.',
      },
      {
        title: 'Bảo mật backend và API',
        content:
          'Backend giữ dữ liệu nghiệp vụ và khóa ký, nên là mục tiêu tấn công quan trọng. Cần xác thực, phân quyền, kiểm tra đầu vào, giới hạn request và log an toàn. SQL injection phòng bằng bind parameter. SSRF phòng bằng danh sách đích cho phép. Không trả lỗi nội bộ hoặc stack trace cho người dùng.\n\nCookie nên HttpOnly, SameSite và Secure khi HTTPS. Mutation cần kiểm tra Origin để giảm CSRF. Rate limit nên đặt ở tầng phù hợp và có phương án phân tán khi scale. Secret không nằm trong source, log hoặc response. Endpoint quản trị phải kiểm tra quyền ở server, không dựa vào việc ẩn nút trên giao diện.',
      },
      {
        title: 'Bảo vệ ví issuer và KMS/HSM',
        content:
          'Ví issuer có quyền cấp và thu hồi chứng chỉ. Nếu khóa bị lộ, kẻ tấn công có thể tạo chứng chỉ giả hoặc thu hồi chứng chỉ hợp lệ. Không dùng chung ví issuer với ví cá nhân. Không đặt private key trong frontend, repository hoặc file chia sẻ. Giới hạn quyền issuer theo nhu cầu và theo dõi mọi giao dịch bất thường.\n\nProduction nên dùng KMS/HSM hoặc multisig, với quy trình phê duyệt và luân chuyển khóa. Có thể tách ví cấp và ví thu hồi nếu cần. Ghi log ai đã yêu cầu, ai đã ký và giao dịch nào được gửi. Thiết lập cảnh báo số dư thấp, nonce bất thường và job thất bại. Không bao giờ “sửa database” để giả lập giao dịch thành công.',
      },
      {
        title: 'Ứng cứu sự cố',
        content:
          'Khi nghi ngờ lộ khóa hoặc giao dịch bất thường, cần bình tĩnh xác minh trước khi hành động. Kiểm tra log, transaction hash, quyền issuer và số dư. Nếu khóa issuer bị lộ, tắt quyền issuer, chuyển owner nếu có thể và thông báo cho người dùng. Nếu chỉ một chứng chỉ sai, thu hồi có kiểm soát và lưu bằng chứng.\n\nỨng cứu sự cố gồm phát hiện, khoanh vùng, loại bỏ nguyên nhân, khôi phục và đánh giá sau sự cố. Không xóa log hoặc sửa dữ liệu để che giấu. Ghi rõ thời gian, người thực hiện và ảnh hưởng. Sau sự cố, cập nhật quy trình, bổ sung test và thông báo minh bạch. Một sự cố được xử lý tốt có thể củng cố niềm tin hơn là che giấu.',
      },
      {
        title: 'Audit, bug bounty và kiểm thử',
        content:
          'Audit là đánh giá độc lập về thiết kế và mã. Trước audit, cần có scope rõ, tài liệu kiến trúc, mô hình mối đe dọa và test. Công cụ phân tích tĩnh có thể phát hiện lỗi quen thuộc nhưng không hiểu đầy đủ logic nghiệp vụ. Kiểm thử động và đánh giá thủ công vẫn cần thiết.\n\nBug bounty khuyến khích người bên ngoài báo lỗi có trách nhiệm. Cần có kênh liên lạc, phạm vi và chính sách công bố. Với đồ án, audit đầy đủ có thể ngoài khả năng; nhưng vẫn nên chạy test, review chéo, kiểm tra dependency và ghi rõ giới hạn. Không tuyên bố “đã audit” nếu chỉ chạy một công cụ quét tự động.',
      },
      {
        title: 'Checklist bảo mật trước khi triển khai',
        content:
          'Trước khi triển khai, kiểm tra quyền owner/issuer, địa chỉ hợp đồng, chain ID, bytecode và số dư ví. Xác nhận không có private key trong source, log hoặc bundle frontend. Kiểm tra HTTPS, cookie Secure, CORS, rate limit và quyền endpoint. Chạy test âm cho sửa dữ liệu, registry giả, chữ ký sai và RPC lỗi.\n\nSau triển khai, theo dõi giao dịch, job, số dư, log lỗi và backup. Có kế hoạch ứng cứu khi mất khóa hoặc phát hiện giao dịch lạ. Ghi lại phiên bản hợp đồng, thời điểm deploy và người phê duyệt. Checklist không bảo đảm an toàn tuyệt đối, nhưng giúp tránh các lỗi phổ biến và tạo thói quen vận hành có trách nhiệm.',
      },
    ],
    questions: [
      {
        prompt: 'Phê duyệt setApprovalForAll cho một địa chỉ lạ có rủi ro gì?',
        options: [
          'Không có rủi ro vì NFT không thể chuyển nhượng',
          'Địa chỉ đó có thể chuyển toàn bộ NFT trong bộ sưu tập của bạn',
          'Chỉ làm tăng gas của giao dịch tiếp theo',
          'Tự động khóa ví của bạn',
        ],
        correct_index: 1,
      },
      {
        prompt: 'Multisig giảm rủi ro chính nào?',
        options: [
          'Giảm rủi ro một khóa đơn lẻ bị lộ hoặc bị lạm dụng',
          'Loại bỏ hoàn toàn khả năng bị phishing',
          'Tự động khôi phục seed phrase',
          'Giảm giá gas về 0',
        ],
        correct_index: 0,
      },
      {
        prompt: 'Reentrancy thường xảy ra khi nào?',
        options: [
          'Khi hợp đồng gọi bên ngoài trước khi cập nhật trạng thái',
          'Khi hàm không có visibility',
          'Khi dùng Solidity 0.8',
          'Khi không phát event',
        ],
        correct_index: 0,
      },
      {
        prompt: 'Cách nào giúp giảm rủi ro oracle manipulation?',
        options: [
          'Dùng một pool thanh khoản nhỏ để lấy giá spot',
          'Dùng TWAP, nhiều nguồn dữ liệu và giới hạn thay đổi',
          'Bỏ qua kiểm tra giá để tiết kiệm gas',
          'Cho phép người dùng tự nhập giá',
        ],
        correct_index: 1,
      },
      {
        prompt: 'Khi nghi ngờ private key issuer bị lộ, hành động ưu tiên là gì?',
        options: [
          'Tiếp tục cấp chứng chỉ để không gián đoạn demo',
          'Tắt quyền issuer, kiểm tra giao dịch và thông báo/xử lý theo quy trình',
          'Gửi private key cho quản trị viên qua chat',
          'Xóa toàn bộ database',
        ],
        correct_index: 1,
      },
      {
        prompt: 'Vì sao cần audit hoặc review trước khi triển khai hợp đồng quan trọng?',
        options: [
          'Vì hợp đồng on-chain thường khó sửa sau khi deploy và lỗi có thể gây mất tài sản',
          'Vì audit làm giảm giá gas',
          'Vì audit thay thế hoàn toàn việc kiểm thử',
          'Vì mọi hợp đồng đều bắt buộc audit theo luật',
        ],
        correct_index: 0,
      },
    ],
  },
];

async function call(method, url, body, cookie) {
  const response = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${method} ${url}: ${response.status} ${JSON.stringify(data)}`);
  }
  return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

const login = await call('POST', '/auth/login', { email: teacherEmail, password });
if (!login.cookie) throw new Error('Teacher login did not return a session cookie');
const teacher = login.cookie;
const adminLogin = await call('POST', '/auth/login', {
  email: 'admin@edubchain.local',
  password,
});
if (!adminLogin.cookie) throw new Error('Admin login did not return a session cookie');
const admin = adminLogin.cookie;
const managed = (await call('GET', '/courses?manage=true', undefined, teacher)).data;
let created = 0;
let repaired = 0;
let skipped = 0;

for (const course of courses) {
  const existing = managed.find((item) => item.title === course.title);
  if (existing) {
    const detail = (await call('GET', '/courses/' + existing.id, undefined, teacher)).data;
    const questions = (
      await call('GET', '/courses/' + existing.id + '/questions', undefined, teacher)
    ).data;
    if (
      existing.published &&
      detail.lessons.length >= course.lessons.length &&
      questions.length >= course.questions.length
    ) {
      console.log('SKIP', course.title);
      skipped += 1;
      continue;
    }
    if (existing.published) {
      console.warn(
        'WARN',
        course.title,
        'đã xuất bản nhưng thiếu nội dung; không thể sửa qua API. Hãy tạo khóa mới nếu cần.',
      );
      skipped += 1;
      continue;
    }
    for (const [index, lesson] of course.lessons.entries()) {
      if (!detail.lessons.some((item) => item.position === index + 1)) {
        await call(
          'POST',
          `/courses/${existing.id}/lessons`,
          { ...lesson, position: index + 1 },
          teacher,
        );
      }
    }
    for (const question of course.questions) {
      if (!questions.some((item) => item.prompt === question.prompt)) {
        await call('POST', `/courses/${existing.id}/questions`, question, teacher);
      }
    }
    await call('POST', `/courses/${existing.id}/publish`, { published: true }, teacher);
    await call('POST', `/admin/courses/${existing.id}/review`, { approve: true }, admin);
    console.log('REPAIRED', course.title);
    repaired += 1;
    continue;
  }
  const record = await call(
    'POST',
    '/courses',
    {
      title: course.title,
      description: course.description,
      category: course.category,
      level: course.level,
      pass_score: course.pass_score,
    },
    teacher,
  );
  const courseId = record.data.id;
  for (const [index, lesson] of course.lessons.entries()) {
    await call('POST', `/courses/${courseId}/lessons`, { ...lesson, position: index + 1 }, teacher);
  }
  for (const question of course.questions) {
    await call('POST', `/courses/${courseId}/questions`, question, teacher);
  }
  await call('POST', `/courses/${courseId}/publish`, { published: true }, teacher);
  await call('POST', `/admin/courses/${courseId}/review`, { approve: true }, admin);
  console.log('CREATED', course.title, courseId);
  created += 1;
}

console.log(JSON.stringify({ created, repaired, skipped, total: courses.length }, null, 2));
