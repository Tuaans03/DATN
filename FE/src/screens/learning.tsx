'use client';
import Link from 'next/link';
import { useState, useEffect, useRef, FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  BookOpen,
  ExternalLink,
  Trophy,
  Clock,
  StickyNote,
  Bookmark,
  Paperclip,
  FileText,
  ClipboardList,
  Send,
  ListChecks,
} from 'lucide-react';
import { useLoad, useAction, post, put, date, api, del, upload } from '@/lib/api';
import type {
  Assignment,
  Lesson,
  QuizReview,
  QuizSession,
  Resource,
} from '@/lib/types';
import { PageTitle, Notice, Loading, Require } from '@/components/ui';
import { useSession } from '@/components/session';
import { useToast } from '@/components/toast';
function videoEmbed(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.slice(1);
      return id ? 'https://www.youtube-nocookie.com/embed/' + id : null;
    }
    if (parsed.hostname.endsWith('youtube.com')) {
      const id = parsed.searchParams.get('v');
      if (id) return 'https://www.youtube-nocookie.com/embed/' + id;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'embed' && parts[1])
        return 'https://www.youtube-nocookie.com/embed/' + parts[1];
    }
    if (parsed.hostname.endsWith('vimeo.com')) {
      const id = parsed.pathname.split('/').filter(Boolean).at(-1);
      if (id && /^\d+$/.test(id)) return 'https://player.vimeo.com/video/' + id;
    }
  } catch {
    return null;
  }
  return null;
}
export function LessonScreen({ id }: { id: string }) {
  return (
    <Require>
      <LessonContent id={id} />
    </Require>
  );
}
function LessonContent({ id }: { id: string }) {
  const r = useLoad<Lesson>('/lessons/' + id),
    a = useAction(),
    [done, setDone] = useState(false);
  const { user } = useSession();
  const toast = useToast();
  const resources = useLoad<Resource[]>('/lessons/' + id + '/resources');
  const note = useLoad<{ content: string; updated_at: string } | null>(
    user?.role === 'student' ? '/lessons/' + id + '/note' : null,
  );
  const bookmark = useLoad<{ bookmarked: boolean }>(
    user?.role === 'student' ? '/lessons/' + id + '/bookmark' : null,
  );
  const [noteText, setNoteText] = useState('');
  useEffect(() => {
    if (note.data?.content) setNoteText(note.data.content);
  }, [note.data]);
  if (r.loading) return <Loading />;
  if (!r.data) return <Notice message={r.error} />;
  const l = r.data;
  const embed = l.video_url ? videoEmbed(l.video_url) : null;
  return (
    <>
      <Link href={'/courses/' + l.course_id} className="back-link">
        <ArrowLeft size={15} />
        Quay lại khóa học
      </Link>
      <PageTitle eyebrow={'BÀI HỌC ' + String(l.position).padStart(2, '0')} title={l.title} />
      <div className="reading-layout">
        <article className="panel lesson-article">
          <div className="article-kicker">
            <BookOpen size={18} />
            TÀI LIỆU BÀI HỌC
          </div>
          {l.content.split('\n\n').map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {l.video_url && embed && (
            <div className="video-embed">
              <iframe
                src={embed}
                title="Video bài học"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}
          {l.video_url && (
            <a className="button" href={l.video_url} target="_blank" rel="noopener noreferrer">
              Mở video bài học <ExternalLink size={16} />
            </a>
          )}
          {resources.data?.length ? (
            <div className="resource-list">
              <h3>
                <Paperclip size={18} /> Tài nguyên bài học
              </h3>
              {resources.data.map((resource) => (
                <a
                  key={resource.id}
                  className="resource-row"
                  href={resource.url || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileText size={18} />
                  <span>{resource.title}</span>
                  <small>{resource.kind.toUpperCase()}</small>
                  <ExternalLink size={15} />
                </a>
              ))}
            </div>
          ) : null}
          <div className="article-end">✦</div>
        </article>
        <aside className="panel reading-aside">
          <CheckCircle2 size={28} />
          <h3>Thêm một bước tiến</h3>
          <p>Đọc nội dung, ghi lại điều bạn học được rồi xác nhận hoàn thành bài.</p>
          {user?.role === 'student' && (
            <>
              <button
                type="button"
                className={'button full' + (bookmark.data?.bookmarked ? ' saved' : '')}
                onClick={() =>
                  void a.run(async () => {
                    if (bookmark.data?.bookmarked)
                      await api('/lessons/' + id + '/bookmark', { method: 'DELETE' });
                    else await post('/lessons/' + id + '/bookmark');
                    bookmark.reload();
                    toast(bookmark.data?.bookmarked ? 'Đã bỏ lưu bài học.' : 'Đã lưu bài học.');
                  })
                }
              >
                <Bookmark size={16} fill={bookmark.data?.bookmarked ? 'currentColor' : 'none'} />
                {bookmark.data?.bookmarked ? 'Đã lưu bài học' : 'Lưu bài học'}
              </button>
              <label className="note-editor">
                <span>
                  <StickyNote size={15} /> Ghi chú của bạn
                </span>
                <textarea
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  placeholder="Ghi lại ý chính, câu hỏi hoặc ví dụ…"
                  rows={5}
                />
                <button
                  type="button"
                  className="button small-button"
                  disabled={a.busy || !noteText.trim()}
                  onClick={() =>
                    void a.run(async () => {
                      await put('/lessons/' + id + '/note', { content: noteText });
                      note.reload();
                      toast('Đã lưu ghi chú.');
                    })
                  }
                >
                  <Send size={14} /> Lưu ghi chú
                </button>
              </label>
            </>
          )}
          <Notice message={a.error} />
          {done ? (
            <>
              <div className="success-box">Đã lưu tiến độ học tập.</div>
              <Link href={'/courses/' + l.course_id} className="button primary full">
                Bài học tiếp theo <ArrowRight size={16} />
              </Link>
            </>
          ) : user?.role === 'student' ? (
            <button
              className="button primary full"
              disabled={a.busy}
              onClick={() => {
                void a.run(async () => {
                  await post('/lessons/' + id + '/complete');
                  setDone(true);
                  toast('Đã lưu tiến độ học tập.');
                });
              }}
            >
              Đánh dấu hoàn thành <CheckCircle2 size={16} />
            </button>
          ) : (
            <div className="form-note">Bạn đang xem với quyền giảng viên.</div>
          )}
        </aside>
      </div>
    </>
  );
}
export function QuizReviewScreen({ id, attempt }: { id: string; attempt?: string }) {
  return (
    <Require roles={['student']}>
      <QuizReviewContent id={id} attempt={attempt} />
    </Require>
  );
}
function QuizReviewContent({ id, attempt }: { id: string; attempt?: string }) {
  const r = useLoad<QuizReview>(
    '/courses/' + id + '/quiz/review' + (attempt ? '?attempt_id=' + attempt : ''),
  );
  if (r.loading) return <Loading />;
  if (!r.data) {
    return (
      <>
        <PageTitle title="Xem lại đáp án" />
        <Notice message={r.error} />
        <Link className="button" href={'/quiz/' + id}>
          Quay lại bài kiểm tra
        </Link>
      </>
    );
  }
  const review = r.data;
  return (
    <>
      <Link className="back-link" href={'/courses/' + id}>
        <ArrowLeft size={15} />
        Quay lại khóa học
      </Link>
      <PageTitle
        eyebrow="ĐỐI CHIẾU BÀI LÀM"
        title="Xem lại đáp án"
        description="Đáp án đúng chỉ hiển thị sau khi bạn đạt hoặc đã dùng hết 5 lượt thi."
      />
      <div className="panel review-summary">
        <div>
          <span className="eyebrow">KẾT QUẢ LƯỢT THI</span>
          <h2>
            {review.score}
            <small>/100</small>
          </h2>
          <p>
            Ngưỡng đạt {review.pass_score}% · {date(review.created_at)} · Còn{' '}
            {review.attempts_remaining} lượt
          </p>
        </div>
        <span className={'badge ' + (review.passed ? 'green' : '')}>
          {review.passed ? 'Đạt' : 'Chưa đạt'}
        </span>
      </div>
      <div className="quiz-form">
        {review.questions.map((question, index) => (
          <fieldset className="panel question review-question" key={question.id}>
            <legend>CÂU {String(index + 1).padStart(2, '0')}</legend>
            <h3>{question.prompt}</h3>
            {question.options.map((option, optionIndex) => {
              const correct = (question.correct_indices || [question.correct_index]).includes(
                optionIndex,
              );
              const selected = Array.isArray(question.selected)
                ? question.selected.includes(optionIndex)
                : optionIndex === question.selected;
              return (
                <div
                  key={optionIndex}
                  className={
                    'answer-option review-option' +
                    (correct ? ' correct' : '') +
                    (selected && !correct ? ' wrong' : '') +
                    (selected ? ' chosen' : '')
                  }
                >
                  <span>{String.fromCharCode(65 + optionIndex)}</span>
                  <span>{option}</span>
                  <span className="review-tags">
                    {correct && <em className="review-correct">Đáp án đúng</em>}
                    {selected && <em className="review-selected">Bạn chọn</em>}
                  </span>
                </div>
              );
            })}
            {question.explanation && (
              <p className="explanation">
                <strong>Giải thích:</strong> {question.explanation}
              </p>
            )}
          </fieldset>
        ))}
      </div>
      <div className="row-actions">
        <Link className="button primary" href={'/courses/' + id}>
          Quay lại khóa học <ArrowRight size={16} />
        </Link>
        {review.attempts_remaining > 0 && (
          <Link className="button" href={'/quiz/' + id}>
            Làm lại bài kiểm tra
          </Link>
        )}
      </div>
    </>
  );
}
export function QuizScreen({ id }: { id: string }) {
  return (
    <Require roles={['student']}>
      <QuizContent id={id} />
    </Require>
  );
}
function QuizContent({ id }: { id: string }) {
  const r = useLoad<QuizSession>('/courses/' + id + '/quiz'),
    a = useAction();
  const [answers, setAnswers] = useState<Record<string, number | number[]>>({}),
    [result, setResult] = useState<{
      score: number;
      passed: boolean;
      attempts_remaining: number;
    } | null>(null),
    [remaining, setRemaining] = useState(0),
    submitted = useRef(false);
  const total = r.data?.questions.length ?? 0;
  const answered = r.data
    ? r.data.questions.filter((question) => {
        const value = answers[question.id];
        return Array.isArray(value) ? value.length > 0 : value !== undefined;
      }).length
    : 0;
  useEffect(() => {
    if (!r.data?.expires_at) return;
    const deadline = new Date(r.data.expires_at).getTime();
    const tick = () => setRemaining(Math.max(0, Math.floor((deadline - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [r.data]);
  const expired = Boolean(
    r.data?.expires_at && new Date(r.data.expires_at).getTime() <= Date.now(),
  );
  useEffect(() => {
    if (expired && !result && !submitted.current && r.data?.questions.length) {
      submitted.current = true;
      void a.run(async () => {
        setResult(
          await post('/courses/' + id + '/quiz', {
            session_id: r.data?.session_id,
            answers,
          }),
        );
      });
    }
  }, [expired, result, r.data, answers, a, id]);
  function submit(e: FormEvent) {
    e.preventDefault();
    submitted.current = true;
    void a.run(async () => {
      setResult(
        await post('/courses/' + id + '/quiz', {
          session_id: r.data?.session_id,
          answers,
        }),
      );
    });
  }
  function toggle(questionId: string, option: number, multiple: boolean) {
    if (!multiple) {
      setAnswers({ ...answers, [questionId]: option });
      return;
    }
    const current = Array.isArray(answers[questionId])
      ? (answers[questionId] as number[])
      : [];
    const next = current.includes(option)
      ? current.filter((value) => value !== option)
      : [...current, option];
    setAnswers({ ...answers, [questionId]: next });
  }
  const minutes = Math.floor(remaining / 60),
    seconds = remaining % 60;
  return (
    <>
      <Link className="back-link" href={'/courses/' + id}>
        <ArrowLeft size={15} />
        Quay lại khóa học
      </Link>
      <PageTitle
        eyebrow="KIỂM TRA KIẾN THỨC"
        title="Bài kiểm tra cuối khóa"
        description="Câu hỏi được chọn ngẫu nhiên theo cấu hình khóa học. Kết quả được chấm và lưu ở máy chủ."
      />
      <Notice message={r.error || a.error} />
      {r.loading ? (
        <Loading />
      ) : result ? (
        <div className="panel quiz-result">
          <div className={'result-icon ' + (result.passed ? 'passed' : '')}>
            <Trophy size={37} />
          </div>
          <div className="eyebrow">KẾT QUẢ CỦA BẠN</div>
          <h2>
            {result.score}
            <small>/100</small>
          </h2>
          <h3>
            {result.passed ? 'Bạn đã vượt qua bài kiểm tra!' : 'Bạn cần ôn tập thêm một chút'}
          </h3>
          <p>
            Còn {result.attempts_remaining} lượt thi.{' '}
            {result.passed
              ? 'Quay lại khóa học để yêu cầu cấp chứng chỉ.'
              : 'Hãy xem lại bài học trước khi thử lại.'}
          </p>
          <div className="quiz-result-actions">
            <Link className="button primary" href={'/courses/' + id}>
              Quay lại khóa học <ArrowRight size={16} />
            </Link>
            {(result.passed || result.attempts_remaining === 0) && (
              <Link className="button" href={'/quiz/' + id + '/review'}>
                Xem lại đáp án
              </Link>
            )}
          </div>
        </div>
      ) : r.data ? (
        <form className="quiz-form" onSubmit={submit}>
          <div className="quiz-summary">
            <span>
              <ListChecks size={16} /> {total} câu hỏi
            </span>
            <strong>
              {answered}/{total} đã trả lời
            </strong>
            {r.data.expires_at && (
              <span className={'quiz-timer' + (remaining < 60 ? ' urgent' : '')}>
                <Clock size={16} /> {minutes}:{String(seconds).padStart(2, '0')}
              </span>
            )}
          </div>
          {r.data.questions.map((q, i) => {
            const multiple = q.type === 'multiple';
            const value = answers[q.id];
            return (
              <fieldset className="panel question" key={q.id}>
                <legend>
                  CÂU {String(i + 1).padStart(2, '0')}
                  <span className="question-meta">
                    {q.topic} ·{' '}
                    {q.difficulty === 'hard'
                      ? 'Khó'
                      : q.difficulty === 'easy'
                        ? 'Dễ'
                        : 'Trung bình'}
                    {multiple ? ' · Chọn nhiều đáp án' : ''}
                  </span>
                </legend>
                <h3>{q.prompt}</h3>
                {q.options.map((option: string, j: number) => {
                  const chosen = multiple
                    ? Array.isArray(value) && value.includes(j)
                    : value === j;
                  return (
                    <label className={'answer-option ' + (chosen ? 'chosen' : '')} key={j}>
                      <input
                        type={multiple ? 'checkbox' : 'radio'}
                        name={q.id}
                        checked={chosen}
                        onChange={() => toggle(q.id, j, multiple)}
                      />
                      <span>{String.fromCharCode(65 + j)}</span>
                      {option}
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
          <button className="button primary" disabled={a.busy || answered !== total}>
            Nộp bài kiểm tra <ArrowRight size={17} />
          </button>
        </form>
      ) : null}
    </>
  );
}

export function AssignmentScreen({ id }: { id: string }) {
  return (
    <Require>
      <AssignmentContent id={id} />
    </Require>
  );
}
function AssignmentContent({ id }: { id: string }) {
  const r = useLoad<{
    assignment: Assignment & { course_title: string; course_id: string };
    submission: {
      id: string;
      content: string | null;
      file_key: string | null;
      file_url?: string;
      submitted_at: string;
      score: number | null;
      feedback: string | null;
      status: string;
    } | null;
    can_manage: boolean;
  }>('/assignments/' + id);
  const a = useAction();
  const toast = useToast();
  const [content, setContent] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState('');
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    if (r.data?.submission?.content) setContent(r.data.submission.content);
  }, [r.data]);
  async function submit() {
    setUploading(true);
    try {
      let key = fileKey;
      if (file) {
        const result = await upload(file, 'assignment');
        key = result.key;
        setFileKey(key);
      }
      await post('/assignments/' + id + '/submit', {
        content: content.trim() || null,
        file_key: key || null,
      });
      toast('Đã nộp bài tập.');
      r.reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Không thể nộp bài.');
    } finally {
      setUploading(false);
    }
  }
  if (r.loading) return <Loading />;
  if (!r.data) return <Notice message={r.error} />;
  const { assignment, submission, can_manage } = r.data;
  return (
    <>
      <Link className="back-link" href={'/courses/' + assignment.course_id}>
        <ArrowLeft size={15} /> Quay lại khóa học
      </Link>
      <PageTitle
        eyebrow="BÀI TẬP KHÓA HỌC"
        title={assignment.title}
        description={assignment.course_title}
      />
      <div className="reading-layout">
        <article className="panel lesson-article">
          <div className="article-kicker">
            <Paperclip size={18} /> ĐỀ BÀI
          </div>
          <p style={{ whiteSpace: 'pre-wrap' }}>{assignment.description}</p>
          <div className="assignment-meta">
            <span>Điểm tối đa: {assignment.max_score}</span>
            <span>
              {assignment.due_at ? `Hạn nộp: ${date(assignment.due_at)}` : 'Không giới hạn thời gian'}
            </span>
          </div>
          {submission && (
            <div className="submission-box">
              <h3>Bài đã nộp</h3>
              <p>{submission.content || 'Không có nội dung văn bản.'}</p>
              {submission.file_url && (
                <a className="text-link" href={submission.file_url} target="_blank" rel="noreferrer">
                  <FileText size={15} /> Mở tệp đã nộp
                </a>
              )}
              <small>Nộp lúc {date(submission.submitted_at)}</small>
              {submission.status === 'graded' ? (
                <div className="success-box">
                  Điểm: {submission.score}/{assignment.max_score}
                  {submission.feedback ? ` · ${submission.feedback}` : ''}
                </div>
              ) : (
                <div className="form-note">Đang chờ giảng viên chấm.</div>
              )}
            </div>
          )}
        </article>
        <aside className="panel reading-aside">
          <ClipboardList size={28} />
          <h3>Nộp bài</h3>
          <Notice message={a.error} />
          {!can_manage && (
            <>
              <label className="note-editor">
                <span>Nội dung bài làm</span>
                <textarea
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={6}
                  placeholder="Nhập bài làm hoặc mô tả tệp đính kèm…"
                />
              </label>
              {assignment.allow_file && (
                <label>
                  Tệp đính kèm
                  <input
                    type="file"
                    onChange={(event) => setFile(event.target.files?.[0] || null)}
                  />
                </label>
              )}
              <button className="button primary full" onClick={submit} disabled={uploading}>
                {uploading ? 'Đang nộp…' : 'Nộp bài'} <Send size={16} />
              </button>
            </>
          )}
          {can_manage && <Gradebook assignmentId={id} />}
        </aside>
      </div>
    </>
  );
}

function Gradebook({ assignmentId }: { assignmentId: string }) {
  const submissions = useLoad<
    {
      id: string;
      content: string | null;
      file_url?: string;
      submitted_at: string;
      score: number | null;
      feedback: string | null;
      status: string;
      learner_name: string;
      email: string;
    }[]
  >('/assignments/' + assignmentId + '/submissions');
  const a = useAction();
  const toast = useToast();
  if (submissions.loading) return <Loading />;
  if (!submissions.data?.length) return <p className="muted">Chưa có bài nộp.</p>;
  return (
    <div className="gradebook-list">
      {submissions.data.map((submission) => (
        <form
          key={submission.id}
          className="gradebook-row"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void a.run(async () => {
              await put('/submissions/' + submission.id + '/grade', {
                score: Number(data.get('score')),
                feedback: String(data.get('feedback') || ''),
              });
              toast('Đã chấm điểm.');
              submissions.reload();
            });
          }}
        >
          <strong>{submission.learner_name}</strong>
          <small>{submission.email}</small>
          <p>{submission.content || 'Bài nộp tệp'}</p>
          {submission.file_url && (
            <a className="text-link" href={submission.file_url} target="_blank" rel="noreferrer">
              Mở tệp
            </a>
          )}
          <div className="inline-field">
            <input
              name="score"
              type="number"
              min={0}
              max={1000}
              defaultValue={submission.score ?? ''}
              placeholder="Điểm"
              required
            />
            <input name="feedback" defaultValue={submission.feedback ?? ''} placeholder="Nhận xét" />
            <button className="button small-button">Lưu</button>
          </div>
        </form>
      ))}
    </div>
  );
}
