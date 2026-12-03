'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Bell, CheckCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { PageTitle, Notice, Loading, Pager, Require, Empty } from '@/components/ui';
import { useToast } from '@/components/toast';
import { useLoad, useAction, post, date } from '@/lib/api';
import type { Notification, NotificationPage } from '@/lib/types';

export function NotificationsScreen() {
  return (
    <Require>
      <NotificationsContent />
    </Require>
  );
}

function NotificationsContent() {
  const [page, setPage] = useState(1);
  const list = useLoad<NotificationPage>('/my/notifications?page=' + page + '&limit=20');
  const a = useAction();
  const toast = useToast();
  const unread = list.data?.unread ?? 0;

  function markRead(item: Notification) {
    void a.run(async () => {
      await post('/my/notifications/' + item.id + '/read');
      list.reload();
      window.dispatchEvent(new Event('edu:notifications-changed'));
    });
  }

  function markAll() {
    void a.run(async () => {
      await post('/my/notifications/read-all');
      list.reload();
      window.dispatchEvent(new Event('edu:notifications-changed'));
      toast('Đã đánh dấu tất cả thông báo là đã đọc.');
    });
  }

  return (
    <>
      <PageTitle
        eyebrow="CẬP NHẬT TỪ HỆ THỐNG"
        title="Thông báo"
        description="Theo dõi trạng thái cấp/thu hồi chứng chỉ, ví và các hoạt động quan trọng."
        action={
          <div className="row-actions">
            {unread > 0 && (
              <button className="button small-button" onClick={markAll} disabled={a.busy}>
                <CheckCheck size={15} /> Đọc tất cả
              </button>
            )}
            <button className="button" onClick={list.reload} disabled={list.loading}>
              <RefreshCw size={15} /> Làm mới
            </button>
          </div>
        }
      />
      <Notice message={list.error || a.error} />
      {list.loading ? (
        <Loading />
      ) : !list.data?.items.length ? (
        <Empty title="Chưa có thông báo" description="Các cập nhật mới sẽ xuất hiện tại đây.">
          <Link href="/learning" className="button primary">
            Tiếp tục học
          </Link>
        </Empty>
      ) : (
        <>
          <div className="notification-page-list">
            {list.data.items.map((item) => (
              <article
                key={item.id}
                className={'panel notification-card' + (item.read_at ? '' : ' unread')}
              >
                <span className="stat-icon violet">
                  <Bell size={20} />
                </span>
                <div className="notification-card-body">
                  <div className="notification-card-heading">
                    <h3>{item.title}</h3>
                    <span className={'badge ' + (item.read_at ? '' : 'green')}>
                      {item.read_at ? 'Đã đọc' : 'Mới'}
                    </span>
                  </div>
                  <p>{item.body}</p>
                  <div className="notification-card-meta">
                    <span>{date(item.created_at)}</span>
                    {item.link && (
                      <Link href={item.link} className="text-link">
                        Mở liên kết <ExternalLink size={13} />
                      </Link>
                    )}
                    {!item.read_at && (
                      <button
                        className="text-link"
                        onClick={() => markRead(item)}
                        disabled={a.busy}
                      >
                        Đánh dấu đã đọc
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <Pager
            page={list.data.page}
            limit={list.data.limit}
            total={list.data.total}
            onChange={setPage}
          />
        </>
      )}
    </>
  );
}
