'use client';
import { FormEvent, useEffect, useState } from 'react';
import { KeyRound, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { PageTitle, Notice, Require } from '@/components/ui';
import { useSession } from '@/components/session';
import { useToast } from '@/components/toast';
import { put, useAction } from '@/lib/api';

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
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const nameAction = useAction();
  const passwordAction = useAction();
  const toast = useToast();

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  if (!user) return null;

  function saveName(e: FormEvent) {
    e.preventDefault();
    void nameAction.run(async () => {
      await put('/my/profile', { name });
      await refresh();
      toast('Đã cập nhật họ tên.');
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
          <div className="profile-avatar">{user.name.split(' ').at(-1)?.[0] || 'E'}</div>
          <h2>{user.name}</h2>
          <span className="badge green">{ROLE_LABEL[user.role] || user.role}</span>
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
            <form onSubmit={saveName}>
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
              <p className="form-note">Email không thể thay đổi trong phiên bản đồ án.</p>
              <Notice message={nameAction.error} />
              <button className="button primary" disabled={nameAction.busy || name === user.name}>
                Lưu họ tên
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
