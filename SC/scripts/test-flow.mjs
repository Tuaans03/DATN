// Local EVM integration only. Never deploys to public Sepolia or uses a real wallet.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ganache from 'ganache';
import pg from 'pg';
import { JsonRpcProvider, Wallet, ContractFactory, keccak256, toUtf8Bytes } from 'ethers';
import { compile } from './compile.mjs';
import { linkTestWallet, checkNft } from './test-wallet.mjs';
import { checkRegistryTransaction } from './check-registry-transaction.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const database = process.env.TEST_DATABASE_URL;
if (!database || !new URL(database).pathname.includes('_test'))
  throw new Error(
    'Set TEST_DATABASE_URL to a dedicated PostgreSQL database containing _test in its name.',
  );
const cargo = process.env.CARGO || 'cargo';
const build = spawnSync(cargo, ['build', '--locked'], {
  cwd: path.join(root, 'BE'),
  stdio: 'inherit',
});
if (build.status !== 0) throw new Error('Rust build failed');
async function port() {
  const s = net.createServer();
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
}
const rpc = ganache.server({
  logging: { quiet: true },
  chain: { chainId: 11155111, hardfork: 'shanghai' },
  miner: { blockTime: 0 },
});
let backend;
let logs = '';
try {
  await rpc.listen(0, '127.0.0.1');
  const rpcPort = rpc.address().port;
  const provider = new JsonRpcProvider('http://127.0.0.1:' + rpcPort, undefined, {
    cacheTimeout: -1,
  });
  const key = Object.values(rpc.provider.getInitialAccounts())[0].secretKey;
  const wallet = new Wallet(key, provider),
    artifact = compile();
  const contract = await new ContractFactory(artifact.abi, artifact.bytecode, wallet).deploy(
    wallet.address,
  );
  await contract.waitForDeployment();
  const apiPort = await port();
  const env = {
    ...process.env,
    DATABASE_URL: database,
    BIND_ADDRESS: '127.0.0.1:' + apiPort,
    SEPOLIA_RPC_URL: 'http://127.0.0.1:' + rpcPort,
    CHAIN_ID: '11155111',
    CHAIN_CONFIRMATIONS: '1',
    CONTRACT_ADDRESS: await contract.getAddress(),
    ISSUER_PRIVATE_KEY: key,
    DEMO_PASSWORD: 'IntegrationTest@2026',
    FRONTEND_ORIGIN: 'http://localhost:3000',
  };
  const binary = path.join(root, 'BE/target/debug/edu-bchain-api');
  const seed = spawnSync(binary, ['seed'], { cwd: path.join(root, 'BE'), env, encoding: 'utf8' });
  if (seed.status !== 0) throw new Error('Seed failed: ' + seed.stderr);
  backend = spawn(binary, [], {
    cwd: path.join(root, 'BE'),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  backend.stdout.on('data', (b) => {
    logs += b.toString();
  });
  backend.stderr.on('data', (b) => {
    logs += b.toString();
  });
  const base = 'http://127.0.0.1:' + apiPort + '/api';
  async function wait(fn, timeout = 60000) {
    const end = Date.now() + timeout;
    let last;
    while (Date.now() < end) {
      try {
        const v = await fn();
        if (v) return v;
      } catch (e) {
        last = e;
      }
      await new Promise((r) => setTimeout(r, 600));
    }
    throw new Error('Timed out: ' + (last?.message || 'condition not met'));
  }
  await wait(async () => {
    const r = await fetch(base + '/health');
    return r.ok;
  });
  async function call(method, url, body, cookie) {
    const response = await fetch(base + url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    });
    const data = await response.json();
    assert.ok(response.ok, `${method} ${url}: ${response.status} ${JSON.stringify(data)}`);
    return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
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
  const notifications = async () =>
    (await call('GET', '/my/notifications?page=1&limit=20', undefined, learner)).data;
  await wait(async () => {
    const page = await notifications();
    return page.items.some((item) => item.kind === 'wallet');
  }, 30000);
  const course = (
    await call(
      'POST',
      '/courses',
      {
        title: 'Full chain flow test',
        description:
          'Local integration course for real transaction signing and receipt validation.',
        category: 'Testing',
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
        title: 'Learn the proof',
        content: 'Complete the lesson before submitting the final test.',
        position: 1,
      },
      teacher,
    )
  ).data.id;
  const question = (
    await call(
      'POST',
      `/courses/${course}/questions`,
      { prompt: 'Where is the proof?', options: ['On chain', 'In a password'], correct_index: 0 },
      teacher,
    )
  ).data.id;
  await call('POST', `/courses/${course}/publish`, { published: true }, teacher);
  await call('POST', `/admin/courses/${course}/review`, { approve: true }, admin);
  await call('POST', `/courses/${course}/enroll`, {}, learner);
  await call('POST', `/lessons/${lesson}/complete`, {}, learner);
  await call('POST', `/courses/${course}/quiz`, { answers: { [question]: 0 } }, learner);
  const cert = (await call('POST', `/courses/${course}/certificate`, {}, learner)).data.id;
  assert.equal(
    (await call('POST', `/courses/${course}/certificate`, {}, learner)).data.id,
    cert,
    'Certificate request must be idempotent',
  );
  console.log(
    'Local EVM: learning → grading → certificate queued. Waiting for signed transaction…',
  );
  await assert.rejects(() => linkTestWallet(call, learner), /Không thể đổi ví/);
  assert.equal(
    (await call('GET', '/my/wallet', undefined, learner)).data.wallet.address,
    learnerWallet.address.toLowerCase(),
  );
  const submitted = await wait(async () => {
    const p = (await call('GET', '/verify/' + cert)).data;
    return p.status === 'submitted' ? p : false;
  });
  // Kill in the durable-before-broadcast window and recover exactly the same transaction hash.
  backend.kill('SIGINT');
  await new Promise((r) => backend.once('exit', r));
  backend = spawn(binary, [], {
    cwd: path.join(root, 'BE'),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  backend.stdout.on('data', (b) => {
    logs += b.toString();
  });
  backend.stderr.on('data', (b) => {
    logs += b.toString();
  });
  await wait(async () => {
    const r = await fetch(base + '/health');
    return r.ok;
  });
  let proof = await wait(async () => {
    const p = (await call('GET', '/verify/' + cert)).data;
    return p.verification === 'valid' && p.status === 'confirmed' ? p : false;
  });
  await wait(async () => {
    const page = await notifications();
    return page.items.some(
      (item) => item.kind === 'certificate' && item.title.includes('đã được cấp'),
    );
  }, 30000);
  assert.equal(
    proof.tx_hash,
    submitted.tx_hash,
    'Recovery must reuse the durable signed transaction',
  );
  assert.equal(
    keccak256(toUtf8Bytes(proof.payload)),
    proof.digest,
    'Rust and ethers must hash the same canonical UTF-8 bytes',
  );
  assert.equal((await contract.certificates(proof.chain_key)).digest, proof.digest);
  await checkNft(contract.connect(provider), proof, learnerWallet);
  assert.ok(proof.tx_hash);
  const receipt = await provider.getTransactionReceipt(proof.tx_hash);
  assert.equal(receipt.status, 1);
  await checkRegistryTransaction(provider, contract, proof.tx_hash, {
    method: 'issue',
    key: proof.chain_key,
    digest: proof.digest,
    sender: wallet.address,
    confirmations: 1,
  });
  console.log(
    'Local EVM: Rust signed and confirmed issue; independent ethers hash and emitted event match.',
  );
  const db = new pg.Client({ connectionString: database });
  await db.connect();
  try {
    await db.query('UPDATE certificates SET score=99 WHERE id=$1', [cert]);
    assert.equal(
      (await call('GET', '/verify/' + cert)).data.verification,
      'tampered',
      'Modified database data must not verify',
    );
    await db.query('UPDATE certificates SET score=100 WHERE id=$1', [cert]);
  } finally {
    await db.end();
  }
  assert.equal((await call('GET', '/verify/' + cert)).data.verification, 'valid');
  console.log(
    'Local EVM: restart recovered the same signed transaction; database tampering detected.',
  );
  await call(
    'POST',
    `/certificates/${cert}/revocation-request`,
    { reason: 'Integration test: issuer revocation after restart.' },
    teacher,
  );
  const pendingRevocations = (await call('GET', '/admin/revocations', undefined, admin)).data;
  const pendingRevocation = pendingRevocations.find(
    (item) => item.certificate_id === cert && item.status === 'pending',
  );
  assert.ok(pendingRevocation, 'Teacher revocation request must be pending');
  await call(
    'POST',
    `/admin/revocations/${pendingRevocation.id}`,
    { approve: true, note: 'Integration test approval.' },
    admin,
  );
  proof = await wait(async () => {
    const p = (await call('GET', '/verify/' + cert)).data;
    return p.verification === 'revoked' && p.status === 'revoked' ? p : false;
  });
  await wait(async () => {
    const page = await notifications();
    return page.items.some(
      (item) => item.kind === 'certificate' && item.title.includes('đã được thu hồi'),
    );
  }, 30000);
  assert.equal(proof.onchain.revoked, true);
  await checkNft(contract.connect(provider), proof, learnerWallet);
  assert.ok(proof.revoke_tx_hash);
  await checkRegistryTransaction(provider, contract, proof.revoke_tx_hash, {
    method: 'revoke',
    key: proof.chain_key,
    sender: wallet.address,
    confirmations: 1,
  });
  console.log(
    'PASS: full local EVM issue, public verification, idempotency, tamper detection and durable recovery across restart, then revocation. No public Sepolia transaction was sent.',
  );
} catch (e) {
  console.error(logs.replaceAll(/0x[0-9a-fA-F]{64}/g, '[hash]'));
  throw e;
} finally {
  if (backend && !backend.killed) {
    backend.kill('SIGINT');
    await new Promise((r) => backend.once('exit', r));
  }
  await rpc.close();
}
