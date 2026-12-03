'use client';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  GraduationCap,
  Award,
  ShieldCheck,
  Sparkles,
  Blocks,
  Check,
  LockKeyhole,
  Users,
  Megaphone,
} from 'lucide-react';
import { useSession } from '@/components/session';
import { useLoad } from '@/lib/api';
import { Course, LearningCourse, Certificate, PublicStats } from '@/lib/types';
import { CourseCard, Notice, Loading } from '@/components/ui';
export default function Home() {
  const { user } = useSession(),
    courses = useLoad<Course[]>('/courses'),
    publicStats = useLoad<PublicStats>('/public/stats'),
    learning = useLoad<LearningCourse[]>(user ? '/my/learning' : null),
    certs = useLoad<Certificate[]>(user ? '/my/certificates' : null),
    recommended = useLoad<Course[]>(user ? '/courses/recommended' : null),
    announcements = useLoad<{ id: string; title: string; body: string }[]>(
      user ? '/my/system-announcements' : null,
    );
  const learned = learning.data || [],
    certificates = certs.data || [];
  const completed = learned.filter(
    (c) => c.best_score !== null && c.best_score >= c.pass_score,
  ).length;
  return (
    <>
      <section className="welcome">
        <div>
          <div className="eyebrow">
            <span className="tiny-dot" /> MỖI NGÀY, MỘT BƯỚC TIẾN
          </div>
          <h1>
            {user ? 'Chào ' + user.name.split(' ').at(-1) + ',' : 'Chào bạn,'}{' '}
            <span className="wave">✦</span>
          </h1>
          <p>Sẵn sàng khám phá điều mới và viết tiếp hành trình của bạn?</p>
        </div>
        <Link className="text-link" href="/learning">
          Không gian học tập <ArrowUpRight size={17} />
        </Link>
      </section>
      <section className="hero">
        <div className="hero-content">
          <div className="hero-badge">
            <Sparkles size={13} /> TRI THỨC CỦA BẠN. GIÁ TRỊ BỀN VỮNG.
          </div>
          <h2>
            Học hôm nay.
            <br />
            <span>Kiến tạo ngày mai.</span>
          </h2>
          <p>
            Khám phá kiến thức, phát triển kỹ năng và ghi nhận thành quả với chứng chỉ ứng dụng
            Blockchain.
          </p>
          <Link href="/courses" className="button lime">
            Khám phá khóa học <ArrowUpRight size={18} />
          </Link>
          <div className="hero-foot">
            <ShieldCheck size={15} />
            Chứng chỉ có thể xác minh trên Ethereum Sepolia
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-grid" />
          <div className="halo halo-a" />
          <div className="halo halo-b" />
          <div className="floating-tag tag-top">
            <span className="tag-check">
              <Check size={15} />
            </span>
            <span>
              THÀNH QUẢ CỦA BẠN<strong>Có thể kiểm chứng</strong>
            </span>
          </div>
          <div className="credential">
            <div className="credential-top">
              <Blocks size={20} />
              <span>
                EDU-BCHAIN<span>VERIFIED CREDENTIAL</span>
              </span>
              <ArrowUpRight size={17} />
            </div>
            <div className="seal">
              <GraduationCap size={45} />
            </div>
            <span className="credential-label">KIẾN THỨC TẠO GIÁ TRỊ</span>
            <h3>Mở khóa tiềm năng</h3>
            <div className="credential-rule" />
            <div className="credential-bottom">
              <span>LEARN · BUILD · GROW</span>
              <ShieldCheck size={18} />
            </div>
          </div>
          <div className="floating-tag tag-bottom">
            <span className="tag-check purple">
              <LockKeyhole size={16} />
            </span>
            <span>
              POWERED BY<strong>Blockchain technology</strong>
            </span>
          </div>
          <div className="hero-star">✳</div>
        </div>
      </section>
      <section className="public-stats">
        <div className="public-stats-heading">
          <span className="eyebrow">DẤU ẤN ĐANG ĐƯỢC GHI NHẬN</span>
          <strong>Học tập thật, bằng chứng thật</strong>
        </div>
        <div className="public-stats-grid">
          {[
            { label: 'Khóa học đã xuất bản', value: publicStats.data?.courses, icon: BookOpen },
            { label: 'Bài học', value: publicStats.data?.lessons, icon: GraduationCap },
            { label: 'Học viên ghi danh', value: publicStats.data?.students, icon: Users },
            { label: 'Chứng chỉ ghi nhận', value: publicStats.data?.certificates, icon: Award },
          ].map(({ label, value, icon: Icon }) => (
            <div className="public-stat" key={label}>
              <span className="stat-icon violet">
                <Icon size={20} />
              </span>
              <div>
                <strong>{value ?? '—'}</strong>
                <small>{label}</small>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="stats-grid">
        {[
          {
            icon: BookOpen,
            label: 'Khóa học đã tham gia',
            value: user ? learned.length : '—',
            color: 'violet',
            foot: 'Tiếp tục khám phá kiến thức',
          },
          {
            icon: GraduationCap,
            label: 'Khóa học đã đạt',
            value: user ? completed : '—',
            color: 'blue',
            foot: 'Dựa trên kết quả bài kiểm tra',
          },
          {
            icon: Award,
            label: 'Chứng chỉ đã ghi nhận',
            value: user ? certificates.filter((c) => c.status === 'confirmed').length : '—',
            color: 'green',
            foot: 'Xác nhận trên Blockchain',
          },
        ].map(({ icon: Icon, label, value, color, foot }) => (
          <div className="stat-card" key={label}>
            <span className={'stat-icon ' + color}>
              <Icon size={21} />
            </span>
            <div>
              <div className="stat-label">{label}</div>
              <strong>{value}</strong>
              <small>{user ? foot : 'Đăng nhập để theo dõi thành quả'}</small>
            </div>
            <ArrowUpRight className="stat-arrow" size={17} />
          </div>
        ))}
      </section>
      {learned.length > 0 && (
        <section className="continue-section">
          <div className="section-heading">
            <div>
              <h2>Tiếp tục hành trình</h2>
              <p>Mỗi bài học là một bước tiến mới.</p>
            </div>
            <Link href="/learning" className="text-link">
              Tất cả khóa học <ArrowRight size={16} />
            </Link>
          </div>
          <div className="continue-card">
            <div className="continue-art">
              <BookOpen size={28} />
            </div>
            <div className="continue-info">
              <span className="eyebrow">ĐANG THEO HỌC</span>
              <h3>{learned[0].title}</h3>
              <div className="progress">
                <span
                  style={{
                    width: `${learned[0].total_lessons ? (learned[0].completed_lessons / learned[0].total_lessons) * 100 : 0}%`,
                  }}
                />
              </div>
              <small>
                {learned[0].completed_lessons}/{learned[0].total_lessons} bài học hoàn thành
              </small>
            </div>
            <Link href={'/courses/' + learned[0].id} className="button">
              Tiếp tục học <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      )}
      <section>
        <div className="section-heading">
          <div>
            <div className="eyebrow">DÀNH CHO HÀNH TRÌNH CỦA BẠN</div>
            <h2>Khám phá kiến thức mới</h2>
            <p>Bắt đầu từ nền tảng. Từng bước làm chủ công nghệ.</p>
          </div>
          <Link href="/courses" className="text-link">
            Xem tất cả <ArrowRight size={16} />
          </Link>
        </div>
        <Notice message={courses.error} />
        {courses.loading ? (
          <Loading />
        ) : (
          <div className="course-grid">
            {courses.data?.slice(0, 3).map((c, i) => (
              <CourseCard course={c} index={i} key={c.id} />
            ))}
          </div>
        )}
        {!courses.loading && !courses.error && !courses.data?.length && (
          <div className="panel muted">Chưa có khóa học được xuất bản.</div>
        )}
      </section>
      {announcements.data?.[0] && (
        <section className="announcement-banner">
          <Megaphone size={20} />
          <div>
            <strong>{announcements.data[0].title}</strong>
            <p>{announcements.data[0].body}</p>
          </div>
        </section>
      )}
      {user && recommended.data?.length ? (
        <section>
          <div className="section-heading">
            <div>
              <div className="eyebrow">GỢI Ý DÀNH RIÊNG CHO BẠN</div>
              <h2>Tiếp theo nên học gì?</h2>
              <p>Dựa trên khóa học và danh sách yêu thích của bạn.</p>
            </div>
            <Link href="/courses" className="text-link">
              Khám phá thêm <ArrowRight size={16} />
            </Link>
          </div>
          <div className="course-grid">
            {recommended.data.slice(0, 3).map((course, index) => (
              <CourseCard course={course} index={index} key={course.id} />
            ))}
          </div>
        </section>
      ) : null}
      <section className="verify-banner">
        <span className="verify-banner-icon">
          <ShieldCheck size={28} />
        </span>
        <div>
          <h3>Thành quả có bằng chứng. Niềm tin có cơ sở.</h3>
          <p>Tra cứu và đối chiếu chứng chỉ với dữ liệu ghi nhận trên Blockchain.</p>
        </div>
        <Link href="/verify" className="button">
          Xác minh chứng chỉ <ArrowUpRight size={16} />
        </Link>
      </section>
    </>
  );
}
