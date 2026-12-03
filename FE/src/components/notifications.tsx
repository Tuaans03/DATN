'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { useLoad, post, date } from '@/lib/api';
import { useToast } from './toast';
import { useSession } from './session';
import { Loading } from './ui';
import type { Notification, NotificationPage } from '@/lib/types';

export function Notifications() {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const list = useLoad<NotificationPage>(user ? '/my/notifications?page=1&limit=6' : null);
  const unread = list.data?.unread ?? 0;

  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => list.reload(), 30000);
    const onChange = () => list.reload();
    window.addEventListener('edu:notifications-changed', onChange);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('edu:notifications-changed', onChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!user) return null;

  async function markRead(item: Notification) {
    if (item.read_at) return;
    try {
      await post('/my/notifications/' + item.id + '/read');
      list.reload();
    } catch {
      // The panel still lets the user open the notification.
    }
  }

  async function markAll() {
    try {
      await post('/my/notifications/read-all');
      list.reload();
      toast('Đã đánh dấu tất cả thông báo là đã đọc.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Không thể cập nhật thông báo.', 'error');
    }
  }

  return (
    <div className="notif-wrap">
      <button
        className={'icon-button notif-bell' + (unread ? ' has-unread' : '')}
        aria-label={'Thông báo' + (unread ? `, ${unread} chưa đọc` : '')}
        title="Thông báo"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={18} />
        {unread > 0 && <span className="notif-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <>
          <div className="notif-backdrop" onClick={() => setOpen(false)} />
          <section className="notif-panel panel" role="dialog" aria-label="Thông báo">
            <div className="notif-heading">
              <div>
                <h3>Thông báo</h3>
                <small>{unread ? `${unread} chưa đọc` : 'Đã đọc tất cả'}</small>
              </div>
              <div className="row-actions">
                {unread > 0 && (
                  <button className="text-link" onClick={() => void markAll()}>
                    <CheckCheck size={14} /> Đọc tất cả
                  </button>
                )}
                <button
                  className="icon-button"
                  aria-label="Đóng thông báo"
                  onClick={() => setOpen(false)}
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            {list.loading ? (
              <Loading />
            ) : !list.data?.items.length ? (
              <p className="muted notif-empty">Chưa có thông báo nào.</p>
            ) : (
              <div className="notif-list">
                {list.data.items.map((item) => (
                  <Link
                    key={item.id}
                    href={item.link || '/notifications'}
                    className={'notif-item' + (item.read_at ? '' : ' unread')}
                    onClick={() => {
                      void markRead(item);
                      setOpen(false);
                    }}
                  >
                    <span className="notif-dot" />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{item.body}</small>
                      <em>{date(item.created_at)}</em>
                    </span>
                  </Link>
                ))}
              </div>
            )}
            <div className="notif-footer">
              <Link href="/notifications" onClick={() => setOpen(false)}>
                Xem tất cả thông báo
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
