'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { post, useAction } from '@/lib/api';
import { useSession } from '@/components/session';
import { Notice } from '@/components/ui';
export function AuthScreen({ register = false }: { register?: boolean }) {
  const [show, setShow] = useState(false);
  const a = useAction(),
    session = useSession(),
    router = useRouter();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    void a.run(async () => {
      await post(register ? '/auth/register' : '/auth/login', data);
      await session.refresh();
      router.replace('/');
      router.refresh();
    });
  }
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <div className="eyebrow light">YOUR NEXT CHAPTER STARTS HERE</div>
        <h1>
          Kiến thức mở lối.
          <br />
          <span>Niềm tin dẫn đường.</span>
        </h1>
        <p>Học theo cách của bạn. Để mỗi thành quả đều có bằng chứng có thể kiểm chứng.</p>
        <div className="auth-orbit">
          <ShieldCheck size={80} />
          <span className="orbit orbit-one" />
          <span className="orbit orbit-two" />
        </div>
        <div className="auth-caption">EDUCATION, VERIFIED ON CHAIN.</div>
      </section>
      <section className="auth-form panel">
        <div className="eyebrow">CHÀO MỪNG ĐẾN EDU-BCHAIN</div>
        <h2>{register ? 'Bắt đầu hành trình mới' : 'Rất vui được gặp lại bạn'}</h2>
        <p>
          {register
            ? 'Tạo tài khoản miễn phí và khám phá khóa học.'
            : 'Đăng nhập để tiếp tục hành trình học tập.'}
        </p>
        <form onSubmit={submit}>
          {register && (
            <label>
              Họ và tên
              <input
                name="name"
                autoComplete="name"
                minLength={2}
                maxLength={100}
                placeholder="Nguyễn Văn An"
                required
              />
            </label>
          )}
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="ban@example.com"
              required
              maxLength={254}
            />
          </label>
          <label>
            Mật khẩu
            <div className="password-field">
              <input
                name="password"
                type={show ? 'text' : 'password'}
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 10 : 1}
                maxLength={128}
                required
                placeholder={register ? 'Ít nhất 10 ký tự' : 'Nhập mật khẩu'}
              />
              <button
                type="button"
                className="icon-button"
                onClick={() => setShow(!show)}
                aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          <Notice message={a.error} />
          <button className="button primary full" disabled={a.busy}>
            {a.busy ? 'Đang xử lý…' : register ? 'Tạo tài khoản' : 'Đăng nhập'}
            <ArrowRight size={17} />
          </button>
        </form>
        <p className="auth-switch">
          {register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
          <Link href={register ? '/login' : '/register'}>
            {register ? 'Đăng nhập' : 'Đăng ký miễn phí'}
          </Link>
        </p>
        <div className="form-note">
          <ShieldCheck size={16} />
          Không cần ví để bắt đầu học.
        </div>
      </section>
    </div>
  );
}
