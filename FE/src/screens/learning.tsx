'use client';
import Link from 'next/link';
import { useState, FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, BookOpen, ExternalLink, Trophy } from 'lucide-react';
import { useLoad, useAction, post, date } from '@/lib/api';
import type { Lesson, Question, QuizReview } from '@/lib/types';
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
          <div className="article-end">✦</div>
        </article>
        <aside className="panel reading-aside">
          <CheckCircle2 size={28} />
          <h3>Thêm một bước tiến</h3>
          <p>Đọc nội dung, ghi lại điều bạn học được rồi xác nhận hoàn thành bài.</p>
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
export function QuizReviewScreen({ id }: { id: string }) {
  return (
    <Require roles={['student']}>
      <QuizReviewContent id={id} />
    </Require>
  );
}
function QuizReviewContent({ id }: { id: string }) {
  const r = useLoad<QuizReview>('/courses/' + id + '/quiz/review');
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
              const correct = optionIndex === question.correct_index;
              const selected = optionIndex === question.selected;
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
  const r = useLoad<Question[]>('/courses/' + id + '/quiz'),
    a = useAction();
  const [answers, setAnswers] = useState<Record<string, number>>({}),
    [result, setResult] = useState<{
      score: number;
      passed: boolean;
      attempts_remaining: number;
    } | null>(null);
  function submit(e: FormEvent) {
    e.preventDefault();
    void a.run(async () => {
      setResult(await post('/courses/' + id + '/quiz', { answers }));
    });
  }
  return (
    <>
      <Link className="back-link" href={'/courses/' + id}>
        <ArrowLeft size={15} />
        Quay lại khóa học
      </Link>
      <PageTitle
        eyebrow="KIỂM TRA KIẾN THỨC"
        title="Bài kiểm tra cuối khóa"
        description="Chọn một đáp án cho mỗi câu hỏi. Kết quả được chấm và lưu ở máy chủ."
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
      ) : r.data && r.data.length > 0 ? (
        <form className="quiz-form" onSubmit={submit}>
          <div className="quiz-summary">
            <span>{r.data.length} câu hỏi</span>
            <strong>
              {Object.keys(answers).length}/{r.data.length} đã trả lời
            </strong>
          </div>
          {r.data.map((q, i) => (
            <fieldset className="panel question" key={q.id}>
              <legend>CÂU {String(i + 1).padStart(2, '0')}</legend>
              <h3>{q.prompt}</h3>
              {q.options.map((option, j) => (
                <label className={'answer-option ' + (answers[q.id] === j ? 'chosen' : '')} key={j}>
                  <input
                    type="radio"
                    name={q.id}
                    value={j}
                    required
                    onChange={() => setAnswers({ ...answers, [q.id]: j })}
                  />
                  <span>{String.fromCharCode(65 + j)}</span>
                  {option}
                </label>
              ))}
            </fieldset>
          ))}
          <button
            className="button primary"
            disabled={a.busy || Object.keys(answers).length !== r.data.length}
          >
            Nộp bài kiểm tra <ArrowRight size={17} />
          </button>
        </form>
      ) : null}
    </>
  );
}
