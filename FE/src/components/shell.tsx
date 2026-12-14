'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  Activity,
  BarChart3,
  Blocks,
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  Award,
  Heart,
  ShieldCheck,
  Settings2,
  Users,
  ArrowUpRight,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Globe2,
  Search,
  StickyNote,
  ClipboardList,
  Coins,
  Ticket,
  ShieldAlert,
  Tags,
  Megaphone,
  FileSpreadsheet,
  KeyRound,
  Route,
} from 'lucide-react';
import { useSession } from './session';
import { Notifications } from './notifications';
import { Realtime } from './realtime';
import { CommandPalette } from './command';
export function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useSession(),
    path = usePathname(),
    [open, setOpen] = useState(false),
    [error, setError] = useState('');
  const manage = user?.role === 'admin' || user?.role === 'instructor';
  const student = user?.role === 'student';
  // Only render destinations the current role can actually open. Guests see
  // the public catalogue/verification pages, learners see their workspace, and
  // instructors/admins get the management group without learner-only screens.
  const links = [
    { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
    { href: '/courses', label: 'Khám phá khóa học', icon: BookOpen },
    ...(student
      ? [
          { href: '/learning', label: 'Khóa học của tôi', icon: GraduationCap },
          { href: '/pathway', label: 'Lộ trình học tập', icon: Route },
          { href: '/wishlist', label: 'Khóa học đã lưu', icon: Heart },
          { href: '/certificates', label: 'Chứng chỉ của tôi', icon: Award },
        ]
      : []),
    { href: '/verify', label: 'Xác minh chứng chỉ', icon: ShieldCheck },
    ...(student
      ? [
          { href: '/notes', label: 'Ghi chú & đã lưu', icon: StickyNote },
          { href: '/transcript', label: 'Sổ điểm & thành tích', icon: ClipboardList },
        ]
      : []),
    { href: '/search', label: 'Tìm kiếm', icon: Search },
  ];
  const titles: Record<string, string> = {
    '/': 'Tổng quan',
    '/courses': 'Khám phá khóa học',
    '/learning': 'Khóa học của tôi',
    '/pathway': 'Lộ trình học tập',
    '/wishlist': 'Khóa học đã lưu',
    '/certificates': 'Chứng chỉ của tôi',
    '/verify': 'Xác minh chứng chỉ',
    '/manage': 'Quản lý đào tạo',
    '/manage/analytics': 'Phân tích đào tạo',
    '/manage/system': 'Sức khỏe hệ thống',
    '/admin': 'Quản trị hệ thống',
    '/profile': 'Hồ sơ cá nhân',
    '/notifications': 'Thông báo',
    '/notes': 'Ghi chú & đã lưu',
    '/transcript': 'Sổ điểm & thành tích',
    '/search': 'Tìm kiếm',
    '/settings/security': 'Bảo mật tài khoản',
    '/manage/revenue': 'Doanh thu',
    '/manage/coupons': 'Mã giảm giá',
    '/admin/approvals': 'Duyệt khóa học',
    '/admin/categories': 'Danh mục',
    '/admin/announcements': 'Thông báo hệ thống',
    '/admin/revocations': 'Thu hồi chứng chỉ',
    '/admin/batches': 'Batch chứng chỉ',
    '/login': 'Đăng nhập',
    '/register': 'Tạo tài khoản',
  };
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Bỏ qua điều hướng, đến nội dung chính
      </a>
      <CommandPalette />
      <Realtime />
      <button
        className="mobile-toggle icon-button"
        onClick={() => setOpen(!open)}
        aria-label={open ? 'Đóng điều hướng' : 'Mở điều hướng'}
        aria-expanded={open}
        aria-controls="sidebar"
      >
        {open ? <X /> : <Menu />}
      </button>
      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}
      <aside id="sidebar" className={'sidebar ' + (open ? 'is-open' : '')}>
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-mark">
            <Blocks size={25} />
          </span>
          <span>
            Edu<span className="brand-light">-Bchain</span>
            <small>THE FUTURE OF LEARNING</small>
          </span>
        </Link>
        <div className="nav-caption">KHÔNG GIAN HỌC TẬP</div>
        <nav aria-label="Điều hướng học tập">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={
                (href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined
              }
              className={
                'nav-item ' +
                ((href === '/' ? path === '/' : path.startsWith(href)) ? 'active' : '')
              }
            >
              <Icon size={19} />
              {label}
              {href === '/verify' && <span className="nav-dot" />}
            </Link>
          ))}
          {manage && (
            <>
              <div className="nav-caption second">QUẢN LÝ</div>
              <Link
                className={
                  'nav-item ' +
                  (path === '/manage' || path.startsWith('/manage/courses') ? 'active' : '')
                }
                href="/manage"
                onClick={() => setOpen(false)}
              >
                <Settings2 size={19} />
                Quản lý đào tạo
              </Link>
              <Link
                className={'nav-item ' + (path.startsWith('/manage/analytics') ? 'active' : '')}
                href="/manage/analytics"
                onClick={() => setOpen(false)}
              >
                <BarChart3 size={19} />
                Phân tích đào tạo
              </Link>
              <Link
                className={'nav-item ' + (path.startsWith('/manage/system') ? 'active' : '')}
                href="/manage/system"
                onClick={() => setOpen(false)}
              >
                <Activity size={19} />
                Sức khỏe hệ thống
              </Link>
              <Link
                className={'nav-item ' + (path.startsWith('/manage/revenue') ? 'active' : '')}
                href="/manage/revenue"
                onClick={() => setOpen(false)}
              >
                <Coins size={19} />
                Doanh thu
              </Link>
              <Link
                className={'nav-item ' + (path.startsWith('/manage/coupons') ? 'active' : '')}
                href="/manage/coupons"
                onClick={() => setOpen(false)}
              >
                <Ticket size={19} />
                Mã giảm giá
              </Link>
              {user?.role === 'admin' && (
                <>
                  <Link
                    className={'nav-item ' + (path === '/admin' ? 'active' : '')}
                    href="/admin"
                    onClick={() => setOpen(false)}
                  >
                    <Users size={19} />
                    Người dùng & nhật ký
                  </Link>
                  <Link
                    className={'nav-item ' + (path.startsWith('/admin/approvals') ? 'active' : '')}
                    href="/admin/approvals"
                    onClick={() => setOpen(false)}
                  >
                    <ShieldAlert size={19} />
                    Duyệt khóa học
                  </Link>
                  <Link
                    className={'nav-item ' + (path.startsWith('/admin/categories') ? 'active' : '')}
                    href="/admin/categories"
                    onClick={() => setOpen(false)}
                  >
                    <Tags size={19} />
                    Danh mục
                  </Link>
                  <Link
                    className={'nav-item ' + (path.startsWith('/admin/announcements') ? 'active' : '')}
                    href="/admin/announcements"
                    onClick={() => setOpen(false)}
                  >
                    <Megaphone size={19} />
                    Thông báo hệ thống
                  </Link>
                  <Link
                    className={'nav-item ' + (path.startsWith('/admin/revocations') ? 'active' : '')}
                    href="/admin/revocations"
                    onClick={() => setOpen(false)}
                  >
                    <ShieldCheck size={19} />
                    Thu hồi chứng chỉ
                  </Link>
                  <Link
                    className={'nav-item ' + (path.startsWith('/admin/batches') ? 'active' : '')}
                    href="/admin/batches"
                    onClick={() => setOpen(false)}
                  >
                    <FileSpreadsheet size={19} />
                    Batch chứng chỉ
                  </Link>
                </>
              )}
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="trust-card">
            <div className="trust-icon">
              <ShieldCheck size={22} />
            </div>
            <strong>Học thật. Giá trị thật.</strong>
            <p>Chứng chỉ có bằng chứng trên Blockchain, có thể xác minh.</p>
            <Link href="/verify">
              Tìm hiểu & xác minh <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="network">
            <span className="network-dot" />
            <span>Ethereum Sepolia</span>
            <Globe2 size={14} />
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <span className="crumb-root">Không gian học tập</span>
            <ChevronRight size={14} className="crumb-sep" />
            <strong>{titles[path] || 'Edu-Bchain'}</strong>
          </div>
          <div className="topbar-right">
            <span className="testnet-pill">TESTNET</span>
            <button
              className="command-trigger"
              onClick={() => window.dispatchEvent(new Event('edu:command'))}
              aria-label="Mở bảng lệnh nhanh"
              title="Tìm kiếm và điều hướng nhanh (Ctrl K)"
            >
              <Search size={17} />
              <span>Tìm kiếm</span>
              <kbd>Ctrl K</kbd>
            </button>
            {user ? (
              <>
                <Notifications />
                <Link
                  href="/settings/security"
                  className="icon-button"
                  title="Bảo mật tài khoản"
                  aria-current={path === '/settings/security' ? 'page' : undefined}
                >
                  <KeyRound size={18} />
                </Link>
                <Link
                  href="/profile"
                  className="user-profile"
                  title="Hồ sơ cá nhân"
                  aria-current={path === '/profile' ? 'page' : undefined}
                >
                  <span className="avatar">{user.name.split(' ').at(-1)?.[0]}</span>
                  <span>
                    <strong>{user.name}</strong>
                    <small>
                      {
                        { student: 'Người học', instructor: 'Giảng viên', admin: 'Quản trị viên' }[
                          user.role
                        ]
                      }
                    </small>
                  </span>
                </Link>
                <button
                  className="icon-button"
                  aria-label="Đăng xuất"
                  title="Đăng xuất"
                  onClick={() => {
                    void logout().catch(() => setError('Không thể đăng xuất. Hãy thử lại.'));
                  }}
                >
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <Link href="/login" className="button small-button">
                Đăng nhập <ArrowUpRight size={15} />
              </Link>
            )}
          </div>
        </header>
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer>
          <span>© 2026 Edu-Bchain · Học tập với niềm tin.</span>
          <span>
            Đồ án tốt nghiệp <span className="footer-dot">·</span> Solidity / Rust / Next.js
          </span>
        </footer>
      </div>
    </div>
  );
}
