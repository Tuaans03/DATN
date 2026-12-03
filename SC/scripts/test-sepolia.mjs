// Opt-in integration test: sends issue + revoke transactions to PUBLIC Sepolia.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import dotenv from 'dotenv';
import pg from 'pg';
import { Contract, JsonRpcProvider, Wallet, keccak256, toUtf8Bytes } from 'ethers';
import { compile } from './compile.mjs';
import { linkTestWallet, checkNft } from './test-wallet.mjs';
import { checkRegistryTransaction } from './check-registry-transaction.mjs';

if (process.env.RUN_SEPOLIA_TESTS !== '1') {
  throw new Error('Public testnet transactions require RUN_SEPOLIA_TESTS=1. Uses Sepolia ETH.');
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const be = dotenv.parse(fs.readFileSync(path.join(root, 'BE/.env')));
const databaseUrl = new URL(process.env.TEST_DATABASE_URL || be.DATABASE_URL);
if (!process.env.TEST_DATABASE_URL) databaseUrl.pathname = '/edubchain_sepolia_test';
const databaseName = databaseUrl.pathname.slice(1);
assert.match(databaseName, /^[a-zA-Z0-9_]*_test[a-zA-Z0-9_]*$/);
assert.notEqual(
  databaseUrl.toString(),
  new URL(be.DATABASE_URL).toString(),
  'Use a separate test DB',
);
const admin = new pg.Client({ connectionString: be.DATABASE_URL });
await admin.connect();
try {
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname=$1', [databaseName]);
  if (!exists.rowCount) await admin.query(`CREATE DATABASE "${databaseName}"`);
} finally {
  await admin.end();
}
const build = spawnSync(process.env.CARGO || 'cargo', ['build', '--locked'], {
  cwd: path.join(root, 'BE'),
  stdio: 'inherit',
});
assert.equal(build.status, 0, 'Rust build must pass');
const provider = new JsonRpcProvider(be.SEPOLIA_RPC_URL, undefined, { cacheTimeout: -1 });
assert.equal((await provider.getNetwork()).chainId, 11155111n);
const registry = new Contract(be.CONTRACT_ADDRESS, compile().abi, provider);
assert.equal(await registry.issuers(new Wallet(be.ISSUER_PRIVATE_KEY).address), true);
const socket = net.createServer();
await new Promise((r) => socket.listen(0, '127.0.0.1', r));
const port = socket.address().port;
await new Promise((r) => socket.close(r));
const env = {
  ...process.env,
  ...be,
  DATABASE_URL: databaseUrl.toString(),
  BIND_ADDRESS: `127.0.0.1:${port}`,
  CHAIN_ID: '11155111',
  CHAIN_CONFIRMATIONS: '2',
  DEMO_PASSWORD: 'SepoliaIntegration@2026',
};
const binary = path.join(root, 'BE/target/debug/edu-bchain-api');
const seed = spawnSync(binary, ['seed'], { cwd: path.join(root, 'BE'), env, encoding: 'utf8' });
assert.equal(seed.status, 0, 'Test database migration/seed must succeed');
let backend;
let logs = '';
let proof;
const report = {
  chainId: 11155111,
  contract: be.CONTRACT_ADDRESS,
  databaseName,
  startedAt: new Date().toISOString(),
};
const reportPath = path.join(root, 'SC/deployments/sepolia-test.json');
function save() {
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
}
function start() {
  backend = spawn(binary, [], {
    cwd: path.join(root, 'BE'),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  backend.stdout.on('data', (b) => {
    logs = (logs + b.toString()).slice(-16000);
  });
  backend.stderr.on('data', (b) => {
    logs = (logs + b.toString()).slice(-16000);
  });
}
async function stop() {
  if (backend && backend.exitCode === null && !backend.killed) {
    const exited = new Promise((r) => backend.once('exit', r));
    backend.kill('SIGINT');
    await exited;
  }
}
const base = `http://127.0.0.1:${port}/api`;
async function call(method, url, body, cookie) {
  const r = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(30000),
  });
  const data = await r.json();
  assert.ok(r.ok, `${method} ${url}: ${r.status} ${JSON.stringify(data)}`);
  return { data, cookie: r.headers.get('set-cookie')?.split(';')[0] };
}
async function wait(fn, timeout = 240000, interval = 1500) {
  const end = Date.now() + timeout;
  let error;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) {
      error = e;
    }
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error('Timed out: ' + (error?.message || 'waiting for transaction confirmations'));
}
try {
  start();
  await wait(async () => (await fetch(base + '/health')).ok, 30000);
  const teacher = (
    await call('POST', '/auth/login', {
      email: 'teacher@edubchain.local',
      password: env.DEMO_PASSWORD,
    })
  ).cookie;
  const admin = (
    await call('POST', '/auth/login', {
      email: 'admin@edubchain.local',
      password: env.DEMO_PASSWORD,
    })
  ).cookie;
  const learner = (
    await call('POST', '/auth/login', {
      email: 'student@edubchain.local',
      password: env.DEMO_PASSWORD,
    })
  ).cookie;
  const learnerWallet = await linkTestWallet(call, learner);
  const course = (
    await call(
      'POST',
      '/courses',
      {
        title: 'Kiểm thử chứng chỉ Sepolia',
        description: 'Khóa học tổng hợp để kiểm chứng giao dịch thật trên Ethereum Sepolia.',
        category: 'Kiểm thử',
        level: 'Cơ bản',
        pass_score: 70,
      },
      teacher,
    )
  ).data.id;
  const lesson = (
    await call(
      'POST',
      `/courses/${course}/lessons`,
      {
        title: 'Xác minh chứng chỉ trên Sepolia',
        content: 'Hoàn thành bài học kiểm thử để kiểm tra quy trình cấp và thu hồi chứng chỉ số.',
        position: 1,
      },
      teacher,
    )
  ).data.id;
  const question = (
    await call(
      'POST',
      `/courses/${course}/questions`,
      {
        prompt: 'Chain ID của Ethereum Sepolia là gì?',
        options: ['11155111', '1'],
        correct_index: 0,
      },
      teacher,
    )
  ).data.id;
  await call('POST', `/courses/${course}/publish`, { published: true }, teacher);
  await call('POST', `/admin/courses/${course}/review`, { approve: true }, admin);
  await call('POST', `/courses/${course}/enroll`, {}, learner);
  await call('POST', `/lessons/${lesson}/complete`, {}, learner);
  assert.equal(
    (await call('POST', `/courses/${course}/quiz`, { answers: { [question]: 0 } }, learner)).data
      .score,
    100,
  );
  const certificate = (await call('POST', `/courses/${course}/certificate`, {}, learner)).data.id;
  report.certificateId = certificate;
  report.courseId = course;
  report.phase = 'queued';
  save();
  assert.equal(
    (await call('POST', `/courses/${course}/certificate`, {}, learner)).data.id,
    certificate,
  );
  console.log('Sepolia: learning, grading, certificate request and idempotency passed.');
  const state = async () =>
    (await call('GET', '/my/certificates', undefined, learner)).data.find(
      (c) => c.id === certificate,
    );
  await assert.rejects(() => linkTestWallet(call, learner), /Không thể đổi ví/);
  assert.equal(
    (await call('GET', '/my/wallet', undefined, learner)).data.wallet.address,
    learnerWallet.address.toLowerCase(),
  );
  const submitted = await wait(async () => {
    const c = await state();
    return c?.status === 'submitted' ? c : false;
  });
  report.issueTransaction = submitted.tx_hash;
  report.phase = 'submitted';
  save();
  console.log('Sepolia issue transaction:', submitted.tx_hash);
  await stop();
  start();
  await wait(async () => (await fetch(base + '/health')).ok, 30000);
  await wait(async () => (await state())?.status === 'confirmed', 240000, 3000);
  proof = (await call('GET', '/verify/' + certificate)).data;
  assert.equal(proof.verification, 'valid');
  assert.equal(proof.tx_hash, submitted.tx_hash);
  assert.equal(keccak256(toUtf8Bytes(proof.payload)), proof.digest);
  assert.equal((await registry.certificates(proof.chain_key)).digest, proof.digest);
  assert.equal((await provider.getTransactionReceipt(proof.tx_hash)).status, 1);
  report.issueEvidence = await checkRegistryTransaction(provider, registry, proof.tx_hash, {
    method: 'issue',
    key: proof.chain_key,
    digest: proof.digest,
    sender: proof.onchain.issuer,
  });
  report.nft = await checkNft(registry, proof, learnerWallet);
  report.validProof = proof;
  report.phase = 'verified';
  save();
  console.log(
    'Sepolia: confirmed on chain; public verification valid; Rust/ethers hash match; restart recovered same transaction.',
  );
  const db = new pg.Client({ connectionString: databaseUrl.toString() });
  await db.connect();
  try {
    await db.query('UPDATE certificates SET score=99 WHERE id=$1', [certificate]);
    assert.equal((await call('GET', '/verify/' + certificate)).data.verification, 'tampered');
  } finally {
    await db.query('UPDATE certificates SET score=100 WHERE id=$1', [certificate]);
    await db.end();
  }
  assert.equal((await call('GET', '/verify/' + certificate)).data.verification, 'valid');
  console.log('Sepolia: modified certificate data rejected; original restored.');
  await call(
    'POST',
    `/certificates/${certificate}/revocation-request`,
    { reason: 'Kiểm thử thu hồi chứng chỉ trên Sepolia công khai.' },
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
    { approve: true, note: 'Sepolia test approval.' },
    admin,
  );
  report.phase = 'revocation_pending';
  save();
  await wait(async () => (await state())?.status === 'revoked', 240000, 3000);
  proof = (await call('GET', '/verify/' + certificate)).data;
  assert.equal(proof.verification, 'revoked');
  assert.equal(proof.onchain.revoked, true);
  assert.equal((await provider.getTransactionReceipt(proof.revoke_tx_hash)).status, 1);
  report.revocationEvidence = await checkRegistryTransaction(
    provider,
    registry,
    proof.revoke_tx_hash,
    { method: 'revoke', key: proof.chain_key, sender: proof.onchain.issuer },
  );
  report.revocationTransaction = proof.revoke_tx_hash;
  report.revokedNft = await checkNft(registry, proof, learnerWallet);
  report.revokedProof = proof;
  report.phase = 'passed';
  report.finishedAt = new Date().toISOString();
  save();
  console.log('Sepolia revocation transaction:', proof.revoke_tx_hash);
  console.log(
    'PASS: public Sepolia issue, two confirmations, verification, tamper detection, restart recovery, idempotency and revocation.',
  );
} catch (e) {
  report.phase = 'incomplete';
  report.lastError = e instanceof Error ? e.message : 'Test failed';
  save();
  // Do not print backend logs, RPC URLs, environment values, or private keys.
  console.error(
    'Sepolia test incomplete. Check SC/deployments/sepolia-test.json and database outbox before retrying.',
  );
  process.exitCode = 1;
} finally {
  await stop();
  provider.destroy();
}
