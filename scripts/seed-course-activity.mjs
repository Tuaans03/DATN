// Adds realistic enrollment and learning activity to the rich demo courses.
// Idempotent for enrollments and lesson progress; quiz attempts are skipped if one exists.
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
const demoPassword = be.DEMO_PASSWORD;

const accounts = {
  student: { email: 'student@edubchain.local', password: demoPassword },
  valid: { email: 'demo-nft-1795417017436@edubchain.local', password: 'DemoNft@2026' },
  revoked: { email: 'demo-nft-1795417482224@edubchain.local', password: 'DemoNft@2026' },
};

const plans = [
  {
    title: 'Blockchain căn bản: Từ sổ cái đến hợp đồng thông minh',
    activities: [
      { account: 'student', lessons: 'all', quiz: 'pass' },
      { account: 'valid', lessons: 5 },
    ],
  },
  {
    title: 'Solidity thực chiến: Viết Smart Contract an toàn',
    activities: [
      { account: 'valid', lessons: 'all', quiz: 'fail' },
      { account: 'revoked', lessons: 4 },
    ],
  },
  {
    title: 'Xây dựng DApp với Next.js và Ethereum',
    activities: [{ account: 'student', lessons: 6 }],
  },
  {
    title: 'Bảo mật Web3 và quản lý tài sản số',
    activities: [
      { account: 'revoked', lessons: 'all', quiz: 'pass' },
      { account: 'student', lessons: 2 },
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

async function login(account) {
  const result = await call('POST', '/auth/login', account);
  if (!result.cookie) throw new Error('Login failed for ' + account.email);
  return result.cookie;
}

const teacher = await login({ email: 'teacher@edubchain.local', password: demoPassword });
const managed = (await call('GET', '/courses?manage=true', undefined, teacher)).data;
const session = {};
for (const [name, account] of Object.entries(accounts)) {
  try {
    session[name] = await login(account);
  } catch (error) {
    session[name] = null;
    console.warn(
      'WARN',
      'Bỏ qua tài khoản',
      name,
      '- chưa tồn tại hoặc sai mật khẩu. Chạy npm run demo:certificate nếu cần tạo tài khoản demo NFT.',
    );
  }
}

const summary = [];
for (const plan of plans) {
  const course = managed.find((item) => item.title === plan.title);
  if (!course) {
    summary.push({ course: plan.title, skipped: 'course not found' });
    continue;
  }
  const questions = (await call('GET', `/courses/${course.id}/questions`, undefined, teacher)).data;
  for (const activity of plan.activities) {
    const cookie = session[activity.account];
    if (!cookie) {
      summary.push({
        course: plan.title,
        account: activity.account,
        skipped: 'account not available',
      });
      continue;
    }
    await call('POST', `/courses/${course.id}/enroll`, {}, cookie);
    const detail = (await call('GET', `/courses/${course.id}`, undefined, cookie)).data;
    const lessons = [...detail.lessons].sort((a, b) => a.position - b.position);
    const count =
      activity.lessons === 'all' ? lessons.length : Math.min(activity.lessons, lessons.length);
    for (const lesson of lessons.slice(0, count)) {
      await call('POST', `/lessons/${lesson.id}/complete`, {}, cookie);
    }
    let quiz = 'not requested';
    if (activity.quiz && count === lessons.length && questions.length) {
      if (detail.attempts.length === 0) {
        const answers = {};
        for (const [index, question] of questions.entries()) {
          if (activity.quiz === 'pass') {
            answers[question.id] = question.correct_index;
          } else {
            answers[question.id] =
              index < 3
                ? question.correct_index
                : (question.correct_index + 1) % question.options.length;
          }
        }
        const result = (await call('POST', `/courses/${course.id}/quiz`, { answers }, cookie)).data;
        quiz = `${result.score}/100 ${result.passed ? 'passed' : 'not passed'}`;
      } else {
        quiz = 'already attempted';
      }
    }
    summary.push({
      course: plan.title,
      account: activity.account,
      lessons: count + '/' + lessons.length,
      quiz,
    });
    console.log('ACTIVITY', plan.title, activity.account, count + '/' + lessons.length, quiz);
  }
}
console.log(JSON.stringify({ summary }, null, 2));
