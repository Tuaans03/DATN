'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Coins,
  FileSpreadsheet,
  GraduationCap,
  Heart,
  LayoutDashboard,
  Megaphone,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Tags,
  Ticket,
  User,
  Users,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useSession } from './session';
import type { Course } from '@/lib/types';

type SearchResponse = {
  courses: Course[];
  lessons: { id: string; title: string; course_id: string; course_title: string }[];
  instructors: { id: string; name: string; headline: string | null; course_count: number }[];
};

type CommandItem = {
  key: string;
  label: string;
  hint: string;
  href: string;
  group: string;
  icon: typeof ArrowRight;
};

export function CommandPalette() {
  const { user } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);

  const quickLinks = useMemo<CommandItem[]>(() => {
    const student = user?.role === 'student';
    const manage = user?.role === 'admin' || user?.role === 'instructor';
    const admin = user?.role === 'admin';
    const links: CommandItem[] = [
      {
        key: 'home',
        label: 'Tổng quan',
        hint: 'Bảng điều khiển cá nhân',
        href: '/',
        group: 'Điều hướng',
        icon: LayoutDashboard,
      },
      {
        key: 'courses',
        label: 'Khám phá khóa học',
        hint: 'Tìm khóa học theo chủ đề',
        href: '/courses',
        group: 'Điều hướng',
        icon: BookOpen,
      },
      {
        key: 'pathway',
        label: 'Lộ trình học tập',
        hint: 'Bản đồ kiến thức và bước tiếp theo',
        href: '/pathway',
        group: 'Điều hướng',
        icon: Sparkles,
      },
    ];
    if (student) {
      links.push(
        {
          key: 'learning',
          label: 'Khóa học của tôi',
          hint: 'Tiếp tục các khóa đang học',
          href: '/learning',
          group: 'Điều hướng',
          icon: GraduationCap,
        },
        {
          key: 'wishlist',
          label: 'Khóa học đã lưu',
          hint: 'Danh sách khóa học quan tâm',
          href: '/wishlist',
          group: 'Điều hướng',
          icon: Heart,
        },
        {
          key: 'certificates',
          label: 'Chứng chỉ của tôi',
          hint: 'Chứng chỉ và trạng thái NFT',
          href: '/certificates',
          group: 'Điều hướng',
          icon: Award,
        },
        {
          key: 'transcript',
          label: 'Sổ điểm & thành tích',
          hint: 'Điểm quiz, bài tập, huy hiệu',
          href: '/transcript',
          group: 'Điều hướng',
          icon: BarChart3,
        },
        {
          key: 'notes',
          label: 'Ghi chú & đã lưu',
          hint: 'Tổng hợp ghi chú cá nhân',
          href: '/notes',
          group: 'Điều hướng',
          icon: StickyNote,
        },
      );
    }
    links.push({
      key: 'verify',
      label: 'Xác minh chứng chỉ',
      hint: 'Kiểm tra bằng mã hoặc QR',
      href: '/verify',
      group: 'Điều hướng',
      icon: ShieldCheck,
    });
    if (user) {
      links.push(
        {
          key: 'profile',
          label: 'Hồ sơ cá nhân',
          hint: 'Ảnh, tiểu sử, portfolio',
          href: '/profile',
          group: 'Tài khoản',
          icon: User,
        },
        {
          key: 'security',
          label: 'Bảo mật tài khoản',
          hint: '2FA, phiên đăng nhập, mật khẩu',
          href: '/settings/security',
          group: 'Tài khoản',
          icon: ShieldCheck,
        },
      );
    }
    if (manage) {
      links.push(
        {
          key: 'manage',
          label: 'Quản lý đào tạo',
          hint: 'Khóa học, chương, bài học',
          href: '/manage',
          group: 'Quản lý',
          icon: Settings2,
        },
        {
          key: 'analytics',
          label: 'Phân tích đào tạo',
          hint: 'Tỷ lệ đạt, ghi danh, doanh thu',
          href: '/manage/analytics',
          group: 'Quản lý',
          icon: BarChart3,
        },
        {
          key: 'system',
          label: 'Sức khỏe hệ thống',
          hint: 'RPC, worker, scanner, hàng đợi',
          href: '/manage/system',
          group: 'Quản lý',
          icon: Activity,
        },
        {
          key: 'revenue',
          label: 'Doanh thu',
          hint: 'Học phí EDU đã xác minh',
          href: '/manage/revenue',
          group: 'Quản lý',
          icon: Coins,
        },
        {
          key: 'coupons',
          label: 'Mã giảm giá',
          hint: 'Khuyến mãi cho khóa trả phí',
          href: '/manage/coupons',
          group: 'Quản lý',
          icon: Ticket,
        },
      );
    }
    if (admin) {
      links.push(
        {
          key: 'admin-users',
          label: 'Người dùng & nhật ký',
          hint: 'Tài khoản, vai trò, audit',
          href: '/admin',
          group: 'Quản trị',
          icon: Users,
        },
        {
          key: 'admin-approvals',
          label: 'Duyệt khóa học',
          hint: 'Hàng chờ duyệt xuất bản',
          href: '/admin/approvals',
          group: 'Quản trị',
          icon: ShieldAlert,
        },
        {
          key: 'admin-categories',
          label: 'Danh mục',
          hint: 'Quản lý danh mục khóa học',
          href: '/admin/categories',
          group: 'Quản trị',
          icon: Tags,
        },
        {
          key: 'admin-announcements',
          label: 'Thông báo hệ thống',
          hint: 'Thông báo toàn nền tảng',
          href: '/admin/announcements',
          group: 'Quản trị',
          icon: Megaphone,
        },
        {
          key: 'admin-revocations',
          label: 'Thu hồi chứng chỉ',
          hint: 'Duyệt đề nghị thu hồi',
          href: '/admin/revocations',
          group: 'Quản trị',
          icon: ShieldCheck,
        },
        {
          key: 'admin-batches',
          label: 'Batch chứng chỉ',
          hint: 'Cấp chứng chỉ hàng loạt',
          href: '/admin/batches',
          group: 'Quản trị',
          icon: FileSpreadsheet,
        },
      );
    }
    return links;
  }, [user]);

  const searchItems = useMemo<CommandItem[]>(() => {
    if (!results) return [];
    return [
      ...results.courses.map((course) => ({
        key: 'course-' + course.id,
        label: course.title,
        hint: `${course.category} · ${course.level} · ${course.lesson_count} bài`,
        href: '/courses/' + course.id,
        group: 'Khóa học',
        icon: BookOpen,
      })),
      ...results.lessons.map((lesson) => ({
        key: 'lesson-' + lesson.id,
        label: lesson.title,
        hint: lesson.course_title,
        href: '/learn/' + lesson.id,
        group: 'Bài học',
        icon: GraduationCap,
      })),
      ...results.instructors.map((instructor) => ({
        key: 'instructor-' + instructor.id,
        label: instructor.name,
        hint: instructor.headline || `${instructor.course_count} khóa học`,
        href: '/instructors/' + instructor.id,
        group: 'Giảng viên',
        icon: User,
      })),
    ];
  }, [results]);

  const filteredQuick = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return quickLinks;
    return quickLinks.filter(
      (item) => item.label.toLowerCase().includes(term) || item.hint.toLowerCase().includes(term),
    );
  }, [quickLinks, query]);

  const items = useMemo(() => [...filteredQuick, ...searchItems], [filteredQuick, searchItems]);
  const groups = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, CommandItem[]>();
    for (const item of items) {
      if (!map.has(item.group)) {
        map.set(item.group, []);
        order.push(item.group);
      }
      map.get(item.group)!.push(item);
    }
    return order.map((group) => ({ group, items: map.get(group)! }));
  }, [items]);

  function close() {
    setOpen(false);
    setQuery('');
    setResults(null);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => {
          if (!value) lastFocus.current = document.activeElement as HTMLElement;
          return !value;
        });
        return;
      }
      if (event.key === 'Escape') setOpen(false);
    }
    function onOpen() {
      lastFocus.current = document.activeElement as HTMLElement;
      setOpen(true);
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('edu:command', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('edu:command', onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (wasOpen.current && !open) lastFocus.current?.focus();
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query, results]);

  useEffect(() => {
    close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults(null);
      setSearching(false);
      return;
    }
    let live = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      api<SearchResponse>('/search?q=' + encodeURIComponent(term))
        .then((data) => {
          if (live) setResults(data);
        })
        .catch(() => {
          if (live) setResults({ courses: [], lessons: [], instructors: [] });
        })
        .finally(() => {
          if (live) setSearching(false);
        });
    }, 220);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  function choose(item: CommandItem) {
    close();
    router.push(item.href);
  }

  function trapFocus(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key !== 'Tab' || !panelRef.current) return;
    const focusable = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>('input, button, [href]'),
    ).filter((node) => node.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((value) => (items.length ? (value + 1) % items.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((value) => (items.length ? (value - 1 + items.length) % items.length : 0));
    } else if (event.key === 'Enter' && items[active]) {
      event.preventDefault();
      choose(items[active]);
    }
  }

  useEffect(() => {
    const list = listRef.current?.querySelector('[data-active="true"]');
    list?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  let flatIndex = -1;

  return (
    <div className="cmdk-backdrop" role="presentation" onMouseDown={close}>
      <section
        ref={panelRef}
        className="cmdk"
        role="dialog"
        aria-modal="true"
        aria-label="Bảng lệnh nhanh"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={trapFocus}
      >
        <div className="cmdk-input">
          <Search size={20} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Tìm khóa học, bài học, giảng viên hoặc đi tới…"
            aria-label="Tìm kiếm và lệnh nhanh"
            aria-controls="cmdk-results"
            aria-activedescendant={items[active] ? 'cmdk-' + items[active].key : undefined}
          />
          {searching && <span className="cmdk-spinner" aria-label="Đang tìm" />}
          <button className="cmdk-esc" onClick={close} aria-label="Đóng bảng lệnh">
            ESC
          </button>
        </div>
        <div className="cmdk-results" id="cmdk-results" role="listbox" ref={listRef}>
          {groups.map((group) => (
            <div className="cmdk-group" key={group.group}>
              <span className="cmdk-group-label">{group.group}</span>
              {group.items.map((item) => {
                flatIndex += 1;
                const index = flatIndex;
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    id={'cmdk-' + item.key}
                    role="option"
                    aria-selected={index === active}
                    data-active={index === active}
                    className={'cmdk-item ' + (index === active ? 'active' : '')}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(item)}
                  >
                    <span className="cmdk-icon">
                      <Icon size={17} />
                    </span>
                    <span className="cmdk-copy">
                      <strong>{item.label}</strong>
                      <small>{item.hint}</small>
                    </span>
                    <ArrowRight size={15} className="cmdk-arrow" />
                  </button>
                );
              })}
            </div>
          ))}
          {!items.length &&
            (searching ? (
              <div className="cmdk-empty">
                <span className="cmdk-spinner" aria-hidden="true" />
                <strong>Đang tìm kiếm…</strong>
                <span>Đang đối chiếu khóa học, bài học và giảng viên.</span>
              </div>
            ) : (
              <div className="cmdk-empty">
                <Search size={22} />
                <strong>Không tìm thấy kết quả</strong>
                <span>Thử từ khóa ngắn hơn hoặc chọn một mục trong điều hướng.</span>
              </div>
            ))}
        </div>
        <footer className="cmdk-footer">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> di chuyển
          </span>
          <span>
            <kbd>↵</kbd> mở
          </span>
          <span>
            <kbd>Esc</kbd> đóng
          </span>
          <span className="cmdk-brand">
            <Sparkles size={13} /> Edu-Bchain
          </span>
        </footer>
      </section>
    </div>
  );
}
