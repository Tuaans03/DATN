// Seeds realistic course reviews for enrolled demo learners. Safe to run again (upsert).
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

const accounts = {
  student: { email: 'student@edubchain.local', password: be.DEMO_PASSWORD },
  valid: { email: 'demo-nft-1795417017436@edubchain.local', password: 'DemoNft@2026' },
  revoked: { email: 'demo-nft-1795417482224@edubchain.local', password: 'DemoNft@2026' },
};

const reviews = [
  {
    account: 'student',
    title: 'Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh',
    rating: 5,
    comment:
      'Nội dung rất có hệ thống, phần ví và chữ ký giúp mình hiểu rõ hơn khi làm chứng chỉ số. Ví dụ liên hệ trực tiếp với Edu-Bchain nên dễ nhớ.',
  },
  {
    account: 'student',
    title: 'Xây dựng DApp với Next.js và Ethereum',
    rating: 4,
    comment:
      'Phần xử lý trạng thái giao dịch và retry RPC rất thực tế. Mình mong có thêm bài về indexer để theo dõi event lịch sử.',
  },
  {
    account: 'student',
    title: 'Bảo mật Web3 và quản lý tài sản số',
    rating: 4,
    comment:
      'Các tình huống phishing và quản lý khóa rất hữu ích. Nội dung nâng cao, nên học sau khi đã nắm Solidity cơ bản.',
  },
  {
    account: 'valid',
    title: 'Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh',
    rating: 5,
    comment:
      'Mình đã học xong 5 bài đầu và thấy cách giải thích Merkle tree, nonce và gas rất dễ theo dõi. Bài tập liên hệ chứng chỉ giúp hiểu bối cảnh đồ án.',
  },
  {
    account: 'valid',
    title: 'Solidity thực chiến: Viết Smart Contract an toàn',
    rating: 4,
    comment:
      'Phần ERC-5192 và kiểm thử revert rất sát với CertificateRegistry. Bài kiểm tra hơi khó nhưng đúng trọng tâm bảo mật.',
  },
  {
    account: 'revoked',
    title: 'Solidity thực chiến: Viết Smart Contract an toàn',
    rating: 4,
    comment:
      'Mình mới học 4 bài nhưng phần mapping, event và modifier đã giúp đọc code hợp đồng dễ hơn nhiều. Sẽ quay lại học tiếp phần bảo mật.',
  },
  {
    account: 'revoked',
    title: 'Bảo mật Web3 và quản lý tài sản số',
    rating: 5,
    comment:
      'Khóa học rất đáng học. Mục multisig, KMS/HSM và ứng cứu sự cố giúp mình nhìn ra các điểm tin cậy còn lại của đồ án thay vì chỉ tập trung vào code.',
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

const teacher = (
  await call('POST', '/auth/login', {
    email: 'teacher@edubchain.local',
    password: be.DEMO_PASSWORD,
  })
).cookie;
const managed = (await call('GET', '/courses?manage=true', undefined, teacher)).data;
const sessions = {};
for (const [name, account] of Object.entries(accounts)) {
  try {
    sessions[name] = (await call('POST', '/auth/login', account)).cookie;
  } catch {
    sessions[name] = null;
    console.warn('WARN bỏ qua tài khoản', name);
  }
}
let seeded = 0;
for (const review of reviews) {
  const cookie = sessions[review.account];
  if (!cookie) continue;
  const course = managed.find((item) => item.title === review.title);
  if (!course) {
    console.warn('WARN không tìm thấy khóa', review.title);
    continue;
  }
  try {
    await call(
      'POST',
      `/courses/${course.id}/reviews`,
      { rating: review.rating, comment: review.comment },
      cookie,
    );
    seeded += 1;
    console.log('REVIEW', review.account, review.title, review.rating);
  } catch (error) {
    console.warn('WARN bỏ qua đánh giá', review.account, review.title, '-', error.message);
  }
}
console.log(JSON.stringify({ seeded, total: reviews.length }, null, 2));
