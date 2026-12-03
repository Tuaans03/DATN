// End-to-end paid-course test on Sepolia:
// faucet ETH + EDU -> learner pays EDU -> backend verifies -> enroll -> certificate.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { JsonRpcProvider, Wallet, Contract, parseUnits, parseEther } from 'ethers';

if (process.env.RUN_SEPOLIA_TESTS !== '1') {
  throw new Error(
    'Set RUN_SEPOLIA_TESTS=1 to run the paid-course test. It sends Sepolia transactions and uses testnet ETH.',
  );
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const be = dotenv.parse(fs.readFileSync(path.join(root, 'BE/.env')));
const base = (process.env.DEMO_API_URL || 'http://127.0.0.1:8080') + '/api';
if (!be.TOKEN_ADDRESS || !be.TREASURY_ADDRESS || !be.ISSUER_PRIVATE_KEY) {
  throw new Error('BE/.env must contain TOKEN_ADDRESS, TREASURY_ADDRESS and ISSUER_PRIVATE_KEY');
}
const provider = new JsonRpcProvider(be.SEPOLIA_RPC_URL, undefined, { cacheTimeout: -1 });
assert.equal((await provider.getNetwork()).chainId, 11155111n);
const funder = new Wallet(be.ISSUER_PRIVATE_KEY, provider);
const erc20Abi = [
  'function transfer(address,uint256) returns (bool)',
  'function balanceOf(address) view returns (uint256)',
];
const token = new Contract(be.TOKEN_ADDRESS, erc20Abi, funder);
const stamp = Date.now();
const password = 'PaidDemo@2026';

async function call(method, url, body, cookie) {
  const response = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${url}: ${response.status} ${JSON.stringify(data)}`);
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
const managed = (await call('GET', '/courses?manage=true', undefined, teacher)).data;
const course = managed.find((item) => item.title === 'Xây dựng DApp với Next.js và Ethereum');
assert.ok(course, 'Paid course not found');
assert.ok(course.price_tokens > 0, 'Course must have a token price');
const priceUnits = parseUnits(String(course.price_tokens), 18);

const report = {
  chainId: 11155111,
  token: be.TOKEN_ADDRESS,
  treasury: be.TREASURY_ADDRESS,
  courseId: course.id,
  courseTitle: course.title,
  priceTokens: course.price_tokens,
  startedAt: new Date().toISOString(),
};

try {
  const learner = (
    await call('POST', '/auth/register', {
      name: 'Học viên Paid Course Demo',
      email: `paid-${stamp}@edubchain.local`,
      password,
    })
  ).cookie;
  assert.ok(learner, 'Learner registration failed');
  const wallet = Wallet.createRandom().connect(provider);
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

  const ethFaucet = await funder.sendTransaction({
    to: wallet.address,
    value: parseEther('0.002'),
  });
  await ethFaucet.wait(1);
  const eduFaucet = await token.transfer(wallet.address, parseUnits('100', 18));
  await eduFaucet.wait(1);
  const balance = await token.balanceOf(wallet.address);
  assert.ok(balance >= priceUnits, 'Learner did not receive enough EDU');
  report.learnerEmail = `paid-${stamp}@edubchain.local`;
  report.learnerPassword = password;
  report.wallet = wallet.address;
  report.ethFaucetTx = ethFaucet.hash;
  report.eduFaucetTx = eduFaucet.hash;
  report.balanceBeforePayment = balance.toString();

  const learnerToken = new Contract(be.TOKEN_ADDRESS, erc20Abi, wallet);
  const payment = await learnerToken.transfer(be.TREASURY_ADDRESS, priceUnits);
  const receipt = await payment.wait(2);
  assert.equal(receipt.status, 1, 'Payment transaction failed');
  report.paymentTx = receipt.hash;
  await call('POST', `/courses/${course.id}/enroll`, { payment_tx_hash: receipt.hash }, learner);
  const learning = (await call('GET', '/my/learning', undefined, learner)).data;
  assert.ok(
    learning.some((item) => item.id === course.id),
    'Paid enrollment was not recorded',
  );
  const detail = (await call('GET', `/courses/${course.id}`, undefined, learner)).data;
  assert.equal(detail.enrolled, true);
  report.enrolled = true;
  console.log('PAID ENROLLMENT', report.paymentTx);

  for (const lesson of detail.lessons) {
    await call('POST', `/lessons/${lesson.id}/complete`, {}, learner);
  }
  const questions = (await call('GET', `/courses/${course.id}/questions`, undefined, teacher)).data;
  const answers = Object.fromEntries(
    questions.map((question) => [question.id, question.correct_index]),
  );
  const quiz = (await call('POST', `/courses/${course.id}/quiz`, { answers }, learner)).data;
  assert.equal(quiz.passed, true);
  const certificate = (await call('POST', `/courses/${course.id}/certificate`, {}, learner)).data
    .id;
  const proof = await wait(async () => {
    const current = (await call('GET', '/verify/' + certificate)).data;
    return current.status === 'confirmed' && current.verification === 'valid' ? current : false;
  });
  report.certificateId = certificate;
  report.certificateStatus = proof.verification;
  report.certificateTx = proof.tx_hash;
  report.tokenId = proof.token_id;
  report.finishedAt = new Date().toISOString();
  report.phase = 'passed';
  console.log('PAID CERTIFICATE', certificate, proof.tx_hash);
} catch (error) {
  report.phase = 'incomplete';
  report.lastError = error instanceof Error ? error.message : 'Unknown error';
  console.error('Paid course demo incomplete:', report.lastError);
  process.exitCode = 1;
} finally {
  const reportPath = path.join(root, 'SC/deployments/paid-course-demo.json');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  provider.destroy();
}
