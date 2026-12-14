'use client';
import Link from 'next/link';
import { WalletPanel } from '@/components/wallet';
import { useState, FormEvent } from 'react';
import {
  Search,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Award,
  ShieldCheck,
  Users,
  Target,
  ChevronDown,
  ArrowLeft,
  Heart,
  Star,
  MessageCircle,
  Megaphone,
  FileText,
  ClipboardList,
  Send,
  Tag,
  Paperclip,
} from 'lucide-react';
import { BrowserProvider, Contract, parseUnits } from 'ethers';
import { useSession } from '@/components/session';
import { useToast } from '@/components/toast';
import { CourseCard, PageTitle, Loading, Notice, Empty, Status, Require } from '@/components/ui';
import { useLoad, useAction, post, date, api, short, del } from '@/lib/api';
import type {
  Announcement,
  Assignment,
  Course,
  Detail,
  Discussion,
  DiscussionDetail,
  LearningCourse,
  ReviewPage,
  TokenInfo,
} from '@/lib/types';
export function Catalog() {
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState('Tất cả'),
    [level, setLevel] = useState('Tất cả'),
    [sort, setSort] = useState('default'),
    [search, setSearch] = useState('');
  const { data, error, loading } = useLoad<Course[]>('/courses?q=' + encodeURIComponent(search));
  const categories = ['Tất cả', ...Array.from(new Set((data || []).map((c) => c.category)))];
  const levels = ['Tất cả', ...Array.from(new Set((data || []).map((c) => c.level)))];
  const visible = (data || [])
    .filter(
      (c) =>
        (filter === 'Tất cả' || c.category === filter) && (level === 'Tất cả' || c.level === level),
    )
    .sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title, 'vi');
      if (sort === 'lessons') return b.lesson_count - a.lesson_count;
      if (sort === 'students') return b.student_count - a.student_count;
      return 0;
    });
  function submit(e: FormEvent) {
    e.preventDefault();
    setSearch(query);
    setFilter('Tất cả');
    setLevel('Tất cả');
  }
  return (
    <>
      <PageTitle
        eyebrow="HỌC ĐIỀU MỚI, MỞ TƯƠNG LAI"
        title="Khám phá khóa học"
        description="Kiến thức thực tiễn. Hành trình rõ ràng. Thành quả có thể kiểm chứng."
      />
      <div className="catalog-tools">
        <div className="tabs">
          {categories.map((c) => (
            <button key={c} onClick={() => setFilter(c)} className={filter === c ? 'selected' : ''}>
              {c}
            </button>
          ))}
        </div>
        <form className="search-box" onSubmit={submit}>
          <Search size={17} />
          <input
            aria-label="Tìm khóa học"
            placeholder="Tìm tên khóa học…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="icon-button" aria-label="Tìm kiếm">
            <ArrowRight size={16} />
          </button>
        </form>
      </div>
      <div className="filter-row">
        <label>
          Cấp độ
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            {levels.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Sắp xếp
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="default">Mới nhất</option>
            <option value="title">Tên A → Z</option>
            <option value="lessons">Nhiều bài học</option>
            <option value="students">Nhiều học viên</option>
          </select>
        </label>
      </div>
      <Notice message={error} />
      {loading ? (
        <Loading />
      ) : (
        <>
          <div className="results-label">
            {visible.length} khóa học <span>· Nhiều cấp độ, học theo nhịp của bạn</span>
          </div>
          <h2 className="sr-only">Danh sách khóa học</h2>
          <div className="course-grid">
            {visible.map((c, i) => (
              <CourseCard key={c.id} course={c} index={i} />
            ))}
          </div>
          {!visible.length && !error && (
            <Empty
              title="Chưa tìm thấy khóa học"
              description="Hãy thử từ khóa hoặc danh mục khác."
            />
          )}
        </>
      )}
    </>
  );
}
export function CourseDetail({ id }: { id: string }) {
  const session = useSession();
  const toast = useToast();
  const r = useLoad<Detail>(session.loading ? null : '/courses/' + id),
    a = useAction();
  const wallet = useLoad<{ wallet: { address: string } | null }>(
    (r.data?.enrolled || (r.data?.course.price_tokens ?? 0) > 0) && session.user?.role === 'student'
      ? '/my/wallet'
      : null,
  );
  const reviews = useLoad<ReviewPage>('/courses/' + id + '/reviews?page=1&limit=5');
  const token = useLoad<TokenInfo>('/token/info');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [coupon, setCoupon] = useState('');
  const [quote, setQuote] = useState<{
    code: string;
    original_price: number;
    discount: number;
    final_price: number;
  } | null>(null);
  const [questionTitle, setQuestionTitle] = useState('');
  const [questionBody, setQuestionBody] = useState('');
  const [answerFor, setAnswerFor] = useState('');
  const [answerBody, setAnswerBody] = useState('');
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementBody, setAnnouncementBody] = useState('');
  const discussions = useLoad<Discussion[]>(
    r.data?.enrolled || r.data?.can_manage ? '/courses/' + id + '/discussions' : null,
  );
  const announcements = useLoad<Announcement[]>('/courses/' + id + '/announcements');
  const assignments = useLoad<Assignment[]>(
    r.data?.enrolled || r.data?.can_manage ? '/courses/' + id + '/assignments' : null,
  );
  if (r.loading || session.loading) return <Loading />;
  if (!r.data) return <Notice message={r.error} />;
  const { course: c, lessons, sections, enrolled, can_manage, wishlisted, attempts, certificate } = r.data;
  const lessonNumber = (lesson: { id: string }) => lessons.findIndex((item) => item.id === lesson.id) + 1;
  const grouped = sections.map((section) => ({
    ...section,
    lessons: lessons.filter((lesson) => lesson.section_id === section.id),
  }));
  const ungrouped = lessons.filter(
    (lesson) => !sections.some((section) => section.id === lesson.section_id),
  );
  const hasWallet = Boolean(wallet.data?.wallet);
  function submitReview(e: FormEvent) {
    e.preventDefault();
    void a.run(async () => {
      await post('/courses/' + id + '/reviews', { rating, comment });
      setComment('');
      toast('Đã lưu đánh giá của bạn.');
      reviews.reload();
      r.reload();
    });
  }
  function toggleWishlist() {
    void a.run(async () => {
      if (wishlisted) await api('/courses/' + id + '/wishlist', { method: 'DELETE' });
      else await post('/courses/' + id + '/wishlist');
      toast(wishlisted ? 'Đã bỏ lưu khóa học.' : 'Đã lưu khóa học vào danh sách yêu thích.');
      r.reload();
    });
  }
  function applyCoupon() {
    if (!coupon.trim()) return;
    void a.run(async () => {
      setQuote(await post('/courses/' + id + '/coupon', { code: coupon }));
      toast('Đã áp dụng mã giảm giá.');
    });
  }
  function buyCourse() {
    void a.run(async () => {
      const payable = quote?.final_price ?? c.price_tokens;
      if (payable === 0) {
        await post('/courses/' + id + '/enroll', { coupon_code: coupon.trim() || undefined });
        toast('Đã ghi danh bằng mã giảm giá.');
        r.reload();
        return;
      }
      if (!token.data?.configured || !token.data.token_address || !token.data.treasury) {
        throw new Error('Hệ thống chưa cấu hình token thanh toán EDU.');
      }
      if (!wallet.data?.wallet) {
        throw new Error('Hãy liên kết và ký xác nhận ví trước khi mua khóa học.');
      }
      if (!window.ethereum) {
        throw new Error('Hãy cài hoặc mở ví Ethereum (ví dụ MetaMask) để thanh toán bằng EDU.');
      }
      const injected = window.ethereum;
      let provider = new BrowserProvider(injected);
      let network = await provider.getNetwork();
      if (network.chainId !== 11155111n) {
        await injected.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xaa36a7' }],
        });
        provider = new BrowserProvider(injected);
        network = await provider.getNetwork();
      }
      if (network.chainId !== 11155111n) {
        throw new Error('Hãy chọn mạng Ethereum Sepolia trong ví.');
      }
      const signer = await provider.getSigner();
      const address = (await signer.getAddress()).toLowerCase();
      if (address !== wallet.data.wallet.address.toLowerCase()) {
        throw new Error('Ví đang kết nối không trùng với ví đã liên kết.');
      }
      const erc20 = new Contract(
        token.data.token_address,
        [
          'function balanceOf(address) view returns (uint256)',
          'function transfer(address,uint256) returns (bool)',
        ],
        signer,
      );
      const decimals = Number(token.data.decimals ?? 18);
      const amount = parseUnits(String(payable), decimals);
      const balance: bigint = await erc20.balanceOf(address);
      if (balance < amount) {
        throw new Error(
          `Ví chưa có đủ ${payable} ${token.data.symbol || 'EDU'} để mua khóa học.`,
        );
      }
      const transaction = await erc20.transfer(token.data.treasury, amount);
      toast('Đã gửi giao dịch thanh toán. Đang chờ 2 xác nhận…');
      const receipt = await transaction.wait(2);
      if (!receipt?.hash) throw new Error('Giao dịch thanh toán chưa có receipt.');
      await post('/courses/' + id + '/enroll', {
        payment_tx_hash: receipt.hash,
        coupon_code: coupon.trim() || undefined,
      });
      toast('Thanh toán EDU thành công. Bạn đã được ghi danh.');
      r.reload();
    });
  }
  const done = lessons.filter((l) => l.completed).length,
    passed = attempts.some((x) => x.passed);
  return (
    <>
      <Link className="back-link" href="/courses">
        <ArrowLeft size={15} />
        Khám phá khóa học
      </Link>
      <Notice message={r.error || reviews.error || a.error} />
      <div className="course-detail-hero">
        <div>
          <div className="eyebrow">
            {c.category} <span> / </span> {c.level}
          </div>
          <h1>{c.title}</h1>
          <p>{c.description}</p>
          <div className="detail-meta">
            <Link className="detail-instructor" href={'/instructors/' + c.instructor_id}>
              <span className="avatar small">{c.instructor_name?.split(' ').at(-1)?.[0]}</span>
              {c.instructor_name}
            </Link>
            <span>
              <BookOpen size={16} />
              {lessons.length} bài học
            </span>
            <span>
              <Target size={16} />
              Ngưỡng đạt {c.pass_score}%
            </span>
            <span className="detail-rating">
              <Star size={16} />
              {c.rating_count
                ? `${Number(c.rating_average || 0).toFixed(1)} (${c.rating_count} đánh giá)`
                : 'Chưa có đánh giá'}
            </span>
          </div>
        </div>
        <div className="detail-emblem">
          {c.cover_url ? (
            <img src={c.cover_url} alt="" className="course-cover" />
          ) : (
            <GraduationSymbol />
          )}
        </div>
      </div>
      <div className="detail-columns">
        <section>
          <div className="panel">
            <h2>Nội dung khóa học</h2>
            <p className="muted">Đi từ kiến thức nền tảng đến ứng dụng thực tế.</p>
            <div className="lesson-list">
              {[...grouped.filter((group) => group.lessons.length > 0).map((group) => ({
                title: group.title,
                lessons: group.lessons,
              })), ...(ungrouped.length ? [{ title: sections.length ? 'Bài học khác' : '', lessons: ungrouped }] : [])].map(
                (group, groupIndex) => (
                  <div className="lesson-group" key={group.title + groupIndex}>
                    {group.title && <h3 className="lesson-group-title">{group.title}</h3>}
                    {group.lessons.map((l) => {
                      const i = lessonNumber(l);
                      return (
                        <div key={l.id} className="lesson-row">
                          <span className={'lesson-number ' + (l.completed ? 'done' : '')}>
                            {l.completed ? (
                              <CheckCircle2 size={18} />
                            ) : (
                              String(i).padStart(2, '0')
                            )}
                          </span>
                          <div>
                            <strong>{l.title}</strong>
                            <small>{l.completed ? 'Đã hoàn thành' : 'Bài học'}</small>
                          </div>
                          {enrolled || can_manage ? (
                            <Link
                              href={'/learn/' + l.id}
                              aria-label={'Mở bài ' + l.title}
                              className="icon-button"
                            >
                              <ArrowRight size={18} />
                            </Link>
                          ) : (
                            <ChevronDown size={16} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                ),
              )}
            </div>
          </div>
          <div className="panel">
            <h2>Kiểm tra cuối khóa</h2>
            <p className="muted">
              Hoàn thành tất cả bài học để mở bài kiểm tra. Tối đa 5 lượt thi, đạt từ {c.pass_score}
              %.
            </p>
            {enrolled && (
              <Link
                className={'button ' + (done === lessons.length ? 'primary' : '')}
                href={'/quiz/' + id}
              >
                Làm bài kiểm tra <ArrowRight size={16} />
              </Link>
            )}
            {attempts.length > 0 && (
              <div className="attempt-list">
                {attempts.map((t, i) => (
                  <div key={t.id}>
                    <span>
                      Lượt {attempts.length - i} · {date(t.created_at)}
                    </span>
                    <strong>{t.score}/100</strong>
                    <span className={'badge ' + (t.passed ? 'green' : '')}>
                      {t.passed ? 'Đạt' : 'Chưa đạt'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="panel">
            <h2>
              <ClipboardList size={20} /> Bài tập
            </h2>
            {assignments.loading ? (
              <Loading />
            ) : assignments.data?.length ? (
              <div className="assignment-list">
                {assignments.data.map((assignment) => (
                  <div className="assignment-row" key={assignment.id}>
                    <div>
                      <strong>{assignment.title}</strong>
                      <small>
                        {assignment.due_at
                          ? `Hạn nộp ${date(assignment.due_at)}`
                          : 'Không giới hạn thời gian'}{' '}
                        · Tối đa {assignment.max_score} điểm
                      </small>
                    </div>
                    {assignment.status === 'graded' ? (
                      <span className="badge green">
                        {assignment.score}/{assignment.max_score}
                      </span>
                    ) : assignment.submission_id ? (
                      <span className="badge">Đã nộp</span>
                    ) : null}
                    <Link className="button small-button" href={'/assignments/' + assignment.id}>
                      {enrolled ? 'Mở bài tập' : 'Xem'} <ArrowRight size={15} />
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Khóa học chưa có bài tập.</p>
            )}
          </div>
          <div className="panel">
            <h2>
              <Megaphone size={20} /> Thông báo khóa học
            </h2>
            {can_manage && (
              <form
                className="stack-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void a.run(async () => {
                    await post('/courses/' + id + '/announcements', {
                      title: announcementTitle,
                      body: announcementBody,
                    });
                    setAnnouncementTitle('');
                    setAnnouncementBody('');
                    toast('Đã gửi thông báo tới học viên.');
                    announcements.reload();
                  });
                }}
              >
                <input
                  value={announcementTitle}
                  onChange={(event) => setAnnouncementTitle(event.target.value)}
                  placeholder="Tiêu đề thông báo"
                  minLength={4}
                  required
                />
                <textarea
                  value={announcementBody}
                  onChange={(event) => setAnnouncementBody(event.target.value)}
                  placeholder="Nội dung thông báo…"
                  minLength={10}
                  required
                />
                <button className="button" disabled={a.busy}>
                  <Send size={15} /> Gửi thông báo
                </button>
              </form>
            )}
            {announcements.loading ? (
              <Loading />
            ) : announcements.data?.length ? (
              <div className="announcement-list">
                {announcements.data.map((item) => (
                  <article key={item.id} className="announcement-item">
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {item.author_name} · {date(item.created_at)}
                      </small>
                    </div>
                    <p>{item.body}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="muted">Chưa có thông báo nào.</p>
            )}
          </div>
          {(enrolled || can_manage) && (
            <DiscussionPanel courseId={id} canManage={can_manage} />
          )}
        </section>
        <aside>
          {(enrolled || (session.user?.role === 'student' && c.price_tokens > 0)) && (
            <WalletPanel compact locked={Boolean(certificate?.recipient_address)} />
          )}
          <div className="panel enrollment-panel">
            <div className="price">
              {c.price_tokens > 0 ? `${c.price_tokens} EDU` : 'Miễn phí'}
              <span>
                {c.price_tokens > 0
                  ? 'THANH TOÁN BẰNG TOKEN EDU TRÊN SEPOLIA'
                  : 'HỌC THEO NHỊP CỦA BẠN'}
              </span>
            </div>
            {c.price_tokens > 0 && session.user?.role === 'student' && (
              <div className="coupon-box">
                <label>
                  Mã giảm giá
                  <div className="inline-field">
                    <Tag size={15} />
                    <input
                      value={coupon}
                      onChange={(event) => {
                        setCoupon(event.target.value.toUpperCase());
                        setQuote(null);
                      }}
                      placeholder="VD: WEB3-20"
                    />
                    <button type="button" className="button small-button" onClick={applyCoupon}>
                      Áp dụng
                    </button>
                  </div>
                </label>
                {quote && (
                  <small className="coupon-note">
                    Giảm {quote.discount} EDU · Còn {quote.final_price} EDU
                  </small>
                )}
              </div>
            )}
            {c.price_tokens > 0 && token.data?.configured && (
              <p className="form-note token-note">
                Thanh toán bằng {token.data.symbol || 'EDU'} · Token{' '}
                {short(token.data.token_address || '')} · Treasury{' '}
                {short(token.data.treasury || '')}
              </p>
            )}
            {c.price_tokens > 0 && token.data && !token.data.configured && (
              <p className="form-note">Token thanh toán chưa được cấu hình.</p>
            )}
            {session.user?.role === 'student' && (
              <button
                className={'button full wishlist-button' + (wishlisted ? ' saved' : '')}
                onClick={toggleWishlist}
                disabled={a.busy}
              >
                <Heart size={16} fill={wishlisted ? 'currentColor' : 'none'} />
                {wishlisted ? 'Đã lưu khóa học' : 'Lưu khóa học'}
              </button>
            )}
            {can_manage ? (
              <Link className="button primary full" href={'/manage/courses/' + id}>
                Quản lý khóa học <ArrowRight size={16} />
              </Link>
            ) : !session.user ? (
              <Link className="button primary full" href="/login">
                Đăng nhập để tham gia
              </Link>
            ) : !enrolled ? (
              c.price_tokens > 0 ? (
                (quote?.final_price ?? c.price_tokens) === 0 ? (
                  <button className="button primary full" onClick={buyCourse} disabled={a.busy}>
                    Nhận khóa học bằng mã giảm giá <ArrowRight size={16} />
                  </button>
                ) : !wallet.data?.wallet ? (
                  <p className="form-note">
                    Liên kết và ký xác nhận ví ở khung phía trên để thanh toán bằng EDU.
                  </p>
                ) : (
                  <button
                    className="button primary full"
                    disabled={a.busy || !token.data?.configured}
                    onClick={buyCourse}
                  >
                    Mua khóa học · {quote?.final_price ?? c.price_tokens} EDU{' '}
                    <ArrowRight size={16} />
                  </button>
                )
              ) : (
                <button
                  className="button primary full"
                  disabled={a.busy || session.user.role !== 'student'}
                  onClick={() => {
                    void a.run(async () => {
                      await post('/courses/' + id + '/enroll');
                      toast('Đã ghi danh khóa học.');
                      r.reload();
                    });
                  }}
                >
                  Ghi danh khóa học <ArrowRight size={16} />
                </button>
              )
            ) : (
              <>
                <div className="progress-label">
                  <span>Tiến độ học tập</span>
                  <strong>
                    {done}/{lessons.length}
                  </strong>
                </div>
                <div className="progress">
                  <span
                    style={{ width: `${lessons.length ? (done / lessons.length) * 100 : 0}%` }}
                  />
                </div>
                {lessons.length > 0 && (
                  <Link
                    className="button primary full"
                    href={'/learn/' + (lessons.find((l) => !l.completed) || lessons[0]).id}
                  >
                    Tiếp tục học <ArrowRight size={16} />
                  </Link>
                )}
              </>
            )}
            <ul className="benefits">
              <li>
                <BookOpen size={17} />
                Nội dung học có cấu trúc
              </li>
              <li>
                <CheckCircle2 size={17} />
                Kiểm tra kiến thức cuối khóa
              </li>
              <li>
                <Award size={17} />
                Chứng chỉ hoàn thành
              </li>
              <li>
                <ShieldCheck size={17} />
                Bằng chứng trên Sepolia
              </li>
            </ul>
          </div>
          {enrolled && (
            <div className="panel certificate-cta">
              <Award size={28} />
              <h3>Ghi nhận thành quả</h3>
              {certificate ? (
                <>
                  <Status value={certificate.status} />
                  <Link href={'/verify/' + certificate.id} className="text-link">
                    Xem & xác minh <ArrowRight size={15} />
                  </Link>
                  <button className="button full" onClick={r.reload}>
                    Cập nhật trạng thái
                  </button>
                </>
              ) : (
                <>
                  <p>Hoàn thành bài học và đạt bài kiểm tra để yêu cầu cấp chứng chỉ.</p>
                  {!hasWallet && (
                    <p className="form-note">
                      Hãy liên kết và ký xác nhận ví ở khung phía trên trước khi yêu cầu cấp NFT.
                    </p>
                  )}
                  <button
                    className="button full"
                    disabled={a.busy || !passed || done !== lessons.length || !hasWallet}
                    onClick={() => {
                      void a.run(async () => {
                        await post('/courses/' + id + '/certificate');
                        toast('Đã tạo yêu cầu cấp chứng chỉ. Worker sẽ ghi giao dịch.');
                        r.reload();
                      });
                    }}
                  >
                    Yêu cầu cấp chứng chỉ
                  </button>
                </>
              )}
            </div>
          )}
        </aside>
      </div>
      <section className="panel reviews-panel">
        <div className="reviews-heading">
          <div>
            <h2>Đánh giá khóa học</h2>
            <p className="muted">Chia sẻ trải nghiệm của bạn với học viên khác.</p>
          </div>
          <div className="reviews-summary">
            <strong>{reviews.data ? Number(reviews.data.average).toFixed(1) : '—'}</strong>
            <span>
              <Star size={15} /> {reviews.data?.total ?? 0} đánh giá
            </span>
          </div>
        </div>
        {reviews.loading ? (
          <Loading />
        ) : reviews.data ? (
          <>
            <div className="reviews-body">
              <div className="review-list">
                {!reviews.data.items.length ? (
                  <p className="muted">Chưa có đánh giá nào.</p>
                ) : (
                  reviews.data.items.map((review) => (
                    <article className="review-item" key={review.id}>
                      <div className="review-item-head">
                        <strong>{review.reviewer_name}</strong>
                        <span className="review-stars">
                          {[1, 2, 3, 4, 5].map((value) => (
                            <Star
                              key={value}
                              size={13}
                              fill={value <= review.rating ? 'currentColor' : 'none'}
                            />
                          ))}
                        </span>
                        <small>{date(review.created_at)}</small>
                      </div>
                      <p>{review.comment}</p>
                    </article>
                  ))
                )}
              </div>
              <aside className="reviews-side">
                <h3>Phân bố điểm</h3>
                <div className="rating-distribution">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = reviews.data?.distribution[String(star)] ?? 0;
                    const percent = reviews.data?.total ? (count / reviews.data.total) * 100 : 0;
                    return (
                      <div className="rating-row" key={star}>
                        <span>{star} sao</span>
                        <div className="rating-track">
                          <span style={{ width: percent + '%' }} />
                        </div>
                        <strong>{count}</strong>
                      </div>
                    );
                  })}
                </div>
              </aside>
            </div>
            {session.user?.role === 'student' && enrolled ? (
              <form className="review-form" onSubmit={submitReview}>
                <h3>Đánh giá của bạn</h3>
                <div className="rating-input">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={value <= rating ? 'active' : ''}
                      onClick={() => setRating(value)}
                      aria-label={value + ' sao'}
                    >
                      <Star size={20} fill={value <= rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                  <span>{rating}/5</span>
                </div>
                <label>
                  Nhận xét
                  <textarea
                    required
                    minLength={3}
                    maxLength={1000}
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Điều bạn thấy hữu ích hoặc cần cải thiện…"
                  />
                </label>
                <button className="button primary" disabled={a.busy || comment.trim().length < 3}>
                  Gửi đánh giá
                </button>
                <p className="form-note">Bạn có thể gửi lại để cập nhật đánh giá của mình.</p>
              </form>
            ) : (
              <p className="form-note">
                {enrolled
                  ? 'Chỉ tài khoản học viên mới có thể đánh giá.'
                  : 'Ghi danh khóa học để gửi đánh giá.'}
              </p>
            )}
          </>
        ) : null}
      </section>
    </>
  );
}
function GraduationSymbol() {
  return (
    <div className="detail-symbol">
      <BookOpen size={65} />
      <ShieldCheck size={27} />
    </div>
  );
}
export function MyLearning() {
  return (
    <Require roles={['student']}>
      <MyLearningContent />
    </Require>
  );
}
function MyLearningContent() {
  const r = useLoad<LearningCourse[]>('/my/learning');
  return (
    <>
      <PageTitle
        eyebrow="MỖI BƯỚC TIẾN ĐỀU CÓ Ý NGHĨA"
        title="Khóa học của tôi"
        description="Tiếp tục học, theo dõi tiến độ và hoàn thành mục tiêu của bạn."
        action={
          <Link href="/courses" className="button">
            Khám phá khóa học <ArrowRight size={16} />
          </Link>
        }
      />
      <Notice message={r.error} />
      {r.loading ? (
        <Loading />
      ) : !r.data?.length ? (
        <Empty title="Hành trình đang chờ bạn" description="Ghi danh khóa học đầu tiên để bắt đầu.">
          <Link className="button primary" href="/courses">
            Khám phá ngay
          </Link>
        </Empty>
      ) : (
        <div className="learning-grid">
          {r.data.map((c) => (
            <div className="panel learning-card" key={c.id}>
              <div className="learning-card-top">
                <span className="stat-icon violet">
                  <BookOpen size={23} />
                </span>
                <span className="badge">{c.level}</span>
              </div>
              <div className="eyebrow">{c.category}</div>
              <h2>{c.title}</h2>
              <div className="progress-label">
                <span>Tiến độ học tập</span>
                <strong>
                  {c.completed_lessons}/{c.total_lessons} bài
                </strong>
              </div>
              <div className="progress">
                <span
                  style={{
                    width: `${c.total_lessons ? (c.completed_lessons / c.total_lessons) * 100 : 0}%`,
                  }}
                />
              </div>
              <div className="learning-score">
                Điểm cao nhất:{' '}
                <strong>{c.best_score === null ? 'Chưa làm bài' : c.best_score + '/100'}</strong>
              </div>
              {c.certificate_status && <Status value={c.certificate_status} />}
              <Link href={'/courses/' + c.id} className="button full">
                Tiếp tục hành trình <ArrowRight size={16} />
              </Link>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function DiscussionPanel({ courseId, canManage }: { courseId: string; canManage: boolean }) {
  const list = useLoad<Discussion[]>('/courses/' + courseId + '/discussions');
  const [open, setOpen] = useState('');
  const detail = useLoad<DiscussionDetail>(open ? '/discussions/' + open : null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [answer, setAnswer] = useState('');
  const a = useAction();
  const toast = useToast();
  function create(e: FormEvent) {
    e.preventDefault();
    void a.run(async () => {
      await post('/courses/' + courseId + '/discussions', { title, body });
      setTitle('');
      setBody('');
      toast('Đã đăng câu hỏi.');
      list.reload();
    });
  }
  function reply(e: FormEvent) {
    e.preventDefault();
    if (!open) return;
    void a.run(async () => {
      await post('/discussions/' + open + '/answers', { body: answer });
      setAnswer('');
      detail.reload();
      list.reload();
    });
  }
  return (
    <div className="panel">
      <h2>
        <MessageCircle size={20} /> Hỏi đáp khóa học
      </h2>
      <form className="stack-form" onSubmit={create}>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Tiêu đề câu hỏi"
          minLength={4}
          required
        />
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Bạn cần hỗ trợ điều gì?"
          minLength={10}
          required
        />
        <button className="button" disabled={a.busy}>
          <Send size={15} /> Gửi câu hỏi
        </button>
      </form>
      <Notice message={a.error || list.error} />
      {list.loading ? (
        <Loading />
      ) : list.data?.length ? (
        <div className="discussion-list">
          {list.data.map((item) => (
            <article className="discussion-item" key={item.id}>
              <div className="discussion-head">
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    {item.author_name} · {date(item.created_at)} · {item.answer_count} trả lời
                  </small>
                </div>
                {item.resolved && <span className="badge green">Đã giải quyết</span>}
                <button
                  type="button"
                  className="button small-button"
                  onClick={() => setOpen(open === item.id ? '' : item.id)}
                >
                  {open === item.id ? 'Đóng' : 'Xem / trả lời'}
                </button>
              </div>
              <p>{item.body}</p>
              {open === item.id && (
                <div className="discussion-thread">
                  {detail.loading ? (
                    <Loading />
                  ) : (
                    detail.data?.answers.map((answerItem) => (
                      <div
                        className={
                          'discussion-answer' + (answerItem.is_instructor ? ' instructor' : '')
                        }
                        key={answerItem.id}
                      >
                        <div>
                          <strong>{answerItem.author_name}</strong>
                          {answerItem.is_instructor && (
                            <span className="badge">Giảng viên</span>
                          )}
                          <small>{date(answerItem.created_at)}</small>
                        </div>
                        <p>{answerItem.body}</p>
                      </div>
                    ))
                  )}
                  <form className="answer-form" onSubmit={reply}>
                    <input
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                      placeholder="Viết câu trả lời…"
                      minLength={2}
                      required
                    />
                    <button className="button" disabled={a.busy}>
                      <Send size={15} /> Gửi
                    </button>
                  </form>
                  {canManage && (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() =>
                        void a.run(async () => {
                          await post('/discussions/' + item.id + '/resolve');
                          list.reload();
                          detail.reload();
                        })
                      }
                    >
                      Đánh dấu đã giải quyết
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="muted">Chưa có câu hỏi nào. Hãy là người đầu tiên đặt câu hỏi.</p>
      )}
    </div>
  );
}
