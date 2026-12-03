'use client';
import { FormEvent, useEffect, useState } from 'react';
import { KeyRound, Mail, ShieldCheck, UserRound, Camera, Globe2, BadgeCheck } from 'lucide-react';
import { PageTitle, Notice, Require } from '@/components/ui';
import { useSession } from '@/components/session';
import { useToast } from '@/components/toast';
import { put, upload, useLoad, useAction } from '@/lib/api';

const ROLE_LABEL: Record<string, string> = {
  student: 'Người học',
  instructor: 'Giảng viên',
  admin: 'Quản trị viên',
};

export function ProfileScreen() {
  return (
    <Require>
      <ProfileContent />
    </Require>
  );
}

function ProfileContent() {
  const { user, refresh } = useSession();
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [headline, setHeadline] = useState(user?.headline || '');
  const [slug, setSlug] = useState(user?.public_slug || '');
  const [portfolioPublic, setPortfolioPublic] = useState(user?.portfolio_public || false);
  const [avatarKey, setAvatarKey] = useState(user?.avatar_key || '');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const nameAction = useAction();
  const passwordAction = useAction();
  const toast = useToast();

  const avatar = useLoad<{ url: string }>(
    user?.avatar_key ? '/files?key=' + encodeURIComponent(user.avatar_key) : null,
  );
  useEffect(() => {
    if (user?.name) setName(user.name);
    setBio(user?.bio || '');
    setHeadline(user?.headline || '');
    setSlug(user?.public_slug || '');
    setPortfolioPublic(user?.portfolio_public || false);
    setAvatarKey(user?.avatar_key || '');
  }, [user]);
  useEffect(() => {
    if (avatar.data?.url) setAvatarUrl(avatar.data.url);
  }, [avatar.data]);

  if (!user) return null;

  function saveName(e: FormEvent) {
    e.preventDefault();
    void nameAction.run(async () => {
      await put('/my/profile', {
        name,
        bio: bio || null,
        headline: headline || null,
        public_slug: slug || null,
        portfolio_public: portfolioPublic,
        avatar_key: avatarKey || null,
      });
      await refresh();
      toast('Đã cập nhật hồ sơ.');
    });
  }

  function savePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      passwordAction.setError('Mật khẩu xác nhận chưa khớp.');
      return;
    }
    void passwordAction.run(async () => {
      await put('/my/password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refresh();
      toast('Đã đổi mật khẩu. Các phiên đăng nhập khác đã bị hủy.');
    });
  }

  return (
    <>
      <PageTitle
        eyebrow="TÀI KHOẢN CỦA BẠN"
        title="Hồ sơ cá nhân"
        description="Cập nhật thông tin hiển thị và bảo vệ tài khoản bằng mật khẩu mới."
      />
      <div className="profile-grid">
        <section className="panel profile-card">
          <div className="profile-avatar">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" />
            ) : (
              user.name.split(' ').at(-1)?.[0] || 'E'
            )}
          </div>
          <h2>{user.name}</h2>
          <span className="badge green">{ROLE_LABEL[user.role] || user.role}</span>
          {user.headline && <p className="muted">{user.headline}</p>}
          {user.email_verified ? (
            <span className="badge green">
              <BadgeCheck size={14} /> Email đã xác minh
            </span>
          ) : (
            <span className="badge">Email chưa xác minh</span>
          )}
          {user.totp_enabled && <span className="badge green">2FA đang bật</span>}
          {user.public_slug && user.portfolio_public && (
            <a className="text-link" href={'/p/' + user.public_slug} target="_blank" rel="noreferrer">
              <Globe2 size={15} /> Xem hồ sơ công khai
            </a>
          )}
          <dl className="profile-meta">
            <div>
              <dt>
                <Mail size={15} /> Email
              </dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>
                <ShieldCheck size={15} /> Trạng thái
              </dt>
              <dd>{user.active ? 'Đang hoạt động' : 'Đã khóa'}</dd>
            </div>
            <div>
              <dt>
                <UserRound size={15} /> Mã tài khoản
              </dt>
              <dd>
                <code>{user.id}</code>
              </dd>
            </div>
          </dl>
        </section>
        <div className="profile-forms">
          <section className="panel">
            <div className="section-heading">
              <h2>Thông tin hiển thị</h2>
            </div>
            <form onSubmit={saveName} className="stack-form">
              <div className="avatar-upload">
                <div className="profile-avatar small-avatar">
                  {avatarUrl ? <img src={avatarUrl} alt="" /> : user.name.split(' ').at(-1)?.[0]}
                </div>
                <label className="button small-button">
                  <Camera size={15} /> {uploading ? 'Đang tải…' : 'Đổi ảnh đại diện'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      setUploading(true);
                      try {
                        const result = await upload(file, 'avatar');
                        setAvatarKey(result.key);
                        setAvatarUrl(result.url);
                        toast('Đã tải ảnh. Nhấn Lưu hồ sơ để áp dụng.');
                      } catch (error) {
                        toast(error instanceof Error ? error.message : 'Không thể tải ảnh.');
                      } finally {
                        setUploading(false);
                      }
                    }}
                  />
                </label>
              </div>
              <label>
                Họ và tên
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                />
              </label>
              <label>
                Tiêu đề ngắn
                <input
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  maxLength={160}
                  placeholder="Ví dụ: Giảng viên Blockchain & Web3"
                />
              </label>
              <label>
                Giới thiệu
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={4}
                  maxLength={2000}
                  placeholder="Một vài dòng về bạn…"
                />
              </label>
              <label>
                Đường dẫn hồ sơ công khai
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  maxLength={40}
                  placeholder="nguyen-quoc-tuan"
                />
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={portfolioPublic}
                  onChange={(e) => setPortfolioPublic(e.target.checked)}
                />
                Cho phép xem hồ sơ và chứng chỉ công khai
              </label>
              <p className="form-note">Email không thể thay đổi trong phiên bản đồ án.</p>
              <Notice message={nameAction.error} />
              <button className="button primary" disabled={nameAction.busy}>
                Lưu hồ sơ
              </button>
            </form>
          </section>
          <section className="panel">
            <div className="section-heading">
              <h2>
                <KeyRound size={18} /> Đổi mật khẩu
              </h2>
            </div>
            <form onSubmit={savePassword}>
              <label>
                Mật khẩu hiện tại
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  maxLength={128}
                  autoComplete="current-password"
                />
              </label>
              <label>
                Mật khẩu mới
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </label>
              <label>
                Xác nhận mật khẩu mới
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </label>
              <p className="form-note">
                Sau khi đổi, các phiên đăng nhập khác của tài khoản sẽ bị hủy. Phiên hiện tại vẫn
                được giữ.
              </p>
              <Notice message={passwordAction.error} />
              <button
                className="button primary"
                disabled={
                  passwordAction.busy ||
                  !currentPassword ||
                  newPassword.length < 10 ||
                  newPassword !== confirmPassword
                }
              >
                Đổi mật khẩu
              </button>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}
