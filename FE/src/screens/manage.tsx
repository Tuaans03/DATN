'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  ArrowRight,
  Coins,
  Ticket,
  Settings2,
  BookOpen,
  Users,
  Award,
  Clock3,
  Pencil,
  Trash2,
  X,
  Check,
  ArrowLeft,
  RefreshCw,
  Download,
} from 'lucide-react';
import { PageTitle, Require, Notice, Loading, Empty, Status, Pager } from '@/components/ui';
import { useToast } from '@/components/toast';
import { useSession } from '@/components/session';
import { api, useLoad, useAction, post, put, date } from '@/lib/api';
import type { Course, Detail, Certificate, Question, Lesson, User, Paginated } from '@/lib/types';

type CourseForm = {
  title: string;
  description: string;
  category: string;
  level: string;
  pass_score: number;
  price_tokens: number;
};
const initialCourse: CourseForm = {
  title: '',
  description: '',
  category: 'Blockchain',
  level: 'Cơ bản',
  pass_score: 70,
  price_tokens: 0,
};
function CourseFields({
  value,
  onChange,
}: {
  value: CourseForm;
  onChange: (v: CourseForm) => void;
}) {
  return (
    <>
      <label>
        Tên khóa học
        <input
          required
          minLength={4}
          maxLength={160}
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
        />
      </label>
      <label>
        Mô tả
        <textarea
          required
          minLength={10}
          maxLength={10000}
          rows={4}
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
        />
      </label>
      <div className="form-grid">
        <label>
          Danh mục
          <input
            required
            minLength={2}
            maxLength={60}
            value={value.category}
            onChange={(e) => onChange({ ...value, category: e.target.value })}
          />
        </label>
        <label>
          Cấp độ
          <select
            value={value.level}
            onChange={(e) => onChange({ ...value, level: e.target.value })}
          >
            {['Cơ bản', 'Trung cấp', 'Nâng cao'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Điểm đạt (%)
          <input
            required
            type="number"
            min={1}
            max={100}
            value={value.pass_score}
            onChange={(e) => onChange({ ...value, pass_score: Number(e.target.value) })}
          />
        </label>
        <label>
          Học phí (EDU)
          <input
            required
            type="number"
            min={0}
            max={1000000}
            value={value.price_tokens}
            onChange={(e) => onChange({ ...value, price_tokens: Number(e.target.value) })}
          />
        </label>
      </div>
    </>
  );
}
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [close]);
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <section
        className="modal panel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="section-heading">
          <h2>{title}</h2>
          <button aria-label="Đóng" className="icon-button" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function Manage() {
  return (
    <Require roles={['admin', 'instructor']}>
      <ManageContent />
    </Require>
  );
}
function ManageContent() {
  const courses = useLoad<Course[]>('/courses?manage=true'),
    overview = useLoad<Record<string, number>>('/manage/overview');
  const [certPage, setCertPage] = useState(1);
  const certs = useLoad<Paginated<Certificate>>(
    '/manage/certificates?page=' + certPage + '&limit=20',
  );
  const [open, setOpen] = useState(false),
    [form, setForm] = useState(initialCourse),
    [revoke, setRevoke] = useState<string | null>(null),
    [reason, setReason] = useState(''),
    a = useAction(),
    toast = useToast(),
    router = useRouter(),
    { user } = useSession();
  const isAdmin = user?.role === 'admin';
  function create(e: FormEvent) {
    e.preventDefault();
    void a.run(async () => {
      const c = await post<{ id: string }>('/courses', form);
      setOpen(false);
      toast('Đã tạo bản nháp khóa học.');
      router.push('/manage/courses/' + c.id);
    });
  }
  const refresh = () => {
    courses.reload();
    overview.reload();
    certs.reload();
  };
  return (
    <>
      <PageTitle
        eyebrow="KHÔNG GIAN GIẢNG DẠY"
        title="Quản lý đào tạo"
        description="Xây dựng khóa học, theo dõi kết quả và quản lý chứng chỉ."
        action={
          <button
            className="button primary"
            onClick={() => {
              a.setError('');
              setForm(initialCourse);
              setOpen(true);
            }}
          >
            <Plus size={17} />
            Tạo khóa học
          </button>
        }
      />
      <Notice
        message={
          courses.error || overview.error || certs.error || (!open && !revoke ? a.error : '')
        }
      />
      <div className="stats-grid four">
        {[
          { key: 'courses', label: 'Khóa học', Icon: BookOpen },
          { key: 'students', label: 'Học viên ghi danh', Icon: Users },
          { key: 'certificates', label: 'Chứng chỉ', Icon: Award },
          { key: 'pending', label: 'Chờ giao dịch', Icon: Clock3 },
        ].map(({ key, label, Icon }) => (
          <div className="stat-card" key={key}>
            <span className="stat-icon violet">
              <Icon size={21} />
            </span>
            <div>
              <span className="stat-label">{label}</span>
              <strong>{overview.data?.[key] ?? '—'}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="quick-links">
        <Link className="quick-link" href="/manage/revenue">
          <Coins size={20} />
          <span>
            <strong>Doanh thu EDU</strong>
            <small>Học phí đã xác minh trên Sepolia</small>
          </span>
          <ArrowRight size={16} />
        </Link>
        <Link className="quick-link" href="/manage/coupons">
          <Ticket size={20} />
          <span>
            <strong>Mã giảm giá</strong>
            <small>Khuyến mãi cho khóa trả phí</small>
          </span>
          <ArrowRight size={16} />
        </Link>
        <Link className="quick-link" href={'/manage/courses/' + (courses.data?.[0]?.id || '') + '/advanced'}>
          <Settings2 size={20} />
          <span>
            <strong>Quản lý nâng cao</strong>
            <small>Chương, tài nguyên, bài tập, câu hỏi nhiều loại</small>
          </span>
          <ArrowRight size={16} />
        </Link>
      </div>
      <section className="panel">
        <div className="section-heading">
          <h2>Khóa học của bạn</h2>
          <button className="icon-button" onClick={refresh} aria-label="Cập nhật">
            <RefreshCw size={17} />
          </button>
        </div>
        {courses.loading ? (
          <Loading />
        ) : !courses.data?.length ? (
          <Empty
            title="Bắt đầu khóa học đầu tiên"
            description="Thêm bài học và câu hỏi trước khi xuất bản."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Khóa học</th>
                  <th>Trạng thái</th>
                  <th>Bài học</th>
                  <th>Học viên</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {courses.data.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.title}</strong>
                      <small>
                        {c.instructor_name} · {c.category}
                      </small>
                    </td>
                    <td>
                      <span className={'badge ' + (c.published ? 'green' : '')}>
                        {c.published
                          ? 'Đã xuất bản'
                          : c.approval_status === 'pending'
                            ? 'Chờ duyệt'
                            : c.approval_status === 'rejected'
                              ? 'Bị từ chối'
                              : 'Bản nháp'}
                      </span>
                    </td>
                    <td>{c.lesson_count}</td>
                    <td>{c.student_count}</td>
                    <td>
                      <div className="row-actions">
                        <Link className="button small-button" href={'/manage/courses/' + c.id}>
                          Quản lý <ArrowRight size={14} />
                        </Link>
                        <Link
                          className="button small-button"
                          href={'/manage/courses/' + c.id + '/advanced'}
                        >
                          Nâng cao
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>Theo dõi chứng chỉ</h2>
            <p className="muted">
              Trạng thái xác nhận phản ánh kết quả giao dịch thật. Lỗi RPC được giữ lại để xử lý
              tiếp.
            </p>
          </div>
          <Link className="text-link" href="/manage/system">
            Sức khỏe hệ thống <ArrowRight size={15} />
          </Link>
        </div>
        {certs.loading ? (
          <Loading />
        ) : !certs.data?.items.length ? (
          <p className="muted">Chưa có yêu cầu cấp chứng chỉ.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Học viên / khóa học</th>
                  <th>Điểm</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {certs.data.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.learner_name}</strong>
                      <small>{c.course_title}</small>
                      {c.last_error && <small className="error-text">{c.last_error}</small>}
                      {c.revoke_reason && <small>Lý do thu hồi: {c.revoke_reason}</small>}
                      {c.pending_revocation && (
                        <small className="warn-text">
                          Đang chờ admin duyệt: {c.pending_revocation.reason}
                        </small>
                      )}
                    </td>
                    <td>{c.score}</td>
                    <td>
                      <Status value={c.status} />
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link className="text-link" href={'/verify/' + c.id}>
                          Xác minh
                        </Link>
                        {c.status === 'confirmed' && !c.pending_revocation && (
                          <button
                            className="button small-button danger"
                            onClick={() => {
                              a.setError('');
                              setReason('');
                              setRevoke(c.id);
                            }}
                          >
                            {isAdmin ? 'Thu hồi' : 'Gửi thu hồi'}
                          </button>
                        )}
                        {c.pending_revocation && (
                          <span className="badge warn">Chờ admin duyệt</span>
                        )}
                        {c.status === 'failed' && (
                          <button
                            className="button small-button"
                            disabled={a.busy}
                            onClick={() => {
                              void a.run(async () => {
                                await post('/certificates/' + c.id + '/retry');
                                toast('Đã đưa tác vụ thất bại trở lại hàng đợi.');
                                refresh();
                              });
                            }}
                          >
                            Thử lại
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {certs.data && (
          <Pager
            page={certs.data.page}
            limit={certs.data.limit}
            total={certs.data.total}
            onChange={setCertPage}
          />
        )}
      </section>
      {open && (
        <Modal title="Tạo khóa học mới" close={() => setOpen(false)}>
          <form onSubmit={create}>
            <CourseFields value={form} onChange={setForm} />
            <Notice message={a.error} />
            <button className="button primary" disabled={a.busy}>
              Tạo bản nháp <ArrowRight size={16} />
            </button>
          </form>
        </Modal>
      )}
      {revoke && (
        <Modal
          title={isAdmin ? 'Thu hồi chứng chỉ' : 'Gửi đề nghị thu hồi'}
          close={() => setRevoke(null)}
        >
          <p>
            {isAdmin
              ? 'Giao dịch thu hồi sẽ được gửi lên Sepolia ngay sau khi xác nhận. Chứng chỉ không được khôi phục bằng cách sửa dữ liệu.'
              : 'Đề nghị sẽ được gửi tới quản trị viên. Chứng chỉ chỉ bị thu hồi sau khi admin duyệt và giao dịch trên Sepolia được xác nhận.'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(async () => {
                await post(
                  '/certificates/' +
                    revoke +
                    (isAdmin ? '/revoke' : '/revocation-request'),
                  { reason },
                );
                setRevoke(null);
                toast(
                  isAdmin
                    ? 'Đã gửi giao dịch thu hồi chứng chỉ.'
                    : 'Đã gửi đề nghị thu hồi, đang chờ admin duyệt.',
                );
                refresh();
              });
            }}
          >
            <label>
              Lý do thu hồi
              <textarea
                required
                minLength={10}
                maxLength={1000}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <Notice message={a.error} />
            <button className="button danger" disabled={a.busy}>
              {isAdmin ? 'Xác nhận thu hồi' : 'Gửi đề nghị'}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function CourseEditor({ id }: { id: string }) {
  return (
    <Require roles={['admin', 'instructor']}>
      <EditorContent id={id} />
    </Require>
  );
}
type Learner = {
  id: string;
  name: string;
  email: string;
  completed_lessons: number;
  total_lessons: number;
  best_score: number | null;
  certificate_status: string | null;
};
function PricePanel({
  courseId,
  current,
  onUpdated,
}: {
  courseId: string;
  current: number;
  onUpdated: () => void;
}) {
  const [value, setValue] = useState(current);
  const a = useAction();
  const toast = useToast();
  useEffect(() => setValue(current), [current]);
  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <h2>Học phí token</h2>
          <p className="muted">
            0 EDU là miễn phí. Học viên thanh toán bằng token EDU trên Sepolia; thay đổi giá không
            ảnh hưởng người đã ghi danh.
          </p>
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            await put('/courses/' + courseId + '/price', { price_tokens: value });
            toast('Đã cập nhật học phí khóa học.');
            onUpdated();
          });
        }}
      >
        <label>
          Học phí (EDU)
          <input
            required
            type="number"
            min={0}
            max={1000000}
            value={value}
            onChange={(e) => setValue(Number(e.target.value))}
          />
        </label>
        <Notice message={a.error} />
        <button className="button primary" disabled={a.busy || value === current}>
          Cập nhật học phí
        </button>
      </form>
    </section>
  );
}
function EditorContent({ id }: { id: string }) {
  const r = useLoad<Detail>('/courses/' + id),
    questions = useLoad<Question[]>('/courses/' + id + '/questions'),
    students = useLoad<Learner[]>('/courses/' + id + '/students');
  const a = useAction();
  const toast = useToast();
  const [course, setCourse] = useState<CourseForm | null>(null),
    [editingCourse, setEditingCourse] = useState(false);
  const [lesson, setLesson] = useState<{
    id?: string;
    title: string;
    content: string;
    video_url: string;
    position: number;
  } | null>(null);
  const [question, setQuestion] = useState<{
    id?: string;
    prompt: string;
    options: string[];
    correct_index: number;
  } | null>(null);
  const [deleting, setDeleting] = useState<{ kind: 'lessons' | 'questions'; id: string } | null>(
    null,
  );
  function refresh() {
    r.reload();
    questions.reload();
    students.reload();
  }
  if (r.loading) return <Loading />;
  if (!r.data) return <Notice message={r.error} />;
  const { course: c, lessons, can_manage } = r.data;
  const canPublish = lessons.length > 0 && (questions.data?.length ?? 0) > 0;
  const editable = !c.published && !students.loading && (students.data?.length ?? 0) === 0;
  if (!can_manage) return <Notice message="Bạn không có quyền quản lý khóa học này." />;
  return (
    <>
      <Link className="back-link" href="/manage">
        <ArrowLeft size={15} />
        Quản lý đào tạo
      </Link>
      <PageTitle
        eyebrow={c.published ? 'KHÓA HỌC ĐÃ XUẤT BẢN' : 'BẢN NHÁP KHÓA HỌC'}
        title={c.title}
        description="Nội dung chỉ được sửa khi chưa xuất bản và chưa có học viên ghi danh."
        action={
          <button
            className={'button ' + (c.published ? '' : 'primary')}
            disabled={a.busy || (!c.published && !canPublish)}
            title={
              !c.published && !canPublish
                ? 'Cần ít nhất một bài học và một câu hỏi trước khi xuất bản'
                : undefined
            }
            onClick={() => {
              void a.run(async () => {
                await post('/courses/' + id + '/publish', { published: !c.published });
                toast(c.published ? 'Đã ẩn khóa học khỏi danh mục.' : 'Đã xuất bản khóa học.');
                refresh();
              });
            }}
          >
            {c.published ? 'Ẩn khỏi danh mục' : 'Xuất bản khóa học'}
            <Check size={16} />
          </button>
        }
      />
      <Notice
        message={
          r.error ||
          questions.error ||
          students.error ||
          (!lesson && !question && !editingCourse && !deleting ? a.error : '')
        }
      />
      {!c.published && (
        <div className="publish-checklist">
          <span className={lessons.length ? 'done' : ''}>
            <Check size={14} /> Bài học: {lessons.length}
          </span>
          <span className={(questions.data?.length ?? 0) ? 'done' : ''}>
            <Check size={14} /> Câu hỏi: {questions.data?.length ?? 0}
          </span>
          <strong className={canPublish ? 'done' : ''}>
            {canPublish ? 'Sẵn sàng xuất bản' : 'Cần thêm nội dung trước khi xuất bản'}
          </strong>
        </div>
      )}
      {!editable && (
        <div className="info-box">
          Nội dung đang được khóa vì khóa học đã xuất bản hoặc đã có học viên ghi danh. Hãy tạo khóa
          học mới nếu cần thay đổi bài học hoặc đề kiểm tra.
        </div>
      )}
      <section className="panel">
        <div className="section-heading">
          <h2>Thông tin khóa học</h2>
          {editable && (
            <button
              className="button small-button"
              onClick={() => {
                a.setError('');
                setCourse(c);
                setEditingCourse(true);
              }}
            >
              <Pencil size={14} />
              Chỉnh sửa
            </button>
          )}
        </div>
        <p>{c.description}</p>
        <div className="detail-meta">
          <span>{c.category}</span>
          <span>{c.level}</span>
          <span>Ngưỡng đạt: {c.pass_score}%</span>
          <span>{c.price_tokens > 0 ? `Học phí: ${c.price_tokens} EDU` : 'Miễn phí'}</span>
        </div>
      </section>
      <PricePanel courseId={id} current={c.price_tokens} onUpdated={refresh} />
      <section className="panel">
        <div className="section-heading">
          <h2>Bài học ({lessons.length})</h2>
          {editable && (
            <button
              className="button small-button"
              onClick={() => {
                a.setError('');
                setLesson({
                  title: '',
                  content: '',
                  video_url: '',
                  position: Math.max(0, ...lessons.map((l) => l.position)) + 1,
                });
              }}
            >
              <Plus size={15} />
              Thêm bài học
            </button>
          )}
        </div>
        <div className="lesson-list">
          {lessons.map((l) => (
            <div className="lesson-row" key={l.id}>
              <span className="lesson-number">{l.position}</span>
              <div>
                <strong>{l.title}</strong>
              </div>
              {editable && (
                <>
                  <button
                    aria-label={'Sửa ' + l.title}
                    className="icon-button"
                    disabled={a.busy}
                    onClick={() => {
                      void a.run(async () => {
                        const data = await api<Lesson>('/lessons/' + l.id);
                        setLesson({ ...data, video_url: data.video_url || '' });
                      });
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    aria-label={'Xóa ' + l.title}
                    className="icon-button danger-text"
                    onClick={() => {
                      a.setError('');
                      setDeleting({ kind: 'lessons', id: l.id });
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <div className="section-heading">
          <h2>Câu hỏi kiểm tra ({questions.data?.length || 0})</h2>
          {editable && (
            <button
              className="button small-button"
              onClick={() => {
                a.setError('');
                setQuestion({ prompt: '', options: ['', '', '', ''], correct_index: 0 });
              }}
            >
              <Plus size={15} />
              Thêm câu hỏi
            </button>
          )}
        </div>
        {questions.data?.map((q, i) => (
          <div className="managed-question" key={q.id}>
            <div className="section-heading">
              <h3>
                {i + 1}. {q.prompt}
              </h3>
              {editable && (
                <div className="row-actions">
                  <button
                    className="icon-button"
                    aria-label={'Sửa câu ' + (i + 1)}
                    onClick={() => {
                      a.setError('');
                      setQuestion({ ...q, correct_index: q.correct_index ?? 0 });
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="icon-button danger-text"
                    aria-label={'Xóa câu ' + (i + 1)}
                    onClick={() => {
                      a.setError('');
                      setDeleting({ kind: 'questions', id: q.id });
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
            <ul>
              {q.options.map((o, j) => (
                <li className={j === q.correct_index ? 'correct-option' : ''} key={j}>
                  {String.fromCharCode(65 + j)}. {o}
                  {j === q.correct_index && <Check size={14} />}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      <section className="panel">
        <h2>Tiến độ học viên</h2>
        {students.data?.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Học viên</th>
                  <th>Tiến độ</th>
                  <th>Điểm cao nhất</th>
                  <th>Chứng chỉ</th>
                </tr>
              </thead>
              <tbody>
                {students.data.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.name}</strong>
                      <small>{s.email}</small>
                    </td>
                    <td>
                      {s.completed_lessons}/{s.total_lessons}
                    </td>
                    <td>{s.best_score ?? 'Chưa thi'}</td>
                    <td>
                      {s.certificate_status ? <Status value={s.certificate_status} /> : 'Chưa cấp'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Chưa có học viên ghi danh.</p>
        )}
      </section>
      {editingCourse && course && (
        <Modal title="Chỉnh sửa khóa học" close={() => setEditingCourse(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(async () => {
                await put('/courses/' + id, course);
                setEditingCourse(false);
                toast('Đã cập nhật thông tin khóa học.');
                refresh();
              });
            }}
          >
            <CourseFields value={course} onChange={setCourse} />
            <Notice message={a.error} />
            <button className="button primary" disabled={a.busy}>
              Lưu thay đổi
            </button>
          </form>
        </Modal>
      )}
      {lesson && (
        <Modal
          title={lesson.id ? 'Chỉnh sửa bài học' : 'Thêm bài học'}
          close={() => setLesson(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(async () => {
                if (lesson.id) await put('/lessons/' + lesson.id, lesson);
                else await post('/courses/' + id + '/lessons', lesson);
                setLesson(null);
                toast(lesson.id ? 'Đã cập nhật bài học.' : 'Đã thêm bài học mới.');
                refresh();
              });
            }}
          >
            <label>
              Tên bài học
              <input
                required
                minLength={2}
                maxLength={160}
                value={lesson.title}
                onChange={(e) => setLesson({ ...lesson, title: e.target.value })}
              />
            </label>
            <label>
              Thứ tự
              <input
                required
                type="number"
                min={1}
                max={10000}
                value={lesson.position}
                onChange={(e) => setLesson({ ...lesson, position: Number(e.target.value) })}
              />
            </label>
            <label>
              Nội dung (văn bản)
              <textarea
                required
                minLength={10}
                maxLength={50000}
                rows={9}
                value={lesson.content}
                onChange={(e) => setLesson({ ...lesson, content: e.target.value })}
              />
            </label>
            <label>
              Liên kết video HTTPS (không bắt buộc)
              <input
                type="url"
                value={lesson.video_url}
                onChange={(e) => setLesson({ ...lesson, video_url: e.target.value })}
              />
            </label>
            <Notice message={a.error} />
            <button className="button primary" disabled={a.busy}>
              Lưu bài học
            </button>
          </form>
        </Modal>
      )}
      {question && (
        <Modal
          title={question.id ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi'}
          close={() => setQuestion(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(async () => {
                if (question.id) await put('/questions/' + question.id, question);
                else await post('/courses/' + id + '/questions', question);
                setQuestion(null);
                toast(question.id ? 'Đã cập nhật câu hỏi.' : 'Đã thêm câu hỏi mới.');
                refresh();
              });
            }}
          >
            <label>
              Câu hỏi
              <textarea
                required
                minLength={4}
                maxLength={2000}
                rows={2}
                value={question.prompt}
                onChange={(e) => setQuestion({ ...question, prompt: e.target.value })}
              />
            </label>
            <div className="form-note">Chọn nút tròn để đánh dấu đáp án đúng.</div>
            {question.options.map((o, j) => (
              <div className="option-editor" key={j}>
                <input
                  aria-label={'Đáp án đúng ' + String.fromCharCode(65 + j)}
                  type="radio"
                  name="correct"
                  checked={question.correct_index === j}
                  onChange={() => setQuestion({ ...question, correct_index: j })}
                />
                <input
                  aria-label={'Nội dung đáp án ' + String.fromCharCode(65 + j)}
                  required
                  maxLength={1000}
                  value={o}
                  onChange={(e) =>
                    setQuestion({
                      ...question,
                      options: question.options.map((v, k) => (k === j ? e.target.value : v)),
                    })
                  }
                />
              </div>
            ))}
            <Notice message={a.error} />
            <button className="button primary" disabled={a.busy}>
              Lưu câu hỏi
            </button>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal title="Xác nhận xóa nội dung" close={() => setDeleting(null)}>
          <p>
            Bạn đang xóa {deleting.kind === 'lessons' ? 'bài học' : 'câu hỏi'} khỏi bản nháp. Thao
            tác chỉ được phép nếu khóa học chưa có học viên.
          </p>
          <Notice message={a.error} />
          <button
            className="button danger"
            disabled={a.busy}
            onClick={() => {
              void a.run(async () => {
                await api('/' + deleting.kind + '/' + deleting.id, { method: 'DELETE' });
                setDeleting(null);
                toast('Đã xóa nội dung khỏi bản nháp.');
                refresh();
              });
            }}
          >
            Xóa nội dung
          </button>
        </Modal>
      )}
    </>
  );
}
export function Admin() {
  return (
    <Require roles={['admin']}>
      <AdminContent />
    </Require>
  );
}
type Audit = {
  id: number;
  action: string;
  actor: string | null;
  entity_id: string | null;
  created_at: string;
  details: Record<string, unknown>;
};
function AdminContent() {
  const [userPage, setUserPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const users = useLoad<Paginated<User>>('/admin/users?page=' + userPage + '&limit=20'),
    logs = useLoad<Paginated<Audit>>(
      '/admin/audit?page=' +
        auditPage +
        '&limit=20' +
        (actionFilter ? '&action=' + encodeURIComponent(actionFilter) : ''),
    ),
    a = useAction(),
    toast = useToast();
  const [edit, setEdit] = useState<User | null>(null);
  return (
    <>
      <PageTitle
        eyebrow="QUẢN TRỊ HỆ THỐNG"
        title="Người dùng & nhật ký"
        description="Quản lý vai trò, khóa tài khoản và đối chiếu các thao tác quan trọng."
      />
      <Notice message={users.error || logs.error || (!edit ? a.error : '')} />
      <section className="panel">
        <h2>Tài khoản ({users.data?.total ?? 0})</h2>
        {users.loading ? (
          <Loading />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.data?.items.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      <small>{u.email}</small>
                    </td>
                    <td>
                      {
                        { admin: 'Quản trị viên', instructor: 'Giảng viên', student: 'Người học' }[
                          u.role
                        ]
                      }
                    </td>
                    <td>
                      <span className={'badge ' + (u.active ? 'green' : '')}>
                        {u.active ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td>
                      {u.role !== 'admin' && (
                        <button
                          className="button small-button"
                          onClick={() => {
                            a.setError('');
                            setEdit(u);
                          }}
                        >
                          Chỉnh sửa
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {users.data && (
          <Pager
            page={users.data.page}
            limit={users.data.limit}
            total={users.data.total}
            onChange={setUserPage}
          />
        )}
      </section>
      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>Nhật ký gần đây</h2>
            <p className="muted">Lọc theo tên thao tác, ví dụ course.published.</p>
          </div>
          <div className="row-actions">
            <input
              className="filter-input"
              aria-label="Lọc nhật ký theo thao tác"
              placeholder="Lọc thao tác…"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setAuditPage(1);
              }}
            />
            <button className="icon-button" aria-label="Cập nhật nhật ký" onClick={logs.reload}>
              <RefreshCw size={17} />
            </button>
            <a
              className="button small-button"
              href={
                '/api/admin/audit/export' +
                (actionFilter ? '?action=' + encodeURIComponent(actionFilter) : '')
              }
              download
            >
              <Download size={14} /> Xuất CSV
            </a>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Thao tác</th>
                <th>Người thực hiện</th>
                <th>Ngày</th>
                <th>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {logs.data?.items.map((l) => (
                <tr key={l.id}>
                  <td>
                    <code>{l.action}</code>
                  </td>
                  <td>{l.actor || 'Hệ thống'}</td>
                  <td>{date(l.created_at)}</td>
                  <td>
                    <code className="audit-details">{JSON.stringify(l.details)}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!logs.loading && !logs.data?.items.length && <p className="muted">Chưa có sự kiện.</p>}
        {logs.data && (
          <Pager
            page={logs.data.page}
            limit={logs.data.limit}
            total={logs.data.total}
            onChange={setAuditPage}
          />
        )}
      </section>
      {edit && (
        <Modal title={'Cập nhật ' + edit.name} close={() => setEdit(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(async () => {
                await put('/admin/users/' + edit.id, { role: edit.role, active: edit.active });
                setEdit(null);
                toast('Đã cập nhật tài khoản và hủy phiên đăng nhập cũ.');
                users.reload();
                logs.reload();
              });
            }}
          >
            <label>
              Vai trò
              <select
                value={edit.role}
                onChange={(e) => setEdit({ ...edit, role: e.target.value as User['role'] })}
              >
                <option value="student">Người học</option>
                <option value="instructor">Giảng viên</option>
                <option value="admin">Quản trị viên</option>
              </select>
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={edit.active}
                onChange={(e) => setEdit({ ...edit, active: e.target.checked })}
              />
              Tài khoản hoạt động
            </label>
            <p className="form-note">
              Phiên đăng nhập hiện tại của tài khoản sẽ bị hủy sau khi thay đổi quyền.
            </p>
            <Notice message={a.error} />
            <button className="button primary" disabled={a.busy}>
              Lưu thay đổi
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
