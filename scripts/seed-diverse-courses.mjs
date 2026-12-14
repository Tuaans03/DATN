// Seeds diverse, video-rich courses through the running API.
// Idempotent: existing published courses are left intact; missing courses are created.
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
const envFile = path.join(root, 'BE/.env');
const be = fs.existsSync(envFile) ? parseEnv(fs.readFileSync(envFile, 'utf8')) : {};
const base = (process.env.SEED_API_URL || 'http://127.0.0.1:8080').replace(/\/$/, '') + '/api';
const origin = process.env.SEED_ORIGIN || 'http://localhost:3000';
const password = process.env.DEMO_PASSWORD || be.DEMO_PASSWORD;
if (!password) throw new Error('DEMO_PASSWORD is required (env or BE/.env)');
const teacherEmail = process.env.SEED_TEACHER_EMAIL || 'teacher@edubchain.local';
const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@edubchain.local';
const courses = JSON.parse(
  fs.readFileSync(path.join(root, 'scripts/data/diverse-courses.json'), 'utf8'),
);

async function call(method, url, body, cookie) {
  const headers = { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) };
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const response = await fetch(base + url, {
    method,
    headers,
    body: method === 'GET' ? undefined : payload,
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
    throw new Error(`${method} ${url}: ${response.status} ${JSON.stringify(data).slice(0, 500)}`);
  }
  return {
    data,
    cookie: (response.headers.getSetCookie?.() || []).map((v) => v.split(';')[0]).join('; ') || null,
  };
}

async function login(email) {
  const result = await call('POST', '/auth/login', { email, password });
  if (!result.cookie) throw new Error('Login failed for ' + email);
  return result.cookie;
}

async function ensureDemoLearner(adminCookie) {
  const email = 'demo.learner@edubchain.local';
  const learnerPassword = 'DemoLearner@2026';
  try {
    const registered = await call(
      'POST',
      '/auth/register',
      { name: 'Học viên Demo', email, password: learnerPassword },
      undefined,
    );
    await call(
      'PUT',
      `/admin/users/${registered.data.id}`,
      { role: 'student', active: true, email_verified: true },
      adminCookie,
    );
    console.log('DEMO_LEARNER_CREATED', email);
    return;
  } catch {
    // Account may already exist; verify it below.
  }
  try {
    const login = await call('POST', '/auth/login', { email, password: learnerPassword });
    if (login.data?.id) {
      await call(
        'PUT',
        `/admin/users/${login.data.id}`,
        { role: 'student', active: true, email_verified: true },
        adminCookie,
      );
      console.log('DEMO_LEARNER_READY', email);
    }
  } catch (error) {
    console.warn('DEMO_LEARNER_SKIPPED', email, error.message);
  }
}

let storageAvailable = true;
async function uploadCover(course, courseId, cookie) {
  if (!course.cover_source || !storageAvailable) return null;
  try {
    const image = await fetch(course.cover_source, {
      headers: { 'User-Agent': 'Mozilla/5.0 Edu-Bchain seed' },
      signal: AbortSignal.timeout(60000),
    });
    if (!image.ok) throw new Error('cover fetch ' + image.status);
    const buffer = Buffer.from(await image.arrayBuffer());
    if (buffer.length > 5 * 1024 * 1024) throw new Error('cover quá lớn');
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: 'image/jpeg' }), 'cover.jpg');
    const uploaded = await call('POST', '/uploads?purpose=cover', form, cookie);
    await call('PUT', `/courses/${courseId}/cover`, { cover_key: uploaded.data.key }, cookie);
    console.log('COVER', course.title);
    return uploaded.data.key;
  } catch (error) {
    if (String(error.message).includes('Chưa cấu hình S3')) storageAvailable = false;
    console.warn('COVER_SKIPPED', course.title, error.message);
    return null;
  }
}

(async () => {
  const teacher = await login(teacherEmail);
  const admin = await login(adminEmail);
  await ensureDemoLearner(admin);
  const existing = (await call('GET', '/courses?q=', undefined, teacher)).data;
  const stats = { created: 0, repaired: 0, skipped: 0, covers: 0 };

  for (const course of courses) {
    const found = existing.find((item) => item.title === course.title);
    if (found) {
      if (!found.cover_key && !found.cover_url) {
        if (await uploadCover(course, found.id, teacher)) stats.covers += 1;
      }
      if (found.published && found.approval_status === 'approved') {
        console.log('SKIPPED', course.title);
        stats.skipped += 1;
        continue;
      }
      const detail = await call('GET', `/courses/${found.id}`, undefined, teacher);
      const existingQuestions = await call(
        'GET',
        `/courses/${found.id}/questions`,
        undefined,
        teacher,
      );
      for (const [index, lesson] of course.lessons.entries()) {
        if (!detail.data.lessons.some((item) => item.title === lesson.title)) {
          await call(
            'POST',
            `/courses/${found.id}/lessons`,
            { ...lesson, position: index + 1 },
            teacher,
          );
        }
      }
      for (const question of course.questions) {
        if (!existingQuestions.data.some((item) => item.prompt === question.prompt)) {
          await call('POST', `/courses/${found.id}/questions`, question, teacher);
        }
      }
      await call('POST', `/courses/${found.id}/publish`, { published: true }, teacher);
      await call('POST', `/admin/courses/${found.id}/review`, { approve: true }, admin);
      console.log('REPAIRED', course.title);
      stats.repaired += 1;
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
        price_tokens: course.price_tokens,
        quiz_question_count: course.quiz_question_count,
        quiz_time_limit_minutes: course.quiz_time_limit_minutes,
        randomize_questions: course.randomize_questions,
        randomize_options: course.randomize_options,
      },
      teacher,
    );
    const courseId = record.data.id;
    for (const [index, lesson] of course.lessons.entries()) {
      await call(
        'POST',
        `/courses/${courseId}/lessons`,
        { ...lesson, position: index + 1 },
        teacher,
      );
    }
    for (const question of course.questions) {
      await call('POST', `/courses/${courseId}/questions`, question, teacher);
    }
    await call('POST', `/courses/${courseId}/publish`, { published: true }, teacher);
    await call('POST', `/admin/courses/${courseId}/review`, { approve: true }, admin);
    if (await uploadCover(course, courseId, teacher)) stats.covers += 1;
    console.log('CREATED', course.title, courseId);
    stats.created += 1;
  }

  const all = (await call('GET', '/courses?q=', undefined, teacher)).data;
  console.log(
    JSON.stringify(
      {
        ...stats,
        total: courses.length,
        publishedCourses: all.filter((c) => c.published && c.approval_status === 'approved').length,
      },
      null,
      2,
    ),
  );
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
