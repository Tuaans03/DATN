'use client';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  BookOpenCheck,
  Check,
  Flame,
  GraduationCap,
  Layers3,
  MessageCircle,
  Route,
  Sparkles,
  Star,
  Target,
} from 'lucide-react';
import { useSession } from '@/components/session';
import { useLoad } from '@/lib/api';
import type { Badge, Course, LearningCourse } from '@/lib/types';
import { CourseCard, Loading, Notice, PageTitle } from '@/components/ui';

type Streak = { current: number; longest: number; active_days: number };

const LEVEL_ORDER: Record<string, number> = {
  'Cơ bản': 0,
  'Trung cấp': 1,
  'Nâng cao': 2,
};

const badgeIcons = [BookOpenCheck, Target, Sparkles, Award, Layers3, Flame, MessageCircle];

function levelRank(level: string) {
  return LEVEL_ORDER[level] ?? 3;
}

function categoryIcon(category: string) {
  const key = category.toLowerCase();
  if (key.includes('bảo mật')) return Award;
  if (key.includes('lập trình')) return BookOpenCheck;
  if (key.includes('web')) return Layers3;
  if (key.includes('blockchain')) return Route;
  return GraduationCap;
}

export default function PathwayPage() {
  const { user, loading: sessionLoading } = useSession();
  const courses = useLoad<Course[]>('/courses');
  const learning = useLoad<LearningCourse[]>(user ? '/my/learning' : null);
  const streak = useLoad<Streak>(user ? '/my/streak' : null);
  const badges = useLoad<Badge[]>(user ? '/my/badges' : null);
  const recommended = useLoad<Course[]>('/courses/recommended');

  const learned = learning.data || [];
  const byId = new Map(learned.map((course) => [course.id, course]));
  const enrolledIds = new Set(learned.map((course) => course.id));
  const doneIds = new Set(
    learned
      .filter((course) => course.best_score !== null && course.best_score >= course.pass_score)
      .map((course) => course.id),
  );

  const published = (courses.data || []).filter(
    (course) => course.approval_status === undefined || course.approval_status === 'approved',
  );
  const categories = Array.from(new Set(published.map((course) => course.category)));
  const tracks = categories
    .map((category) => {
      const items = published
        .filter((course) => course.category === category)
        .sort(
          (a, b) =>
            levelRank(a.level) - levelRank(b.level) ||
            (a.created_at || '').localeCompare(b.created_at || ''),
        );
      const done = items.filter((course) => doneIds.has(course.id)).length;
      const pct = items.length
        ? Math.round(
            (items.reduce((sum, course) => {
              if (doneIds.has(course.id)) return sum + 1;
              const mine = byId.get(course.id);
              return sum + (mine?.total_lessons ? mine.completed_lessons / mine.total_lessons : 0);
            }, 0) /
              items.length) *
              100,
          )
        : 0;
      return {
        category,
        items,
        done,
        pct,
      };
    })
    .sort((a, b) => b.items.length - a.items.length || a.category.localeCompare(b.category));

  const inProgress = learned
    .filter(
      (course) => course.completed_lessons > 0 && course.completed_lessons < course.total_lessons,
    )
    .sort(
      (a, b) => b.completed_lessons / b.total_lessons - a.completed_lessons / a.total_lessons,
    )[0];
  const recommendedNext = (recommended.data || []).find(
    (course) => !enrolledIds.has(course.id) && !doneIds.has(course.id),
  );
  const firstNotDone = tracks
    .flatMap((track) => track.items)
    .find((course) => !doneIds.has(course.id));
  const nextCourse = inProgress || recommendedNext || firstNotDone;
  const nextCourseVisual = nextCourse
    ? published.find((course) => course.id === nextCourse.id) || nextCourse
    : null;
  const nextIsInProgress = Boolean(inProgress);
  const completedCourses = doneIds.size;
  const earnedBadges = (badges.data || []).filter((badge) => badge.earned);
  const badgeList = badges.data || [];

  if (courses.loading && !courses.data) return <Loading />;

  return (
    <>
      <PageTitle
        eyebrow="LỘ TRÌNH CÁ NHÂN"
        title="Lộ trình học tập"
        description="Sắp xếp kiến thức theo từng bước, theo dõi tiến độ và chọn việc học tiếp theo."
        action={
          <Link className="button small-button" href="/courses">
            Khám phá khóa học <ArrowUpRight size={15} />
          </Link>
        }
      />
      <Notice message={courses.error || learning.error || streak.error || badges.error} />

      <section className="pathway-hero">
        <div className="pathway-hero-copy">
          <span className="eyebrow">
            <Sparkles size={13} /> MỖI NGÀY MỘT BƯỚC TIẾN
          </span>
          <h2>
            Tiến một bước.
            <br />
            <span>Vững cả hành trình.</span>
          </h2>
          <p>
            {user
              ? 'Lộ trình được cá nhân hóa từ tiến độ thật của bạn. Hoàn thành từng khóa, nhận chứng chỉ và mở khóa bước tiếp theo.'
              : 'Bắt đầu từ nền tảng, tiến dần đến các chủ đề chuyên sâu. Đăng nhập để lưu tiến độ và nhận gợi ý theo năng lực.'}
          </p>
          <div className="pathway-hero-actions">
            <Link
              className="button lime"
              href={nextCourse ? '/courses/' + nextCourse.id : '/courses'}
            >
              {nextCourse
                ? nextIsInProgress
                  ? 'Tiếp tục khóa đang học'
                  : 'Bắt đầu bước tiếp theo'
                : 'Chọn khóa học đầu tiên'}
              <ArrowRight size={17} />
            </Link>
            <Link className="button ghost-light" href="/transcript">
              Xem thành tích <Award size={16} />
            </Link>
          </div>
        </div>
        <div className="pathway-hero-stats">
          <div>
            <strong>{user ? completedCourses : '—'}</strong>
            <span>khóa đã hoàn thành</span>
          </div>
          <div>
            <strong>{user ? learned.length : '—'}</strong>
            <span>khóa đang theo học</span>
          </div>
          <div>
            <strong>{user ? (streak.data?.current ?? 0) : '—'}</strong>
            <span>chuỗi ngày học</span>
          </div>
          <div>
            <strong>{user ? earnedBadges.length : '—'}</strong>
            <span>huy hiệu đạt được</span>
          </div>
        </div>
      </section>

      {nextCourse && (
        <section className="pathway-next" aria-labelledby="pathway-next-title">
          <div className="pathway-next-glow" aria-hidden="true" />
          <div className="pathway-next-body">
            <span className="eyebrow">
              {nextIsInProgress ? 'TIẾP TỤC HÀNH TRÌNH' : 'BƯỚC TIẾP THEO ĐƯỢC ĐỀ XUẤT'}
            </span>
            <h2 id="pathway-next-title">{nextCourse.title}</h2>
            <p>{nextCourse.description}</p>
            <div className="pathway-next-meta">
              <span>
                <BookOpen size={14} /> {nextCourse.lesson_count} bài học
              </span>
              <span>
                <GraduationCap size={14} /> {nextCourse.level}
              </span>
              <span>
                <Star size={14} />{' '}
                {nextCourse.rating_count
                  ? Number(nextCourse.rating_average || 0).toFixed(1) +
                    ' (' +
                    nextCourse.rating_count +
                    ')'
                  : 'Chưa đánh giá'}
              </span>
              {nextCourse.price_tokens > 0 ? (
                <span>{nextCourse.price_tokens} EDU</span>
              ) : (
                <span className="pathway-free">Miễn phí</span>
              )}
            </div>
            {nextIsInProgress && inProgress && (
              <div className="pathway-next-progress">
                <div className="progress">
                  <span
                    style={{
                      width: `${inProgress.total_lessons ? (inProgress.completed_lessons / inProgress.total_lessons) * 100 : 0}%`,
                    }}
                  />
                </div>
                <small>
                  {inProgress.completed_lessons}/{inProgress.total_lessons} bài học đã hoàn thành
                </small>
              </div>
            )}
            <Link className="button primary" href={'/courses/' + nextCourse.id}>
              {nextIsInProgress ? 'Học tiếp' : 'Xem khóa học'} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="pathway-next-art" aria-hidden="true">
            {nextCourseVisual?.cover_url ? (
              <img src={nextCourseVisual.cover_url} alt="" />
            ) : (
              <div className="pathway-next-art-fallback">
                <Route size={58} />
                <span>LEARN · BUILD · VERIFY</span>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="pathway-tracks" aria-labelledby="pathway-tracks-title">
        <div className="section-heading">
          <div>
            <div className="eyebrow">BẢN ĐỒ KIẾN THỨC</div>
            <h2 id="pathway-tracks-title">Lộ trình theo lĩnh vực</h2>
            <p>Từ nền tảng đến chuyên sâu, mỗi khóa là một mắt xích trong hành trình.</p>
          </div>
          {!user && (
            <Link className="text-link" href="/login">
              Đăng nhập để lưu tiến độ <ArrowRight size={16} />
            </Link>
          )}
        </div>
        <div className="pathway-track-grid">
          {tracks.map((track) => {
            const Icon = categoryIcon(track.category);
            return (
              <article className="pathway-track" key={track.category}>
                <header className="pathway-track-head">
                  <span className="pathway-track-icon">
                    <Icon size={20} />
                  </span>
                  <div>
                    <h3>{track.category}</h3>
                    <small>
                      {track.items.length} khóa học
                      {user ? ` · ${track.done}/${track.items.length} hoàn thành` : ''}
                    </small>
                  </div>
                  <div
                    className="pathway-ring"
                    style={{ '--pct': `${track.pct * 3.6}deg` } as CSSProperties}
                    aria-label={`Tiến độ ${track.pct}%`}
                  >
                    <span>{track.pct}%</span>
                  </div>
                </header>
                <div className="pathway-steps">
                  {track.items.map((course, index) => {
                    const mine = byId.get(course.id);
                    const done = doneIds.has(course.id);
                    const active = mine && mine.completed_lessons > 0 && !done;
                    const state = done ? 'done' : active ? 'active' : mine ? 'started' : 'todo';
                    return (
                      <Link
                        className={'pathway-step ' + state}
                        href={'/courses/' + course.id}
                        key={course.id}
                      >
                        <span className="pathway-step-marker">
                          {done ? <Check size={14} /> : index + 1}
                        </span>
                        <span className="pathway-step-body">
                          <strong>{course.title}</strong>
                          <small>
                            {course.level} · {course.lesson_count} bài
                            {mine
                              ? ` · ${mine.completed_lessons}/${mine.total_lessons} đã học`
                              : ''}
                          </small>
                        </span>
                        <span className="pathway-step-state">
                          {done
                            ? 'Hoàn thành'
                            : active
                              ? 'Đang học'
                              : mine
                                ? 'Đã ghi danh'
                                : 'Bắt đầu'}
                        </span>
                        <ArrowRight className="pathway-step-arrow" size={16} />
                      </Link>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
        {!tracks.length && (
          <div className="empty">
            <Route size={30} />
            <h3>Chưa có lộ trình</h3>
            <p>Khi khóa học được xuất bản, lộ trình sẽ xuất hiện tại đây.</p>
          </div>
        )}
      </section>

      {user && badgeList.length > 0 && (learned.length > 0 || earnedBadges.length > 0) && (
        <section className="pathway-badges panel" aria-labelledby="pathway-badges-title">
          <div className="section-heading">
            <div>
              <div className="eyebrow">DẤU MỐC CÁ NHÂN</div>
              <h2 id="pathway-badges-title">Huy hiệu & chuỗi ngày học</h2>
              <p>
                Chuỗi hiện tại {streak.data?.current ?? 0} ngày · kỷ lục {streak.data?.longest ?? 0}{' '}
                ngày · {streak.data?.active_days ?? 0} ngày có hoạt động.
              </p>
            </div>
            <Link className="text-link" href="/transcript">
              Sổ điểm đầy đủ <ArrowRight size={16} />
            </Link>
          </div>
          <div className="badge-grid">
            {badgeList.map((badge, index) => {
              const Icon = badgeIcons[index % badgeIcons.length];
              return (
                <div className={'badge-card ' + (badge.earned ? 'earned' : '')} key={badge.slug}>
                  <Icon size={22} />
                  <strong>{badge.name}</strong>
                  <p>{badge.description}</p>
                  <small>{badge.earned ? 'Đã đạt được' : 'Tiếp tục học để mở khóa'}</small>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!user && !sessionLoading && (recommended.data || []).length > 0 && (
        <section className="pathway-public" aria-labelledby="pathway-public-title">
          <div className="section-heading">
            <div>
              <div className="eyebrow">GỢI Ý CHO NGƯỜI MỚI</div>
              <h2 id="pathway-public-title">Bắt đầu từ những khóa nền tảng</h2>
            </div>
            <Link className="text-link" href="/courses">
              Xem tất cả <ArrowRight size={16} />
            </Link>
          </div>
          <div className="course-grid">
            {(recommended.data || []).slice(0, 3).map((course, index) => (
              <CourseCard course={course} index={index} key={course.id} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
