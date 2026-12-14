// Role-based end-to-end flow through real Sepolia transactions.
// Student: link wallet -> enroll -> learn -> quiz -> request certificate -> mint tx.
// Instructor: request revocation on own course -> admin approves -> revoke tx.
// Admin: approve course flow and revoke a confirmed certificate -> revoke tx.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { Wallet } = require(path.join(root, 'FE/node_modules/ethers'));

const base = (process.env.SEED_API_URL || 'http://127.0.0.1:8080').replace(/\/$/, '') + '/api';
const origin = process.env.SEED_ORIGIN || 'http://localhost:3000';
const password = process.env.DEMO_PASSWORD || 'EduBchain@2026';
const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@edubchain.local';
const teacherEmail = process.env.SEED_TEACHER_EMAIL || 'teacher@edubchain.local';
const courseTitle = process.env.TX_COURSE_TITLE || 'Nhập môn Blockchain';
const stamp = Date.now();
const report = { startedAt: new Date().toISOString(), steps: [], certificates: {} };
let admin;
let teacher;

async function call(method, url, body, cookie) {
  const headers = { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(base + url, {
    method,
    headers,
    body: method === 'GET' ? undefined : body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  if (!response.ok) {
    throw new Error(`${method} ${url}: ${response.status} ${JSON.stringify(data).slice(0, 600)}`);
  }
  return {
    data,
    cookie: (response.headers.getSetCookie?.() || []).map((v) => v.split(';')[0]).join('; ') || null,
  };
}

function step(name, detail = {}) {
  const entry = { name, at: new Date().toISOString(), ...detail };
  report.steps.push(entry);
  console.log(name, JSON.stringify(detail));
}

async function login(email, pass = password) {
  const result = await call('POST', '/auth/login', { email, password: pass });
  if (!result.cookie) throw new Error('Login failed: ' + email);
  return result.cookie;
}

async function createStudent(label, name, pass) {
  const email = `txflow-${label}-${stamp}@edubchain.local`;
  const registered = await call('POST', '/auth/register', { name, email, password: pass });
  const id = registered.data.id;
  await call(
    'PUT',
    `/admin/users/${id}`,
    { role: 'student', active: true, email_verified: true },
    admin,
  );
  const cookie = await login(email, pass);
  step('student.register', { label, id, email });
  return { id, email, password: pass, cookie, label, name };
}

async function linkWallet(student) {
  const wallet = Wallet.createRandom();
  const challenge = await call(
    'POST',
    '/my/wallet/challenge',
    { address: wallet.address },
    student.cookie,
  );
  const signature = await wallet.signMessage(challenge.data.message);
  const verified = await call(
    'POST',
    '/my/wallet/verify',
    { challenge_id: challenge.data.challenge_id, signature },
    student.cookie,
  );
  step('wallet.link', { label: student.label, address: verified.data.address });
  return wallet;
}

async function enrollAndPass(student, course) {
  const enrolled = await call('POST', `/courses/${course.id}/enroll`, {}, student.cookie);
  step('course.enroll', { label: student.label, course: course.title, status: enrolled.data });
  const detail = await call('GET', `/courses/${course.id}`, undefined, student.cookie);
  for (const lesson of detail.data.lessons) {
    await call('POST', `/lessons/${lesson.id}/complete`, {}, student.cookie);
  }
  step('lesson.complete', {
    label: student.label,
    lessons: detail.data.lessons.length,
  });

  const quiz = await call('GET', `/courses/${course.id}/quiz`, undefined, student.cookie);
  const teacherQuestions = await call('GET', `/courses/${course.id}/questions`, undefined, teacher);
  const byId = new Map((teacherQuestions.data || []).map((q) => [q.id, q]));
  const answers = {};
  for (const question of quiz.data.questions || []) {
    const source = byId.get(question.id);
    if (!source) continue;
    const correctTexts = (source.correct_indices || []).map(
      (index) => source.options[index],
    );
    const displayed = (question.options || [])
      .map((text, index) => (correctTexts.includes(text) ? index : -1))
      .filter((index) => index >= 0);
    answers[question.id] = question.type === 'multiple' ? displayed : displayed[0] ?? 0;
  }
  const submitted = await call(
    'POST',
    `/courses/${course.id}/quiz`,
    { session_id: quiz.data.session_id, answers },
    student.cookie,
  );
  if (!submitted.data.passed) {
    throw new Error(`Quiz not passed: ${JSON.stringify(submitted.data)}`);
  }
  step('quiz.submit', {
    label: student.label,
    score: submitted.data.score,
    passed: submitted.data.passed,
    questions: (quiz.data.questions || []).length,
  });

  const requested = await call(
    'POST',
    `/courses/${course.id}/certificate`,
    {},
    student.cookie,
  );
  step('certificate.request', { label: student.label, id: requested.data.id });
  return requested.data.id;
}

async function waitCertificate(id, predicate, timeoutMs = 240000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const verified = await call('GET', `/verify/${id}`);
    const status = verified.data.status;
    const revoked = verified.data.onchain?.revoked;
    if (predicate(verified.data)) return verified.data;
    if (status === 'failed') throw new Error('Certificate failed: ' + JSON.stringify(verified.data));
    await new Promise((resolve) => setTimeout(resolve, 8000));
  }
  throw new Error('Timeout waiting for certificate ' + id);
}

async function certificateRow(id) {
  const list = await call('GET', '/manage/certificates?page=1&limit=100', undefined, admin);
  return (list.data.items || []).find((item) => item.id === id || item.certificate_id === id);
}

(async () => {
  admin = await login(adminEmail);
  teacher = await login(teacherEmail);
  step('login.admin_instructor', { admin: adminEmail, instructor: teacherEmail });

  const courses = await call('GET', '/courses');
  const course = (courses.data || []).find((item) => item.title === courseTitle);
  if (!course) throw new Error('Course not found: ' + courseTitle);
  step('course.lookup', { id: course.id, title: course.title, lessons: course.lesson_count });

  const studentA = await createStudent('a', 'Học viên TX A', 'TxFlow@2026!A');
  const studentB = await createStudent('b', 'Học viên TX B', 'TxFlow@2026!B');
  const walletA = await linkWallet(studentA);
  const walletB = await linkWallet(studentB);

  const certA = await enrollAndPass(studentA, course);
  const certB = await enrollAndPass(studentB, course);

  const mintA = await waitCertificate(
    certA,
    (data) => data.status === 'confirmed' && data.onchain?.revoked === false,
  );
  const mintB = await waitCertificate(
    certB,
    (data) => data.status === 'confirmed' && data.onchain?.revoked === false,
  );
  const rowA1 = await certificateRow(certA);
  const rowB1 = await certificateRow(certB);
  step('certificate.mint.confirmed', {
    A: { tx: rowA1?.tx_hash, token: rowA1?.token_id_hex, score: rowA1?.score },
    B: { tx: rowB1?.tx_hash, token: rowB1?.token_id_hex, score: rowB1?.score },
  });

  // Admin directly revokes certificate A.
  await call(
    'POST',
    `/certificates/${certA}/revoke`,
    { reason: 'Kiểm thử vai trò quản trị: thu hồi trực tiếp trên Sepolia.' },
    admin,
  );
  const revokedA = await waitCertificate(
    certA,
    (data) => data.status === 'revoked' && data.onchain?.revoked === true,
  );
  const rowA2 = await certificateRow(certA);
  step('admin.revoke.confirmed', { certificate: certA, tx: rowA2?.revoke_tx_hash });

  // Instructor requests revocation of certificate B; admin approves.
  await call(
    'POST',
    `/certificates/${certB}/revocation-request`,
    { reason: 'Kiểm thử vai trò giảng viên: đề nghị thu hồi chứng chỉ của khóa mình phụ trách.' },
    teacher,
  );
  const requests = await call('GET', '/admin/revocations', undefined, admin);
  const pending = (requests.data || []).find(
    (item) => item.certificate_id === certB && item.status === 'pending',
  );
  if (!pending) throw new Error('Pending revocation request not found');
  await call(
    'POST',
    `/admin/revocations/${pending.id}`,
    { approve: true, note: 'Admin duyệt đề nghị thu hồi trong bài kiểm thử vai trò.' },
    admin,
  );
  const revokedB = await waitCertificate(
    certB,
    (data) => data.status === 'revoked' && data.onchain?.revoked === true,
  );
  const rowB2 = await certificateRow(certB);
  step('instructor.request_revocation.confirmed', {
    certificate: certB,
    request: pending.id,
    tx: rowB2?.revoke_tx_hash,
  });

  report.certificates = {
    A: {
      id: certA,
      learner: studentA.name,
      wallet: walletA.address,
      mint_tx: rowA1?.tx_hash,
      revoke_tx: rowA2?.revoke_tx_hash,
      status: revokedA.status,
      revoked: revokedA.onchain?.revoked,
    },
    B: {
      id: certB,
      learner: studentB.name,
      wallet: walletB.address,
      mint_tx: rowB1?.tx_hash,
      revoke_tx: rowB2?.revoke_tx_hash,
      status: revokedB.status,
      revoked: revokedB.onchain?.revoked,
    },
  };
  report.finishedAt = new Date().toISOString();
  console.log('RESULT');
  console.log(JSON.stringify(report, null, 2));
})().catch((error) => {
  console.error('TX_FLOW_FAILED');
  console.error(error);
  console.log(JSON.stringify(report, null, 2));
  process.exit(1);
});
