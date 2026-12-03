// Creates one real, valid certificate in the running local demo database.
// Requires explicit opt-in because it sends a Sepolia transaction.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Wallet, JsonRpcProvider, Contract } from 'ethers';
import { compile } from './compile.mjs';

if (process.env.RUN_SEPOLIA_TESTS !== '1') {
  throw new Error(
    'Set RUN_SEPOLIA_TESTS=1 to create a demo certificate on public Sepolia. This sends a transaction and uses testnet ETH.',
  );
}
const shouldRevoke = process.argv.includes('--revoke');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const be = dotenv.parse(fs.readFileSync(path.join(root, 'BE/.env')));
const base = (process.env.DEMO_API_URL || 'http://127.0.0.1:8080') + '/api';
const provider = new JsonRpcProvider(be.SEPOLIA_RPC_URL, undefined, { cacheTimeout: -1 });
assert.equal((await provider.getNetwork()).chainId, 11155111n);
const registry = new Contract(be.CONTRACT_ADDRESS, compile().abi, provider);
const issuer = new Wallet(be.ISSUER_PRIVATE_KEY).address;
assert.equal(
  await registry.issuers(issuer),
  true,
  'Issuer wallet must be authorized in the configured registry',
);

async function call(method, url, body, cookie) {
  const response = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json();
  assert.ok(response.ok, `${method} ${url}: ${response.status} ${JSON.stringify(data)}`);
  return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
}
async function wait(fn, timeout = 240000, interval = 2500) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      last = error;
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
  throw new Error('Timed out: ' + (last?.message || 'waiting for confirmation'));
}
const stamp = Date.now();
const teacher = (
  await call('POST', '/auth/login', {
    email: 'teacher@edubchain.local',
    password: be.DEMO_PASSWORD,
  })
).cookie;
const admin = (
  await call('POST', '/auth/login', {
    email: 'admin@edubchain.local',
    password: be.DEMO_PASSWORD,
  })
).cookie;
const learner = (
  await call('POST', '/auth/register', {
    name: 'Học viên Demo NFT',
    email: `demo-nft-${stamp}@edubchain.local`,
    password: 'DemoNft@2026',
  })
).cookie;

const wallet = Wallet.createRandom();
const challenge = (await call('POST', '/my/wallet/challenge', { address: wallet.address }, learner))
  .data;
const signature = await wallet.signMessage(challenge.message);
await call(
  'POST',
  '/my/wallet/verify',
  { challenge_id: challenge.challenge_id, signature },
  learner,
);

const managed = (await call('GET', '/courses?manage=true', undefined, teacher)).data;
let course = managed.find(
  (item) => item.published && item.lesson_count > 0 && item.title === 'Nhập môn Blockchain',
);
course ||= managed.find((item) => item.published && item.lesson_count > 0);
if (!course) {
  const created = (
    await call(
      'POST',
      '/courses',
      {
        title: 'Demo chứng chỉ Sepolia',
        description: 'Khóa học tạo tự động để trình diễn cấp chứng chỉ NFT trên Sepolia.',
        category: 'Blockchain',
        level: 'Cơ bản',
        pass_score: 70,
      },
      teacher,
    )
  ).data;
  course = { id: created.id, title: 'Demo chứng chỉ Sepolia' };
  await call(
    'POST',
    `/courses/${course.id}/lessons`,
    {
      title: 'Bài học trình diễn',
      content: 'Hoàn thành bài học này để mở bài kiểm tra và nhận chứng chỉ NFT.',
      position: 1,
    },
    teacher,
  );
  await call(
    'POST',
    `/courses/${course.id}/questions`,
    {
      prompt: 'Chứng chỉ Edu-Bchain được ghi nhận trên mạng nào?',
      options: ['Sepolia', 'Bitcoin mainnet'],
      correct_index: 0,
    },
    teacher,
  );
  await call('POST', `/courses/${course.id}/publish`, { published: true }, teacher);
}
const detail = (await call('GET', `/courses/${course.id}`, undefined, teacher)).data;
const questions = (await call('GET', `/courses/${course.id}/questions`, undefined, teacher)).data;
assert.ok(detail.lessons.length > 0, 'Course must have lessons');
assert.ok(questions.length > 0, 'Course must have questions');
await call('POST', `/courses/${course.id}/enroll`, {}, learner);
for (const lesson of detail.lessons) {
  await call('POST', `/lessons/${lesson.id}/complete`, {}, learner);
}
const answers = Object.fromEntries(
  questions.map((question) => [question.id, question.correct_index]),
);
const quiz = (await call('POST', `/courses/${course.id}/quiz`, { answers }, learner)).data;
assert.equal(quiz.passed, true, 'Demo learner must pass the quiz');
const certificate = (await call('POST', `/courses/${course.id}/certificate`, {}, learner)).data.id;
console.log('Certificate queued:', certificate);
const state = await wait(async () => {
  const certs = (await call('GET', '/my/certificates', undefined, learner)).data;
  const current = certs.find((item) => item.id === certificate);
  return current?.status === 'confirmed' ? current : false;
});
const proof = (await call('GET', '/verify/' + certificate)).data;
assert.equal(proof.verification, 'valid');
assert.equal(proof.nft.owner.toLowerCase(), wallet.address.toLowerCase());
assert.equal(proof.nft.locked, true);
const report = {
  chainId: 11155111,
  contract: be.CONTRACT_ADDRESS,
  certificateId: certificate,
  courseId: course.id,
  courseTitle: course.title,
  learnerEmail: `demo-nft-${stamp}@edubchain.local`,
  learnerPassword: 'DemoNft@2026',
  wallet: wallet.address,
  tokenId: proof.token_id,
  txHash: proof.tx_hash,
  status: proof.verification,
  locked: proof.nft.locked,
  explorer: 'https://sepolia.etherscan.io/tx/' + proof.tx_hash,
  createdAt: new Date().toISOString(),
};
if (shouldRevoke) {
  await call(
    'POST',
    `/certificates/${certificate}/revocation-request`,
    { reason: 'Trình diễn thu hồi chứng chỉ Edu-Bchain trên Sepolia.' },
    teacher,
  );
  const pendingRevocations = (await call('GET', '/admin/revocations', undefined, admin)).data;
  const pendingRevocation = pendingRevocations.find(
    (item) => item.certificate_id === certificate && item.status === 'pending',
  );
  assert.ok(pendingRevocation, 'Teacher revocation request must be pending');
  await call(
    'POST',
    `/admin/revocations/${pendingRevocation.id}`,
    { approve: true, note: 'Duyệt thu hồi trong kịch bản demo.' },
    admin,
  );
  const revoked = await wait(async () => {
    const current = (await call('GET', '/verify/' + certificate)).data;
    return current.verification === 'revoked' && current.status === 'revoked' ? current : false;
  });
  assert.equal(revoked.onchain.revoked, true);
  assert.equal(revoked.nft.owner.toLowerCase(), wallet.address.toLowerCase());
  assert.equal(revoked.nft.locked, true);
  report.status = revoked.verification;
  report.revokedTxHash = revoked.revoke_tx_hash;
  report.revokedExplorer = 'https://sepolia.etherscan.io/tx/' + revoked.revoke_tx_hash;
  report.revokedAt = new Date().toISOString();
}
const reportPath = path.join(
  root,
  shouldRevoke
    ? 'SC/deployments/demo-certificate-revoked.json'
    : 'SC/deployments/demo-certificate.json',
);
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
provider.destroy();
