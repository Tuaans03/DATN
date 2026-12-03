// Creates real certificates for several demo courses and revokes one of them.
// Requires RUN_SEPOLIA_TESTS=1 because it sends multiple transactions and spends testnet ETH.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Wallet } from 'ethers';

if (process.env.RUN_SEPOLIA_TESTS !== '1') {
  throw new Error(
    'Set RUN_SEPOLIA_TESTS=1 to mint demo course certificates on Sepolia. This sends transactions and uses testnet ETH.',
  );
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const be = dotenv.parse(fs.readFileSync(path.join(root, 'BE/.env')));
const base = (process.env.DEMO_API_URL || 'http://127.0.0.1:8080') + '/api';
const stamp = Date.now();
const password = 'DemoCert@2026';

const plans = [
  {
    title: 'Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh',
    name: 'Học viên Blockchain Demo',
    email: `cert-blockchain-${stamp}@edubchain.local`,
  },
  {
    title: 'Solidity thực chiến: Viết Smart Contract an toàn',
    name: 'Học viên Solidity Demo',
    email: `cert-solidity-${stamp}@edubchain.local`,
  },
  {
    title: 'Xây dựng DApp với Next.js và Ethereum',
    name: 'Học viên DApp Demo',
    email: `cert-dapp-${stamp}@edubchain.local`,
  },
  {
    title: 'Bảo mật Web3 và quản lý tài sản số',
    name: 'Học viên Bảo mật Demo',
    email: `cert-security-${stamp}@edubchain.local`,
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
async function wait(fn, timeout = 300000, interval = 3000) {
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
  throw new Error('Timed out: ' + (last?.message || 'condition not met'));
}

const teacher = (
  await call('POST', '/auth/login', {
    email: 'teacher@edubchain.local',
    password: be.DEMO_PASSWORD,
  })
).cookie;
assert.ok(teacher, 'Teacher login failed');
const admin = (
  await call('POST', '/auth/login', {
    email: 'admin@edubchain.local',
    password: be.DEMO_PASSWORD,
  })
).cookie;
assert.ok(admin, 'Admin login failed');
const managed = (await call('GET', '/courses?manage=true', undefined, teacher)).data;
const report = {
  chainId: 11155111,
  contract: be.CONTRACT_ADDRESS,
  startedAt: new Date().toISOString(),
  certificates: [],
};
const reportPath = path.join(root, 'SC/deployments/course-certificates.json');
function save() {
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
}

try {
  for (const plan of plans) {
    const course = managed.find((item) => item.title === plan.title);
    assert.ok(course, 'Course not found: ' + plan.title);
    const learner = (
      await call('POST', '/auth/register', {
        name: plan.name,
        email: plan.email,
        password,
      })
    ).cookie;
    assert.ok(learner, 'Learner registration failed: ' + plan.email);
    const wallet = Wallet.createRandom();
    const challenge = (
      await call('POST', '/my/wallet/challenge', { address: wallet.address }, learner)
    ).data;
    const signature = await wallet.signMessage(challenge.message);
    await call(
      'POST',
      '/my/wallet/verify',
      { challenge_id: challenge.challenge_id, signature },
      learner,
    );
    await call('POST', `/courses/${course.id}/enroll`, {}, learner);
    const detail = (await call('GET', `/courses/${course.id}`, undefined, learner)).data;
    for (const lesson of detail.lessons) {
      await call('POST', `/lessons/${lesson.id}/complete`, {}, learner);
    }
    const questions = (await call('GET', `/courses/${course.id}/questions`, undefined, teacher))
      .data;
    const answers = Object.fromEntries(
      questions.map((question) => [question.id, question.correct_index]),
    );
    const quiz = (await call('POST', `/courses/${course.id}/quiz`, { answers }, learner)).data;
    assert.equal(quiz.passed, true, 'Learner did not pass quiz: ' + plan.email);
    const certificate = (await call('POST', `/courses/${course.id}/certificate`, {}, learner)).data
      .id;
    report.certificates.push({
      courseTitle: course.title,
      learnerName: plan.name,
      learnerEmail: plan.email,
      certificateId: certificate,
      wallet: wallet.address.toLowerCase(),
      quizScore: quiz.score,
      status: 'queued',
    });
    console.log('QUEUED', course.title, certificate, wallet.address);
    save();
  }

  for (const item of report.certificates) {
    const proof = await wait(async () => {
      const current = (await call('GET', '/verify/' + item.certificateId)).data;
      return current.status === 'confirmed' ? current : false;
    });
    item.status = 'confirmed';
    item.issueTx = proof.tx_hash;
    item.tokenId = proof.token_id;
    item.locked = proof.nft?.locked === true;
    item.owner = proof.nft?.owner;
    console.log('CONFIRMED', item.courseTitle, item.issueTx);
    save();
  }

  const revokeTarget = report.certificates.find((item) => item.courseTitle.includes('Solidity'));
  assert.ok(revokeTarget, 'Solidity certificate missing');
  await call(
    'POST',
    `/certificates/${revokeTarget.certificateId}/revocation-request`,
    { reason: 'Trình diễn thu hồi chứng chỉ khóa Solidity sau khi xác nhận trên Sepolia.' },
    teacher,
  );
  const pendingRevocations = (await call('GET', '/admin/revocations', undefined, admin)).data;
  const pendingRevocation = pendingRevocations.find(
    (item) =>
      item.certificate_id === revokeTarget.certificateId && item.status === 'pending',
  );
  assert.ok(pendingRevocation, 'Teacher revocation request must be pending');
  await call(
    'POST',
    `/admin/revocations/${pendingRevocation.id}`,
    { approve: true, note: 'Duyệt thu hồi trong kịch bản demo.' },
    admin,
  );
  const revoked = await wait(async () => {
    const current = (await call('GET', '/verify/' + revokeTarget.certificateId)).data;
    return current.verification === 'revoked' && current.status === 'revoked' ? current : false;
  });
  revokeTarget.status = 'revoked';
  revokeTarget.revokeTx = revoked.revoke_tx_hash;
  revokeTarget.revokedOwner = revoked.nft?.owner;
  revokeTarget.revokedLocked = revoked.nft?.locked;
  console.log('REVOKED', revokeTarget.courseTitle, revokeTarget.revokeTx);
  report.phase = 'passed';
  report.finishedAt = new Date().toISOString();
  save();
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  report.phase = 'incomplete';
  report.lastError = error instanceof Error ? error.message : 'Unknown error';
  save();
  console.error('Batch certificate run incomplete. See SC/deployments/course-certificates.json');
  process.exitCode = 1;
}
