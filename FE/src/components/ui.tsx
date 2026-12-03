'use client';
import { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, ShieldCheck, LoaderCircle, AlertCircle, Star } from 'lucide-react';
import type { Course } from '@/lib/types';
import { useSession } from './session';
export function Notice({ message }: { message: string }) {
  return message ? (
    <div className="notice" role="alert">
      <AlertCircle size={18} />
      <span>{message}</span>
    </div>
  ) : null;
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={22} /> Đang tải dữ liệu…
    </div>
  );
}
export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="skeleton-card" aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <span
          key={index}
          className="skeleton-line"
          style={{ width: `${Math.max(38, 92 - index * 11)}%` }}
        />
      ))}
    </div>
  );
}
export function Pager({
  page,
  limit,
  total,
  onChange,
}: {
  page: number;
  limit: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (total <= limit) return null;
  return (
    <div className="pager">
      <span>
        Trang <strong>{page}</strong> / {pages} · {total} bản ghi
      </span>
      <div className="pager-actions">
        <button
          className="button small-button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Trước
        </button>
        <button
          className="button small-button"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Sau
        </button>
      </div>
    </div>
  );
}
export function Empty({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <BookOpen size={30} />
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
export function Require({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { user, loading } = useSession();
  if (loading) return <Loading />;
  if (!user)
    return (
      <Empty
        title="Đăng nhập để tiếp tục"
        description="Theo dõi tiến độ và lưu kết quả học tập của bạn."
      >
        <Link className="button primary" href="/login">
          Đăng nhập
        </Link>
      </Empty>
    );
  if (roles && !roles.includes(user.role))
    return (
      <Empty
        title="Bạn không có quyền truy cập"
        description="Chức năng này dành cho vai trò được phân công."
      />
    );
  return <>{children}</>;
}
export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Status({ value }: { value: string }) {
  const labels: Record<string, string> = {
    queued: 'Đang chờ ghi nhận',
    submitted: 'Đang xác nhận',
    done: 'Hoàn tất',
    confirmed: 'Đã ghi nhận',
    revocation_pending: 'Đang thu hồi',
    revoked: 'Đã thu hồi',
    failed: 'Giao dịch thất bại',
    valid: 'Xác minh hợp lệ',
    pending: 'Chờ xác nhận',
    unavailable: 'Chưa thể xác minh',
    tampered: 'Dữ liệu không khớp',
    not_on_chain: 'Chưa có trên chuỗi',
    untrusted_registry: 'Hợp đồng không được tin cậy',
  };
  return (
    <span className={'status status-' + value}>
      {value === 'confirmed' || value === 'valid' ? <ShieldCheck size={13} /> : null}
      {labels[value] || value}
    </span>
  );
}
export function CourseCard({ course, index = 0 }: { course: Course; index?: number }) {
  return (
    <Link className="course-card" href={'/courses/' + course.id}>
      <div className={'course-art art-' + (index % 3) + (course.cover_url ? ' has-cover' : '')}>
        {course.cover_url ? (
          <>
            <img className="course-art-img" src={course.cover_url} alt="" loading="lazy" />
            <span className="cover-shade" />
            <span className="art-label cover-label">EDU / {course.category.toUpperCase()}</span>
          </>
        ) : (
          <>
            <div className="art-grid" />
            <span className="art-label">EDU / {course.category.toUpperCase()}</span>
            <div className="cube-scene">
              <div className="cube a" />
              <div className="cube b" />
              <div className="cube c" />
              <div className="orbit" />
            </div>
            <span className="art-bottom">LEARN. BUILD. VERIFY.</span>
          </>
        )}
        <span className="course-level">{course.level}</span>
      </div>
      <div className="course-body">
        <div className="card-kicker">
          {course.category}
          <span className={course.price_tokens > 0 ? 'paid-price' : ''}>
            {course.price_tokens > 0 ? `${course.price_tokens} EDU` : 'MIỄN PHÍ'}
          </span>
        </div>
        <h3>{course.title}</h3>
        <p>{course.description}</p>
        <div className="teacher">
          <span className="avatar small">
            {course.instructor_name?.split(' ').at(-1)?.[0] || 'E'}
          </span>
          {course.instructor_name}
        </div>
        <div className="course-meta">
          <span>
            <BookOpen size={14} />
            {course.lesson_count} bài học
          </span>
          <span>{course.student_count} học viên</span>
          <span className="course-rating">
            <Star size={13} />
            {course.rating_count
              ? Number(course.rating_average || 0).toFixed(1) + ' (' + course.rating_count + ')'
              : 'Chưa đánh giá'}
          </span>
          <ArrowUpRight size={18} />
        </div>
      </div>
    </Link>
  );
}
