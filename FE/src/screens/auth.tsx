'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShieldCheck, Eye, EyeOff, KeyRound, MailCheck } from 'lucide-react';
import { api, post, useAction } from '@/lib/api';
import { useToast } from '@/components/toast';
import { useSession } from '@/components/session';
import { Notice } from '@/components/ui';
export function AuthScreen({ register = false }: { register?: boolean }) {
  const [show, setShow] = useState(false);
  const [challenge, setChallenge] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const a = useAction(),
    session = useSession(),
    toast = useToast(),
    router = useRouter();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    void a.run(async () => {
      const result = await post<{ two_factor_required?: boolean; challenge_id?: string }>(
        register ? '/auth/register' : '/auth/login',
        data,
      );
      if (!register && result.two_factor_required) {
        setChallenge(result.challenge_id || '');
        return;
      }
      await session.refresh();
      if (register) {
        toast('Tài khoản đã được tạo. Hãy kiểm tra email để xác minh.');
        setSent(true);
      }
      router.replace('/');
      router.refresh();
    });
  }
  function verifyTwoFactor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void a.run(async () => {
      await post('/auth/2fa/verify', { challenge_id: challenge, code });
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
        {challenge ? (
          <form onSubmit={verifyTwoFactor}>
            <div className="form-note">
              <KeyRound size={18} />
              Tài khoản đã bật 2FA. Nhập mã 6 số từ ứng dụng xác thực hoặc một mã dự phòng.
            </div>
            <label>
              Mã xác thực
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="one-time-code"
                maxLength={16}
                required
                placeholder="123456"
                autoFocus
              />
            </label>
            <Notice message={a.error} />
            <button className="button primary full" disabled={a.busy}>
              {a.busy ? 'Đang xác thực…' : 'Xác nhận 2FA'}
              <ArrowRight size={17} />
            </button>
            <button type="button" className="text-link" onClick={() => setChallenge('')}>
              Quay lại đăng nhập
            </button>
          </form>
        ) : (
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
          {!register && (
            <div className="auth-links">
              <Link href="/forgot-password">Quên mật khẩu?</Link>
              <Link href="/verify-email">Xác minh email</Link>
            </div>
          )}
          <button className="button primary full" disabled={a.busy}>
            {a.busy ? 'Đang xử lý…' : register ? 'Tạo tài khoản' : 'Đăng nhập'}
            <ArrowRight size={17} />
          </button>
        </form>
        )}
        {sent && (
          <div className="form-note">
            <MailCheck size={16} />
            Email xác minh đã được gửi. Bạn vẫn có thể học ngay; một số thao tác nhận chứng chỉ
            cần xác minh email.
          </div>
        )}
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

export function ForgotPasswordScreen() {
  const a = useAction();
  const [sent, setSent] = useState(false);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    void a.run(async () => {
      await post('/auth/forgot-password', data);
      setSent(true);
    });
  }
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <div className="eyebrow light">KHÔI PHỤC TÀI KHOẢN</div>
        <h1>
          Mất mật khẩu?
          <br />
          <span>Không mất hành trình.</span>
        </h1>
        <p>Chúng tôi gửi một liên kết an toàn, dùng một lần, có hạn 60 phút.</p>
        <div className="auth-caption">SECURE BY DESIGN.</div>
      </section>
      <section className="auth-form panel">
        <div className="eyebrow">ĐẶT LẠI MẬT KHẨU</div>
        <h2>Nhận liên kết qua email</h2>
        <p>Nhập email đã đăng ký. Vì lý do bảo mật, phản hồi luôn giống nhau.</p>
        <form onSubmit={submit}>
          <label>
            Email
            <input name="email" type="email" required maxLength={254} autoComplete="email" />
          </label>
          <Notice message={a.error} />
          {sent && <div className="form-note">Nếu email tồn tại, liên kết đã được gửi.</div>}
          <button className="button primary full" disabled={a.busy}>
            {a.busy ? 'Đang gửi…' : 'Gửi liên kết'}
            <ArrowRight size={17} />
          </button>
        </form>
        <p className="auth-switch">
          <Link href="/login">Quay lại đăng nhập</Link>
        </p>
      </section>
    </div>
  );
}

export function ResetPasswordScreen({ token }: { token: string }) {
  const a = useAction();
  const router = useRouter();
  const toast = useToast();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    void a.run(async () => {
      await post('/auth/reset-password', { ...data, token });
      toast('Đã đặt lại mật khẩu. Hãy đăng nhập lại.');
      router.replace('/login');
    });
  }
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <div className="eyebrow light">BẢO MẬT TÀI KHOẢN</div>
        <h1>
          Mật khẩu mới.
          <br />
          <span>Khởi đầu mới.</span>
        </h1>
        <p>Liên kết chỉ dùng một lần; mọi phiên đăng nhập cũ sẽ bị thu hồi.</p>
      </section>
      <section className="auth-form panel">
        <h2>Đặt mật khẩu mới</h2>
        <form onSubmit={submit}>
          <label>
            Mật khẩu mới
            <input
              name="new_password"
              type="password"
              minLength={10}
              maxLength={128}
              required
              autoComplete="new-password"
            />
          </label>
          <Notice message={a.error} />
          <button className="button primary full" disabled={a.busy}>
            {a.busy ? 'Đang lưu…' : 'Lưu mật khẩu'}
            <ArrowRight size={17} />
          </button>
        </form>
      </section>
    </div>
  );
}

export function VerifyEmailScreen({ token }: { token?: string }) {
  const a = useAction();
  const [done, setDone] = useState(false);
  const session = useSession();
  const toast = useToast();
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <div className="eyebrow light">XÁC MINH EMAIL</div>
        <h1>
          Một bước nhỏ.
          <br />
          <span>Niềm tin lớn.</span>
        </h1>
        <p>Xác minh email để mở khóa ghi danh, thanh toán và yêu cầu chứng chỉ NFT.</p>
      </section>
      <section className="auth-form panel">
        <h2>Xác minh địa chỉ email</h2>
        {token ? (
          <>
            <p>Nhấn nút bên dưới để hoàn tất xác minh.</p>
            <button
              className="button primary full"
              disabled={a.busy || done}
              onClick={() =>
                void a.run(async () => {
                  await post('/auth/verify-email', { token });
                  setDone(true);
                  toast('Email đã được xác minh.');
                  await session.refresh();
                })
              }
            >
              {done ? 'Đã xác minh' : a.busy ? 'Đang xác minh…' : 'Xác minh email'}
              <MailCheck size={17} />
            </button>
          </>
        ) : (
          <>
            <p>Tài khoản hiện tại: {session.user?.email || 'chưa đăng nhập'}</p>
            <button
              className="button primary full"
              disabled={a.busy}
              onClick={() =>
                void a.run(async () => {
                  await post('/auth/resend-verification');
                  toast('Đã gửi lại email xác minh.');
                })
              }
            >
              Gửi lại email xác minh
            </button>
          </>
        )}
        <Notice message={a.error} />
        <p className="auth-switch">
          <Link href="/">Về trang chủ</Link>
        </p>
      </section>
    </div>
  );
}
