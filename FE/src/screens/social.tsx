'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState, FormEvent } from 'react';
import {
  Search,
  BookOpen,
  GraduationCap,
  StickyNote,
  Bookmark,
  Award,
  ShieldCheck,
  KeyRound,
  Smartphone,
  LogOut,
  ArrowRight,
  Star,
  Users,
  Clock,
} from 'lucide-react';
import { api, del, post, useLoad, useAction, date } from '@/lib/api';
import type {
  Badge,
  Bookmark as BookmarkType,
  Course,
  LoginEvent,
  LoginSession,
  Note,
  Portfolio,
  PublicInstructor,
  TranscriptCourse,
} from '@/lib/types';
import { CourseCard, Empty, Loading, Notice, PageTitle, Require, Status } from '@/components/ui';
import { useSession } from '@/components/session';
import { useToast } from '@/components/toast';
import QRCode from 'qrcode';

function normalizeSearch(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function SearchScreen({ initial }: { initial: string }) {
  const [query, setQuery] = useState(initial);
  const data = useLoad<{
    courses: Course[];
    lessons: { id: string; title: string; course_id: string; course_title: string }[];
    instructors: {
      id: string;
      name: string;
      headline: string | null;
      avatar_key: string | null;
      avatar_url?: string | null;
      course_count: number;
    }[];
  }>('/search?q=');

  const normalized = normalizeSearch(query.trim());
  const filtered = useMemo(() => {
    if (!data.data) return null;
    if (!normalized) return data.data;
    const match = (...values: (string | null | undefined)[]) =>
      values.some((value) => value && normalizeSearch(value).includes(normalized));
    return {
      courses: data.data.courses.filter((course) =>
        match(course.title, course.description, course.category, course.instructor_name),
      ),
      lessons: data.data.lessons.filter((lesson) =>
        match(lesson.title, lesson.course_title),
      ),
      instructors: data.data.instructors.filter((instructor) =>
        match(instructor.name, instructor.headline),
      ),
    };
  }, [data.data, normalized]);

  function submit(e: FormEvent) {
    e.preventDefault();
  }

  const total = filtered
    ? filtered.courses.length + filtered.lessons.length + filtered.instructors.length
    : 0;

  return (
    <>
      <PageTitle
        eyebrow="TÌM KIẾM TOÀN CỤC"
        title="Tìm điều bạn cần"
        description="Khóa học, bài học và giảng viên trong một lần tìm."
      />
      <form className="search-box wide" onSubmit={submit}>
        <Search size={18} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ví dụ: blockchain, Solidity, chứng chỉ…"
          autoFocus
          aria-label="Tìm khóa học, bài học hoặc giảng viên"
        />
        <button className="button small-button" type="submit">
          Tìm
        </button>
      </form>
      <p className="search-hint" aria-live="polite">
        {normalized
          ? `${total} gợi ý cho “${query.trim()}” — cập nhật ngay khi bạn gõ.`
          : 'Đang hiển thị toàn bộ khóa học, bài học và giảng viên. Gõ để lọc gợi ý.'}
      </p>
      <Notice message={data.error} />
      {data.loading ? (
        <Loading />
      ) : filtered ? (
        <div className="search-results">
          <section className="panel">
            <h2>
              <BookOpen size={20} /> Khóa học ({filtered.courses.length})
            </h2>
            {filtered.courses.length ? (
              <div className="course-grid compact">
                {filtered.courses.map((course, index) => (
                  <CourseCard key={course.id} course={course} index={index} />
                ))}
              </div>
            ) : (
              <p className="muted">Không có khóa học phù hợp.</p>
            )}
          </section>
          <section className="panel">
            <h2>
              <GraduationCap size={20} /> Bài học ({filtered.lessons.length})
            </h2>
            {filtered.lessons.length ? (
              <div className="simple-list">
                {filtered.lessons.map((lesson) => (
                  <div className="simple-row" key={lesson.id}>
                    <div>
                      <strong>{lesson.title}</strong>
                      <small>{lesson.course_title}</small>
                    </div>
                    <Link className="text-link" href={'/learn/' + lesson.id}>
                      Mở bài học <ArrowRight size={14} />
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Không có bài học phù hợp.</p>
            )}
          </section>
          <section className="panel">
            <h2>
              <Users size={20} /> Giảng viên ({filtered.instructors.length})
            </h2>
            {filtered.instructors.length ? (
              <div className="simple-list">
                {filtered.instructors.map((instructor) => (
                  <div className="simple-row" key={instructor.id}>
                    <div>
                      <strong>{instructor.name}</strong>
                      <small>{instructor.headline || 'Giảng viên Edu-Bchain'}</small>
                    </div>
                    <Link className="text-link" href={'/instructors/' + instructor.id}>
                      Xem hồ sơ <ArrowRight size={14} />
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Không có giảng viên phù hợp.</p>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
export function NotesScreen() {
  const [tab, setTab] = useState<'notes' | 'bookmarks'>('notes');
  const notes = useLoad<Note[]>('/my/notes');
  const bookmarks = useLoad<BookmarkType[]>('/my/bookmarks');
  return (
    <Require roles={['student']}>
      <PageTitle
        eyebrow="KHÔNG GIAN CỦA BẠN"
        title="Ghi chú & bài đã lưu"
        description="Tổng hợp những điều bạn ghi lại và bài học muốn quay lại."
      />
      <div className="tabs">
        <button className={tab === 'notes' ? 'selected' : ''} onClick={() => setTab('notes')}>
          <StickyNote size={16} /> Ghi chú
        </button>
        <button
          className={tab === 'bookmarks' ? 'selected' : ''}
          onClick={() => setTab('bookmarks')}
        >
          <Bookmark size={16} /> Đã lưu
        </button>
      </div>
      <Notice message={notes.error || bookmarks.error} />
      {tab === 'notes' ? (
        notes.loading ? (
          <Loading />
        ) : notes.data?.length ? (
          <div className="note-grid">
            {notes.data.map((note) => (
              <article className="panel note-card" key={note.id}>
                <small>{note.course_title}</small>
                <h3>{note.lesson_title}</h3>
                <p>{note.content}</p>
                <div>
                  <span>{date(note.updated_at)}</span>
                  <Link className="text-link" href={'/learn/' + note.lesson_id}>
                    Mở bài <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty title="Chưa có ghi chú" description="Mở một bài học và ghi lại điều bạn học được." />
        )
      ) : bookmarks.loading ? (
        <Loading />
      ) : bookmarks.data?.length ? (
        <div className="simple-list panel">
          {bookmarks.data.map((item) => (
            <div className="simple-row" key={item.lesson_id}>
              <div>
                <strong>{item.lesson_title}</strong>
                <small>
                  {item.course_title} · {item.completed ? 'Đã hoàn thành' : 'Chưa hoàn thành'}
                </small>
              </div>
              <Link className="text-link" href={'/learn/' + item.lesson_id}>
                Mở bài <ArrowRight size={14} />
              </Link>
            </div>
          ))}
        </div>
      ) : (
        <Empty title="Chưa lưu bài học" description="Nhấn “Lưu bài học” khi đang đọc để quay lại sau." />
      )}
    </Require>
  );
}

export function TranscriptScreen() {
  const transcript = useLoad<TranscriptCourse[]>('/my/transcript');
  const badges = useLoad<Badge[]>('/my/badges');
  const streak = useLoad<{ current: number; longest: number; active_days: number }>('/my/streak');
  return (
    <Require roles={['student']}>
      <PageTitle
        eyebrow="KẾT QUẢ HỌC TẬP"
        title="Sổ điểm & thành tích"
        description="Tiến độ, điểm kiểm tra, bài tập và chứng chỉ của bạn."
      />
      {streak.data && (
        <div className="stats-grid three">
          <div className="stat-card">
            <span className="stat-icon"><Clock size={20} /></span>
            <small>Chuỗi hiện tại</small>
            <strong>{streak.data.current} ngày</strong>
          </div>
          <div className="stat-card">
            <span className="stat-icon"><Award size={20} /></span>
            <small>Chuỗi dài nhất</small>
            <strong>{streak.data.longest} ngày</strong>
          </div>
          <div className="stat-card">
            <span className="stat-icon"><BookOpen size={20} /></span>
            <small>Ngày có hoạt động</small>
            <strong>{streak.data.active_days}</strong>
          </div>
        </div>
      )}
      <div className="panel">
        <h2>Bảng điểm theo khóa</h2>
        {transcript.loading ? (
          <Loading />
        ) : transcript.data?.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Khóa học</th>
                  <th>Tiến độ</th>
                  <th>Quiz tốt nhất</th>
                  <th>Bài tập</th>
                  <th>Chứng chỉ</th>
                </tr>
              </thead>
              <tbody>
                {transcript.data.map((course) => (
                  <tr key={course.id}>
                    <td>
                      <strong>{course.title}</strong>
                      <small>{course.category}</small>
                    </td>
                    <td>
                      {course.completed_lessons}/{course.total_lessons}
                    </td>
                    <td>{course.best_score ?? '—'}/100</td>
                    <td>
                      {course.assignments_graded}/{course.assignments}
                      {course.assignment_average != null
                        ? ` · TB ${Number(course.assignment_average).toFixed(1)}%`
                        : ''}
                    </td>
                    <td>
                      {course.certificate_status ? (
                        <Status value={course.certificate_status} />
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Bạn chưa ghi danh khóa học nào.</p>
        )}
      </div>
      <div className="panel">
        <h2>Thành tích</h2>
        {badges.loading ? (
          <Loading />
        ) : (
          <div className="badge-grid">
            {badges.data?.map((badge) => (
              <div className={`badge-card ${badge.earned ? 'earned' : ''}`} key={badge.slug}>
                <Award size={26} />
                <strong>{badge.name}</strong>
                <p>{badge.description}</p>
                <small>{badge.earned ? date(badge.awarded_at || '') : 'Chưa đạt'}</small>
              </div>
            ))}
          </div>
        )}
      </div>
    </Require>
  );
}

export function InstructorScreen({ id }: { id: string }) {
  const r = useLoad<PublicInstructor>('/instructors/' + id);
  if (r.loading) return <Loading />;
  if (!r.data) return <Notice message={r.error} />;
  const { instructor, courses, stats } = r.data;
  return (
    <>
      <div className="instructor-hero panel">
        <div className="avatar xl">
          {instructor.avatar_url ? (
            <img src={instructor.avatar_url} alt="" />
          ) : (
            instructor.name.split(' ').at(-1)?.[0]
          )}
        </div>
        <div>
          <div className="eyebrow">GIẢNG VIÊN</div>
          <h1>{instructor.name}</h1>
          <p>{instructor.headline || 'Giảng viên tại Edu-Bchain'}</p>
          {instructor.bio && <p className="muted">{instructor.bio}</p>}
        </div>
      </div>
      <div className="stats-grid three">
        <div className="stat-card">
          <small>Khóa học</small>
          <strong>{stats.courses}</strong>
        </div>
        <div className="stat-card">
          <small>Học viên</small>
          <strong>{stats.students}</strong>
        </div>
        <div className="stat-card">
          <small>Chứng chỉ đã cấp</small>
          <strong>{stats.certificates}</strong>
        </div>
      </div>
      <div className="section-heading">
        <h2>Khóa học của giảng viên</h2>
      </div>
      <div className="course-grid">
        {courses.map((course, index) => (
          <CourseCard key={course.id} course={course} index={index} />
        ))}
      </div>
    </>
  );
}

const badgeNames: Record<string, string> = {
  'first-step': 'Bước đầu tiên',
  'first-quiz': 'Vượt qua thử thách',
  'perfect-score': 'Điểm tuyệt đối',
  'first-certificate': 'Chứng chỉ đầu tiên',
  'five-courses': 'Nhà học giả',
  'seven-day-streak': 'Bền bỉ 7 ngày',
  'first-review': 'Người phản hồi',
};

export function PortfolioScreen({ slug }: { slug: string }) {
  const r = useLoad<Portfolio>('/public/portfolio/' + slug);
  if (r.loading) return <Loading />;
  if (!r.data) return <Notice message={r.error} />;
  const { user, certificates, badges } = r.data;
  return (
    <div className="portfolio">
      <header className="portfolio-hero">
        <div className="avatar xl">
          {user.avatar_url ? <img src={user.avatar_url} alt="" /> : user.name.split(' ').at(-1)?.[0]}
        </div>
        <div>
          <div className="eyebrow">HỒ SƠ HỌC TẬP CÔNG KHAI</div>
          <h1>{user.name}</h1>
          <p>{user.headline || 'Học viên Edu-Bchain'}</p>
          {user.bio && <p className="muted">{user.bio}</p>}
        </div>
      </header>
      <section className="panel">
        <h2>
          <Award size={20} /> Chứng chỉ đã nhận
        </h2>
        {certificates.length ? (
          <div className="portfolio-certs">
            {certificates.map((certificate) => (
              <article key={certificate.id} className="portfolio-cert">
                <div>
                  <strong>{certificate.course_title}</strong>
                  <small>
                    {certificate.category} · {date(certificate.issued_at)}
                  </small>
                </div>
                <Status value={certificate.status} />
                <Link className="text-link" href={'/verify/' + certificate.id}>
                  Xác minh <ArrowRight size={14} />
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted">Chưa có chứng chỉ công khai.</p>
        )}
      </section>
      <section className="panel">
        <h2>
          <Star size={20} /> Thành tích
        </h2>
        <div className="badge-grid">
          {badges.length ? (
            badges.map((badge) => (
              <div className="badge-card earned" key={badge.badge_slug}>
                <Award size={24} />
                <strong>{badgeNames[badge.badge_slug] || badge.badge_slug}</strong>
                <small>{date(badge.awarded_at)}</small>
              </div>
            ))
          ) : (
            <p className="muted">Chưa có thành tích công khai.</p>
          )}
        </div>
      </section>
    </div>
  );
}

export function SecurityScreen() {
  return (
    <Require>
      <SecurityContent />
    </Require>
  );
}
function SecurityContent() {
  const status = useLoad<{ enabled: boolean }>('/my/2fa/status');
  const sessions = useLoad<LoginSession[]>('/my/sessions');
  const history = useLoad<LoginEvent[]>('/my/login-history');
  const a = useAction();
  const toast = useToast();
  const [setup, setSetup] = useState<{ secret: string; otpauth_url: string } | null>(null);
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState<string[]>([]);
  const [password, setPassword] = useState('');
  useEffect(() => {
    if (!setup) return;
    void QRCode.toDataURL(setup.otpauth_url, { width: 220, margin: 1 }).then(setQr);
  }, [setup]);
  return (
    <>
      <PageTitle
        eyebrow="BẢO MẬT TÀI KHOẢN"
        title="Bảo vệ tài khoản"
        description="2FA, thiết bị đăng nhập và lịch sử truy cập."
      />
      <div className="security-grid">
        <section className="panel">
          <h2>
            <ShieldCheck size={20} /> Xác thực hai lớp (2FA)
          </h2>
          {status.data?.enabled ? (
            <>
              <p className="muted">
                2FA đang bật. Mỗi lần đăng nhập bạn cần mã 6 số hoặc mã dự phòng.
              </p>
              <form
                className="stack-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void a.run(async () => {
                    await post('/my/2fa/disable', { password, code });
                    setPassword('');
                    setCode('');
                    status.reload();
                    toast('Đã tắt 2FA.');
                  });
                }}
              >
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Mật khẩu hiện tại"
                  required
                />
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="Mã 2FA"
                  required
                />
                <button className="button" disabled={a.busy}>
                  Tắt 2FA
                </button>
              </form>
            </>
          ) : setup ? (
            <>
              <p>Quét QR bằng Google Authenticator, Authy hoặc ứng dụng TOTP.</p>
              {qr && <img className="qr-image" src={qr} alt="QR 2FA" />}
              <p className="form-note">
                Hoặc nhập thủ công: <code>{setup.secret}</code>
              </p>
              <form
                className="stack-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void a.run(async () => {
                    const result = await post<{ recovery_codes: string[] }>('/my/2fa/enable', {
                      code,
                    });
                    setRecovery(result.recovery_codes);
                    setSetup(null);
                    setCode('');
                    status.reload();
                    toast('Đã bật 2FA. Hãy lưu mã dự phòng.');
                  });
                }}
              >
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="Nhập mã 6 số"
                  required
                />
                <button className="button primary" disabled={a.busy}>
                  Xác nhận bật 2FA
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="muted">Bật 2FA để bảo vệ tài khoản nếu mật khẩu bị lộ.</p>
              <button
                className="button primary"
                disabled={a.busy}
                onClick={() =>
                  void a.run(async () => {
                    setSetup(await post('/my/2fa/setup'));
                  })
                }
              >
                <KeyRound size={16} /> Thiết lập 2FA
              </button>
            </>
          )}
          {recovery.length > 0 && (
            <div className="recovery-box">
              <strong>Mã dự phòng — chỉ hiển thị một lần</strong>
              <div>
                {recovery.map((value) => (
                  <code key={value}>{value}</code>
                ))}
              </div>
            </div>
          )}
          <Notice message={a.error} />
        </section>
        <section className="panel">
          <h2>
            <Smartphone size={20} /> Phiên đăng nhập
          </h2>
          {sessions.loading ? (
            <Loading />
          ) : (
            <div className="simple-list">
              {sessions.data?.map((session) => (
                <div className="simple-row" key={session.id}>
                  <div>
                    <strong>
                      {session.is_current ? 'Thiết bị này' : session.user_agent || 'Thiết bị'}
                    </strong>
                    <small>
                      {session.ip || 'Không rõ IP'} · {date(session.last_seen)}
                    </small>
                  </div>
                  {!session.is_current && (
                    <button
                      className="button small-button"
                      onClick={() =>
                        void a.run(async () => {
                          await del('/my/sessions/' + session.id);
                          sessions.reload();
                          toast('Đã thu hồi phiên.');
                        })
                      }
                    >
                      <LogOut size={14} /> Thu hồi
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      <section className="panel">
        <h2>Lịch sử đăng nhập</h2>
        {history.loading ? (
          <Loading />
        ) : (
          <div className="simple-list">
            {history.data?.map((event, index) => (
              <div className="simple-row" key={index}>
                <div>
                  <strong>{event.success ? 'Đăng nhập thành công' : 'Đăng nhập thất bại'}</strong>
                  <small>
                    {event.ip || 'Không rõ IP'} · {date(event.created_at)}
                  </small>
                </div>
                <span className={'badge ' + (event.success ? 'green' : '')}>
                  {event.success ? 'OK' : 'Từ chối'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
