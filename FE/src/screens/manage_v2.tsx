'use client';
import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Plus,
  Tag,
  Trash2,
  Coins,
  Paperclip,
  Megaphone,
  Ticket,
} from 'lucide-react';
import { api, del, post, put, upload, date, useLoad, useAction } from '@/lib/api';
import type {
  Announcement,
  Assignment,
  Course,
  Coupon,
  Detail,
  Question,
  Resource,
  Revenue,
} from '@/lib/types';
import { Empty, Loading, Notice, PageTitle, Require } from '@/components/ui';
import { useToast } from '@/components/toast';

export function RevenueScreen() {
  return (
    <Require roles={['instructor', 'admin']}>
      <RevenueContent />
    </Require>
  );
}
function RevenueContent() {
  const r = useLoad<Revenue>('/manage/revenue');
  if (r.loading) return <Loading />;
  if (!r.data) return <Notice message={r.error} />;
  const { totals, courses, monthly } = r.data;
  const max = Math.max(1, ...monthly.map((item) => Number(item.tokens)));
  return (
    <>
      <PageTitle
        eyebrow="KINH DOANH KHÓA HỌC"
        title="Doanh thu EDU"
        description="Tổng hợp học phí token đã xác minh trên Sepolia."
      />
      <div className="stats-grid three">
        <div className="stat-card">
          <span className="stat-icon"><Coins size={20} /></span>
          <small>Tổng EDU nhận được</small>
          <strong>{Number(totals.tokens).toLocaleString('vi-VN')}</strong>
        </div>
        <div className="stat-card">
          <small>Lượt thanh toán</small>
          <strong>{totals.payments}</strong>
        </div>
        <div className="stat-card">
          <small>Giảm giá đã áp dụng</small>
          <strong>{Number(totals.discounts).toLocaleString('vi-VN')} EDU</strong>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <h2>Doanh thu theo tháng</h2>
          <a className="button small-button" href="/api/manage/revenue/export">
            <Download size={15} /> Xuất CSV
          </a>
        </div>
        {monthly.length ? (
          <div className="bar-chart">
            {monthly.map((item) => (
              <div className="bar-row" key={item.month}>
                <span>{item.month}</span>
                <div className="bar-track">
                  <i style={{ width: `${(Number(item.tokens) / max) * 100}%` }} />
                </div>
                <strong>{Number(item.tokens).toLocaleString('vi-VN')} EDU</strong>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">Chưa có thanh toán nào.</p>
        )}
      </div>
      <div className="panel">
        <h2>Theo khóa học</h2>
        {courses.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Khóa học</th>
                  <th>Giảng viên</th>
                  <th>Lượt mua</th>
                  <th>EDU thực nhận</th>
                  <th>Giảm giá</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((course) => (
                  <tr key={course.id}>
                    <td>{course.title}</td>
                    <td>{course.instructor_name}</td>
                    <td>{course.payments}</td>
                    <td>{Number(course.tokens).toLocaleString('vi-VN')}</td>
                    <td>{Number(course.discounts).toLocaleString('vi-VN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Chưa có dữ liệu.</p>
        )}
      </div>
    </>
  );
}

export function CouponsScreen() {
  return (
    <Require roles={['instructor', 'admin']}>
      <CouponsContent />
    </Require>
  );
}
function CouponsContent() {
  const coupons = useLoad<Coupon[]>('/manage/coupons');
  const courses = useLoad<Course[]>('/courses?manage=true');
  const a = useAction();
  const toast = useToast();
  const [name, setName] = useState('');
  const [courseId, setCourseId] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState(20);
  const [maxUses, setMaxUses] = useState(0);
  function create(e: FormEvent) {
    e.preventDefault();
    void a.run(async () => {
      await post('/manage/coupons', {
        code: name,
        course_id: courseId || null,
        discount_type: type,
        discount_value: value,
        max_uses: maxUses,
      });
      setName('');
      toast('Đã tạo mã giảm giá.');
      coupons.reload();
    });
  }
  return (
    <>
      <PageTitle
        eyebrow="KHUYẾN MÃI"
        title="Mã giảm giá"
        description="Tạo mã theo khóa học hoặc toàn hệ thống cho khóa trả phí."
      />
      <div className="two-column">
        <form className="panel stack-form" onSubmit={create}>
          <h2>
            <Plus size={20} /> Tạo mã mới
          </h2>
          <label>
            Mã giảm giá
            <input
              value={name}
              onChange={(event) => setName(event.target.value.toUpperCase())}
              placeholder="WEB3-20"
              required
              minLength={3}
            />
          </label>
          <label>
            Khóa học
            <select value={courseId} onChange={(event) => setCourseId(event.target.value)}>
              <option value="">Toàn hệ thống (admin)</option>
              {courses.data?.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </label>
          <div className="form-row">
            <label>
              Loại
              <select
                value={type}
                onChange={(event) => setType(event.target.value as 'percent' | 'fixed')}
              >
                <option value="percent">Phần trăm</option>
                <option value="fixed">EDU cố định</option>
              </select>
            </label>
            <label>
              Giá trị
              <input
                type="number"
                min={1}
                max={type === 'percent' ? 100 : 1000000}
                value={value}
                onChange={(event) => setValue(Number(event.target.value))}
              />
            </label>
          </div>
          <label>
            Số lượt tối đa (0 = không giới hạn)
            <input
              type="number"
              min={0}
              value={maxUses}
              onChange={(event) => setMaxUses(Number(event.target.value))}
            />
          </label>
          <Notice message={a.error} />
          <button className="button primary" disabled={a.busy}>
            <Tag size={16} /> Tạo mã
          </button>
        </form>
        <section className="panel">
          <h2>Mã hiện có</h2>
          {coupons.loading ? (
            <Loading />
          ) : coupons.data?.length ? (
            <div className="simple-list">
              {coupons.data.map((coupon) => (
                <div className="simple-row" key={coupon.id}>
                  <div>
                    <strong>
                      <code>{coupon.code}</code>{' '}
                      <span className="badge">
                        {coupon.discount_type === 'percent'
                          ? `${coupon.discount_value}%`
                          : `${coupon.discount_value} EDU`}
                      </span>
                    </strong>
                    <small>
                      {coupon.course_title || 'Toàn hệ thống'} · {coupon.used_count}/
                      {coupon.max_uses || '∞'} lượt
                    </small>
                  </div>
                  <button
                    className="icon-button danger"
                    onClick={() =>
                      void a.run(async () => {
                        await del('/manage/coupons/' + coupon.id);
                        coupons.reload();
                        toast('Đã xóa mã.');
                      })
                    }
                    aria-label="Xóa mã"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Chưa có mã giảm giá" description="Tạo mã đầu tiên cho khóa trả phí." />
          )}
        </section>
      </div>
    </>
  );
}

export function CourseAdvancedScreen({ id }: { id: string }) {
  return (
    <Require roles={['instructor', 'admin']}>
      <CourseAdvancedContent id={id} />
    </Require>
  );
}
function CourseAdvancedContent({ id }: { id: string }) {
  const detail = useLoad<Detail>('/courses/' + id);
  const questions = useLoad<Question[]>('/courses/' + id + '/questions');
  const assignments = useLoad<Assignment[]>('/courses/' + id + '/assignments');
  const announcements = useLoad<Announcement[]>('/courses/' + id + '/announcements');
  const coupons = useLoad<Coupon[]>('/manage/coupons');
  const a = useAction();
  const toast = useToast();
  const [tab, setTab] = useState('chapters');
  const [sectionTitle, setSectionTitle] = useState('');
  const [resourceLesson, setResourceLesson] = useState('');
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [resourceFile, setResourceFile] = useState<File | null>(null);
  const [questionPrompt, setQuestionPrompt] = useState('');
  const [questionOptions, setQuestionOptions] = useState('');
  const [questionCorrect, setQuestionCorrect] = useState('0');
  const [questionType, setQuestionType] = useState<'single' | 'multiple' | 'true_false'>('single');
  const [questionDifficulty, setQuestionDifficulty] = useState('medium');
  const [questionTopic, setQuestionTopic] = useState('Chung');
  const [assignmentTitle, setAssignmentTitle] = useState('');
  const [assignmentDescription, setAssignmentDescription] = useState('');
  const [assignmentDue, setAssignmentDue] = useState('');
  const [assignmentMax, setAssignmentMax] = useState(100);
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementBody, setAnnouncementBody] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'fixed'>('percent');
  const [couponValue, setCouponValue] = useState(20);
  const [settings, setSettings] = useState({
    quiz_question_count: 0,
    quiz_time_limit_minutes: 0,
    randomize_questions: false,
    randomize_options: false,
    require_assignments: false,
  });
  useEffect(() => {
    if (!detail.data) return;
    setSettings({
      quiz_question_count: detail.data.course.quiz_question_count || 0,
      quiz_time_limit_minutes: detail.data.course.quiz_time_limit_minutes || 0,
      randomize_questions: detail.data.course.randomize_questions || false,
      randomize_options: detail.data.course.randomize_options || false,
      require_assignments: detail.data.course.require_assignments || false,
    });
  }, [detail.data]);
  if (detail.loading) return <Loading />;
  if (!detail.data) return <Notice message={detail.error} />;
  const { course, lessons, sections } = detail.data;
  const tabs = [
    ['chapters', 'Chương học'],
    ['resources', 'Tài nguyên'],
    ['questions', 'Câu hỏi'],
    ['assignments', 'Bài tập'],
    ['announcements', 'Thông báo'],
    ['coupons', 'Mã giảm giá'],
    ['settings', 'Cài đặt quiz'],
  ];
  return (
    <>
      <Link className="back-link" href={'/manage/courses/' + id}>
        <ArrowLeft size={15} /> Quay lại trình soạn khóa học
      </Link>
      <PageTitle
        eyebrow="QUẢN LÝ NÂNG CAO"
        title={course.title}
        description="Chương học, tài nguyên, câu hỏi nhiều loại, bài tập, thông báo và mã giảm giá."
      />
      <div className="advanced-status">
        <span className={'badge ' + (course.published ? 'green' : '')}>
          {course.published ? 'Đã xuất bản' : course.approval_status === 'pending' ? 'Chờ duyệt' : 'Bản nháp'}
        </span>
        {course.review_note && <small>Ghi chú duyệt: {course.review_note}</small>}
        <button
          className="button small-button"
          onClick={() =>
            void a.run(async () => {
              const result = await post<{ pending?: boolean }>('/courses/' + id + '/publish', {
                published: true,
              });
              toast(result.pending ? 'Đã gửi duyệt.' : 'Đã xuất bản.');
              detail.reload();
            })
          }
        >
          {course.published ? 'Xuất bản lại' : 'Gửi duyệt / xuất bản'}
        </button>
      </div>
      <div className="tabs wrap">
        {tabs.map(([key, label]) => (
          <button key={key} className={tab === key ? 'selected' : ''} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>
      <Notice message={a.error} />
      {tab === 'chapters' && (
        <div className="two-column">
          <section className="panel">
            <h2>Chương học</h2>
            <form
              className="inline-field"
              onSubmit={(event) => {
                event.preventDefault();
                void a.run(async () => {
                  await post('/courses/' + id + '/sections', { title: sectionTitle });
                  setSectionTitle('');
                  detail.reload();
                  toast('Đã thêm chương.');
                });
              }}
            >
              <input
                value={sectionTitle}
                onChange={(event) => setSectionTitle(event.target.value)}
                placeholder="Tên chương mới"
                required
              />
              <button className="button small-button" disabled={a.busy}>
                <Plus size={15} /> Thêm
              </button>
            </form>
            <div className="simple-list">
              {sections.map((section, index) => (
                <div className="simple-row" key={section.id}>
                  <div>
                    <strong>
                      {index + 1}. {section.title}
                    </strong>
                    <small>{section.lesson_count} bài học</small>
                  </div>
                  <div className="row-actions">
                    <button
                      className="button small-button"
                      disabled={index === 0}
                      onClick={() =>
                        void a.run(async () => {
                          const ids = sections.map((item) => item.id);
                          [ids[index - 1], ids[index]] = [ids[index], ids[index - 1]];
                          await put('/courses/' + id + '/sections/reorder', { ids });
                          detail.reload();
                        })
                      }
                    >
                      ↑
                    </button>
                    <button
                      className="button small-button"
                      disabled={index === sections.length - 1}
                      onClick={() =>
                        void a.run(async () => {
                          const ids = sections.map((item) => item.id);
                          [ids[index + 1], ids[index]] = [ids[index], ids[index + 1]];
                          await put('/courses/' + id + '/sections/reorder', { ids });
                          detail.reload();
                        })
                      }
                    >
                      ↓
                    </button>
                    <button
                      className="icon-button danger"
                      disabled={sections.length <= 1}
                      onClick={() =>
                        void a.run(async () => {
                          await del('/sections/' + section.id);
                          detail.reload();
                          toast('Đã xóa chương.');
                        })
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <section className="panel">
            <h2>Gán bài vào chương</h2>
            <div className="simple-list">
              {lessons.map((lesson) => (
                <div className="simple-row" key={lesson.id}>
                  <strong>{lesson.title}</strong>
                  <select
                    value={lesson.section_id || ''}
                    onChange={(event) =>
                      void a.run(async () => {
                        await post('/lessons/' + lesson.id + '/section', {
                          section_id: event.target.value || null,
                        });
                        detail.reload();
                      })
                    }
                  >
                    <option value="">Chưa gán</option>
                    {sections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.title}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      {tab === 'resources' && (
        <div className="two-column">
          <form
            className="panel stack-form"
            onSubmit={(event) => {
              event.preventDefault();
              void a.run(async () => {
                let key: string | undefined;
                if (resourceFile) key = (await upload(resourceFile, 'resource')).key;
                await post('/lessons/' + resourceLesson + '/resources', {
                  title: resourceTitle,
                  url: resourceUrl || null,
                  object_key: key || null,
                  kind: resourceUrl ? 'link' : 'other',
                });
                setResourceTitle('');
                setResourceUrl('');
                setResourceFile(null);
                toast('Đã thêm tài nguyên.');
              });
            }}
          >
            <h2><Paperclip size={20} /> Thêm tài nguyên</h2>
            <label>
              Bài học
              <select
                value={resourceLesson}
                onChange={(event) => setResourceLesson(event.target.value)}
                required
              >
                <option value="">Chọn bài học</option>
                {lessons.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>
                    {lesson.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tên tài nguyên
              <input value={resourceTitle} onChange={(event) => setResourceTitle(event.target.value)} required />
            </label>
            <label>
              Liên kết HTTPS
              <input
                type="url"
                value={resourceUrl}
                onChange={(event) => setResourceUrl(event.target.value)}
                placeholder="https://…"
              />
            </label>
            <label>
              Hoặc tệp từ S3
              <input type="file" onChange={(event) => setResourceFile(event.target.files?.[0] || null)} />
            </label>
            <button className="button primary" disabled={a.busy || !resourceLesson}>
              Lưu tài nguyên
            </button>
          </form>
          <section className="panel">
            <h2>Tài nguyên theo bài</h2>
            {lessons.map((lesson) => (
              <ResourceList key={lesson.id} lessonId={lesson.id} lessonTitle={lesson.title} />
            ))}
          </section>
        </div>
      )}
      {tab === 'questions' && (
        <div className="two-column">
          <form
            className="panel stack-form"
            onSubmit={(event) => {
              event.preventDefault();
              void a.run(async () => {
                const options = questionOptions
                  .split('\n')
                  .map((value) => value.trim())
                  .filter(Boolean);
                const correct = questionCorrect
                  .split(',')
                  .map((value) => Number(value.trim()))
                  .filter((value) => Number.isInteger(value));
                await post('/courses/' + id + '/questions', {
                  prompt: questionPrompt,
                  options,
                  correct_indices: correct,
                  type: questionType,
                  difficulty: questionDifficulty,
                  topic: questionTopic,
                });
                setQuestionPrompt('');
                setQuestionOptions('');
                questions.reload();
                toast('Đã thêm câu hỏi.');
              });
            }}
          >
            <h2><Plus size={20} /> Thêm câu hỏi</h2>
            <label>
              Câu hỏi
              <textarea value={questionPrompt} onChange={(event) => setQuestionPrompt(event.target.value)} rows={3} required />
            </label>
            <label>
              Các đáp án (mỗi dòng một đáp án)
              <textarea value={questionOptions} onChange={(event) => setQuestionOptions(event.target.value)} rows={5} required />
            </label>
            <label>
              Đáp án đúng (chỉ số từ 0, nhiều đáp án cách nhau dấu phẩy)
              <input value={questionCorrect} onChange={(event) => setQuestionCorrect(event.target.value)} required />
            </label>
            <div className="form-row">
              <label>
                Loại
                <select value={questionType} onChange={(event) => setQuestionType(event.target.value as typeof questionType)}>
                  <option value="single">Một đáp án</option>
                  <option value="multiple">Nhiều đáp án</option>
                  <option value="true_false">Đúng / Sai</option>
                </select>
              </label>
              <label>
                Độ khó
                <select value={questionDifficulty} onChange={(event) => setQuestionDifficulty(event.target.value)}>
                  <option value="easy">Dễ</option>
                  <option value="medium">Trung bình</option>
                  <option value="hard">Khó</option>
                </select>
              </label>
            </div>
            <label>
              Chủ đề
              <input value={questionTopic} onChange={(event) => setQuestionTopic(event.target.value)} />
            </label>
            <button className="button primary" disabled={a.busy}>
              Lưu câu hỏi
            </button>
          </form>
          <section className="panel">
            <h2>Ngân hàng câu hỏi ({questions.data?.length || 0})</h2>
            {questions.data?.map((question) => (
              <div className="question-bank-row" key={question.id}>
                <div>
                  <strong>{question.prompt}</strong>
                  <small>
                    {question.type} · {question.difficulty} · {question.topic} ·{' '}
                    {(question.correct_indices || [question.correct_index]).join(', ')}
                  </small>
                </div>
                <button
                  className="icon-button danger"
                  onClick={() =>
                    void a.run(async () => {
                      await del('/questions/' + question.id);
                      questions.reload();
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </section>
        </div>
      )}
      {tab === 'assignments' && (
        <div className="two-column">
          <form
            className="panel stack-form"
            onSubmit={(event) => {
              event.preventDefault();
              void a.run(async () => {
                await post('/courses/' + id + '/assignments', {
                  title: assignmentTitle,
                  description: assignmentDescription,
                  due_at: assignmentDue ? new Date(assignmentDue).toISOString() : null,
                  max_score: assignmentMax,
                });
                setAssignmentTitle('');
                setAssignmentDescription('');
                assignments.reload();
                toast('Đã tạo bài tập.');
              });
            }}
          >
            <h2><Plus size={20} /> Tạo bài tập</h2>
            <label>
              Tiêu đề
              <input value={assignmentTitle} onChange={(event) => setAssignmentTitle(event.target.value)} required />
            </label>
            <label>
              Mô tả
              <textarea value={assignmentDescription} onChange={(event) => setAssignmentDescription(event.target.value)} rows={4} required />
            </label>
            <div className="form-row">
              <label>
                Hạn nộp
                <input type="datetime-local" value={assignmentDue} onChange={(event) => setAssignmentDue(event.target.value)} />
              </label>
              <label>
                Điểm tối đa
                <input type="number" min={1} max={1000} value={assignmentMax} onChange={(event) => setAssignmentMax(Number(event.target.value))} />
              </label>
            </div>
            <button className="button primary" disabled={a.busy}>
              Tạo bài tập
            </button>
          </form>
          <section className="panel">
            <h2>Bài tập hiện có</h2>
            {assignments.data?.map((assignment) => (
              <div className="simple-row" key={assignment.id}>
                <div>
                  <strong>{assignment.title}</strong>
                  <small>{assignment.due_at ? date(assignment.due_at) : 'Không hạn'} · {assignment.max_score} điểm</small>
                </div>
                <Link className="text-link" href={'/assignments/' + assignment.id}>
                  Chấm bài <ArrowRight size={14} />
                </Link>
              </div>
            ))}
          </section>
        </div>
      )}
      {tab === 'announcements' && (
        <div className="two-column">
          <form
            className="panel stack-form"
            onSubmit={(event) => {
              event.preventDefault();
              void a.run(async () => {
                await post('/courses/' + id + '/announcements', {
                  title: announcementTitle,
                  body: announcementBody,
                });
                setAnnouncementTitle('');
                setAnnouncementBody('');
                announcements.reload();
                toast('Đã gửi thông báo.');
              });
            }}
          >
            <h2><Megaphone size={20} /> Thông báo khóa học</h2>
            <label>
              Tiêu đề
              <input value={announcementTitle} onChange={(event) => setAnnouncementTitle(event.target.value)} required />
            </label>
            <label>
              Nội dung
              <textarea value={announcementBody} onChange={(event) => setAnnouncementBody(event.target.value)} rows={5} required />
            </label>
            <button className="button primary" disabled={a.busy}>Gửi</button>
          </form>
          <section className="panel">
            <h2>Đã gửi</h2>
            {announcements.data?.map((item) => (
              <div className="simple-row" key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <small>{date(item.created_at)}</small>
                </div>
                <button
                  className="icon-button danger"
                  onClick={() =>
                    void a.run(async () => {
                      await del('/announcements/' + item.id);
                      announcements.reload();
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </section>
        </div>
      )}
      {tab === 'coupons' && (
        <div className="two-column">
          <form
            className="panel stack-form"
            onSubmit={(event) => {
              event.preventDefault();
              void a.run(async () => {
                await post('/manage/coupons', {
                  code: couponCode,
                  course_id: id,
                  discount_type: couponType,
                  discount_value: couponValue,
                });
                setCouponCode('');
                coupons.reload();
                toast('Đã tạo mã giảm giá.');
              });
            }}
          >
            <h2><Ticket size={20} /> Mã giảm giá khóa học</h2>
            <label>
              Mã
              <input value={couponCode} onChange={(event) => setCouponCode(event.target.value.toUpperCase())} required />
            </label>
            <div className="form-row">
              <label>
                Loại
                <select value={couponType} onChange={(event) => setCouponType(event.target.value as typeof couponType)}>
                  <option value="percent">Phần trăm</option>
                  <option value="fixed">EDU cố định</option>
                </select>
              </label>
              <label>
                Giá trị
                <input type="number" min={1} value={couponValue} onChange={(event) => setCouponValue(Number(event.target.value))} />
              </label>
            </div>
            <button className="button primary" disabled={a.busy}>Tạo mã</button>
          </form>
          <section className="panel">
            <h2>Mã của khóa</h2>
            {coupons.data
              ?.filter((coupon) => coupon.course_id === id)
              .map((coupon) => (
                <div className="simple-row" key={coupon.id}>
                  <div>
                    <strong>{coupon.code}</strong>
                    <small>
                      {coupon.discount_type === 'percent'
                        ? `${coupon.discount_value}%`
                        : `${coupon.discount_value} EDU`}{' '}
                      · {coupon.used_count}/{coupon.max_uses || '∞'}
                    </small>
                  </div>
                  <button
                    className="icon-button danger"
                    onClick={() =>
                      void a.run(async () => {
                        await del('/manage/coupons/' + coupon.id);
                        coupons.reload();
                      })
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
          </section>
        </div>
      )}
      {tab === 'settings' && (
        <section className="panel stack-form">
          <h2>Cài đặt bài kiểm tra</h2>
          <label>
            Ảnh bìa khóa học (S3)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  const result = await upload(file, 'cover');
                  await put('/courses/' + id + '/cover', { cover_key: result.key });
                  detail.reload();
                  toast('Đã cập nhật ảnh bìa.');
                } catch (error) {
                  toast(error instanceof Error ? error.message : 'Không thể tải ảnh bìa.');
                }
              }}
            />
          </label>
          <div className="form-row">
            <label>
              Số câu mỗi lượt (0 = tất cả)
              <input
                type="number"
                min={0}
                max={100}
                value={settings.quiz_question_count}
                onChange={(event) =>
                  setSettings({ ...settings, quiz_question_count: Number(event.target.value) })
                }
              />
            </label>
            <label>
              Thời gian (phút, 0 = không giới hạn)
              <input
                type="number"
                min={0}
                max={600}
                value={settings.quiz_time_limit_minutes}
                onChange={(event) =>
                  setSettings({ ...settings, quiz_time_limit_minutes: Number(event.target.value) })
                }
              />
            </label>
          </div>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.randomize_questions}
              onChange={(event) => setSettings({ ...settings, randomize_questions: event.target.checked })}
            />
            Random câu hỏi
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.randomize_options}
              onChange={(event) => setSettings({ ...settings, randomize_options: event.target.checked })}
            />
            Đảo đáp án
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.require_assignments}
              onChange={(event) => setSettings({ ...settings, require_assignments: event.target.checked })}
            />
            Yêu cầu bài tập đạt trước khi cấp chứng chỉ
          </label>
          <button
            className="button primary"
            disabled={a.busy}
            onClick={() =>
              void a.run(async () => {
                await put('/courses/' + id, {
                  title: course.title,
                  description: course.description,
                  category: course.category,
                  level: course.level,
                  pass_score: course.pass_score,
                  price_tokens: course.price_tokens,
                  ...settings,
                });
                detail.reload();
                toast('Đã lưu cài đặt.');
              })
            }
          >
            Lưu cài đặt
          </button>
        </section>
      )}
    </>
  );
}

function ResourceList({ lessonId, lessonTitle }: { lessonId: string; lessonTitle: string }) {
  const resources = useLoad<Resource[]>('/lessons/' + lessonId + '/resources');
  if (!resources.data?.length) return null;
  return (
    <div className="resource-admin-group">
      <strong>{lessonTitle}</strong>
      {resources.data.map((resource) => (
        <div className="simple-row" key={resource.id}>
          <span>{resource.title}</span>
          <small>{resource.kind}</small>
        </div>
      ))}
    </div>
  );
}
