'use client';
import { FormEvent, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Megaphone, Plus, ShieldAlert, Tags, Trash2, XCircle } from 'lucide-react';
import { del, post, put, upload, useLoad, useAction, date } from '@/lib/api';
import type { Category, Course } from '@/lib/types';
import { Empty, Loading, Notice, PageTitle, Require } from '@/components/ui';
import { useToast } from '@/components/toast';

export function ApprovalsScreen() {
  return (
    <Require roles={['admin']}>
      <ApprovalsContent />
    </Require>
  );
}
function ApprovalsContent() {
  const pending = useLoad<(Course & { instructor_name: string; instructor_email: string })[]>(
    '/admin/courses/pending',
  );
  const a = useAction();
  const toast = useToast();
  const [notes, setNotes] = useState<Record<string, string>>({});
  function review(id: string, approve: boolean) {
    void a.run(async () => {
      await post('/admin/courses/' + id + '/review', {
        approve,
        note: notes[id] || undefined,
      });
      toast(approve ? 'Đã duyệt khóa học.' : 'Đã từ chối khóa học.');
      pending.reload();
    });
  }
  return (
    <>
      <PageTitle
        eyebrow="KIỂM DUYỆT NỘI DUNG"
        title="Duyệt khóa học"
        description="Khóa học của giảng viên cần được duyệt trước khi xuất bản."
      />
      <Notice message={a.error || pending.error} />
      {pending.loading ? (
        <Loading />
      ) : pending.data?.length ? (
        <div className="approval-list">
          {pending.data.map((course) => (
            <article className="panel approval-card" key={course.id}>
              <div>
                <span className="badge">Chờ duyệt</span>
                <h2>{course.title}</h2>
                <p>{course.description}</p>
                <small>
                  {course.instructor_name} · {course.instructor_email} · {course.category} ·{' '}
                  {course.created_at ? date(course.created_at) : ""}
                </small>
              </div>
              <textarea
                value={notes[course.id] || ''}
                onChange={(event) => setNotes({ ...notes, [course.id]: event.target.value })}
                placeholder="Ghi chú duyệt (không bắt buộc)"
                rows={3}
              />
              <div className="row-actions">
                <button className="button primary" onClick={() => review(course.id, true)}>
                  <CheckCircle2 size={16} /> Duyệt & xuất bản
                </button>
                <button className="button" onClick={() => review(course.id, false)}>
                  <XCircle size={16} /> Từ chối
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty title="Không có khóa học chờ duyệt" description="Mọi khóa học đã được xử lý." />
      )}
    </>
  );
}

export function CategoriesScreen() {
  return (
    <Require roles={['admin']}>
      <CategoriesContent />
    </Require>
  );
}
function CategoriesContent() {
  const categories = useLoad<Category[]>('/categories');
  const a = useAction();
  const toast = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  function create(e: FormEvent) {
    e.preventDefault();
    void a.run(async () => {
      await post('/admin/categories', { name, description });
      setName('');
      setDescription('');
      categories.reload();
      toast('Đã lưu danh mục.');
    });
  }
  return (
    <>
      <PageTitle eyebrow="DANH MỤC KHÓA HỌC" title="Quản lý danh mục" />
      <div className="two-column">
        <form className="panel stack-form" onSubmit={create}>
          <h2><Plus size={20} /> Thêm danh mục</h2>
          <label>
            Tên danh mục
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label>
            Mô tả
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
            />
          </label>
          <button className="button primary" disabled={a.busy}>
            <Tags size={16} /> Lưu danh mục
          </button>
          <Notice message={a.error} />
        </form>
        <section className="panel">
          <h2>Danh mục hiện có</h2>
          {categories.loading ? (
            <Loading />
          ) : categories.data?.length ? (
            <div className="simple-list">
              {categories.data.map((category) => (
                <div className="simple-row" key={category.name}>
                  <div>
                    <strong>{category.name}</strong>
                    <small>{category.course_count} khóa học · {category.description || 'Không mô tả'}</small>
                  </div>
                  <button
                    className="icon-button danger"
                    disabled={category.course_count > 0}
                    onClick={() =>
                      void a.run(async () => {
                        await del('/admin/categories/' + encodeURIComponent(category.name));
                        categories.reload();
                        toast('Đã xóa danh mục.');
                      })
                    }
                    aria-label="Xóa danh mục"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Chưa có danh mục" description="Thêm danh mục để phân loại khóa học." />
          )}
        </section>
      </div>
    </>
  );
}

export function AdminAnnouncementsScreen() {
  return (
    <Require roles={['admin']}>
      <AdminAnnouncementsContent />
    </Require>
  );
}
function AdminAnnouncementsContent() {
  const list = useLoad<
    { id: string; title: string; body: string; audience: string; active: boolean; created_at: string }[]
  >('/admin/announcements');
  const a = useAction();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('all');
  return (
    <>
      <PageTitle eyebrow="TRUYỀN THÔNG HỆ THỐNG" title="Thông báo toàn nền tảng" />
      <div className="two-column">
        <form
          className="panel stack-form"
          onSubmit={(event) => {
            event.preventDefault();
            void a.run(async () => {
              await post('/admin/announcements', { title, body, audience });
              setTitle('');
              setBody('');
              list.reload();
              toast('Đã phát thông báo.');
            });
          }}
        >
          <h2><Megaphone size={20} /> Tạo thông báo</h2>
          <label>
            Tiêu đề
            <input value={title} onChange={(event) => setTitle(event.target.value)} required />
          </label>
          <label>
            Nội dung
            <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={5} required />
          </label>
          <label>
            Đối tượng
            <select value={audience} onChange={(event) => setAudience(event.target.value)}>
              <option value="all">Tất cả</option>
              <option value="student">Người học</option>
              <option value="instructor">Giảng viên</option>
            </select>
          </label>
          <button className="button primary" disabled={a.busy}>
            Phát thông báo
          </button>
          <Notice message={a.error} />
        </form>
        <section className="panel">
          <h2>Đã phát</h2>
          {list.loading ? (
            <Loading />
          ) : list.data?.length ? (
            <div className="simple-list">
              {list.data.map((item) => (
                <div className="simple-row" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <small>{item.audience} · {date(item.created_at)}</small>
                  </div>
                  <button
                    className="button small-button"
                    onClick={() =>
                      void a.run(async () => {
                        await post('/admin/announcements/' + item.id + '/toggle');
                        list.reload();
                      })
                    }
                  >
                    {item.active ? 'Tắt' : 'Bật'}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Chưa có thông báo" description="Tạo thông báo đầu tiên cho nền tảng." />
          )}
        </section>
      </div>
    </>
  );
}

export function RevocationsScreen() {
  return (
    <Require roles={['admin']}>
      <RevocationsContent />
    </Require>
  );
}
function RevocationsContent() {
  const list = useLoad<
    {
      id: string;
      certificate_id: string;
      reason: string;
      status: string;
      created_at: string;
      course_title: string;
      learner_name: string;
      requester_name: string;
    }[]
  >('/admin/revocations');
  const a = useAction();
  const toast = useToast();
  return (
    <>
      <PageTitle
        eyebrow="QUẢN TRỊ CHỨNG CHỈ"
        title="Đề nghị thu hồi"
        description="Duyệt hoặc từ chối đề nghị thu hồi từ giảng viên."
      />
      <Notice message={a.error || list.error} />
      {list.loading ? (
        <Loading />
      ) : list.data?.length ? (
        <div className="simple-list panel">
          {list.data.map((item) => (
            <div className="simple-row" key={item.id}>
              <div>
                <strong>{item.course_title}</strong>
                <small>
                  {item.learner_name} · đề nghị bởi {item.requester_name} · {date(item.created_at)}
                </small>
                <p>{item.reason}</p>
              </div>
              {item.status === 'pending' ? (
                <div className="row-actions">
                  <button
                    className="button small-button primary"
                    onClick={() =>
                      void a.run(async () => {
                        await post('/admin/revocations/' + item.id, { approve: true });
                        list.reload();
                        toast('Đã duyệt thu hồi.');
                      })
                    }
                  >
                    Duyệt
                  </button>
                  <button
                    className="button small-button"
                    onClick={() =>
                      void a.run(async () => {
                        await post('/admin/revocations/' + item.id, { approve: false });
                        list.reload();
                        toast('Đã từ chối.');
                      })
                    }
                  >
                    Từ chối
                  </button>
                </div>
              ) : (
                <span className="badge">{item.status}</span>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty title="Không có đề nghị thu hồi" description="Các đề nghị mới sẽ xuất hiện ở đây." />
      )}
    </>
  );
}

export function BatchesScreen() {
  return (
    <Require roles={['admin']}>
      <BatchesContent />
    </Require>
  );
}
function BatchesContent() {
  const list = useLoad<
    {
      id: string;
      filename: string;
      total: number;
      success: number;
      failed: number;
      created_at: string;
      result: { email: string; error?: string; certificate_id?: string }[];
    }[]
  >('/admin/certificates/batches');
  const a = useAction();
  const toast = useToast();
  const [result, setResult] = useState<{
    total: number;
    success: number;
    failed: number;
    items: unknown[];
  } | null>(null);
  async function handle(file: File) {
    try {
      const response = await fetch('/api/admin/certificates/batch', {
        method: 'POST',
        body: (() => {
          const form = new FormData();
          form.append('file', file);
          return form;
        })(),
        credentials: 'same-origin',
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Không thể xử lý CSV.');
      setResult(body);
      toast(`Đã xử lý ${body.total} dòng.`);
      list.reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Không thể xử lý CSV.');
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="CẤP CHỨNG CHỈ HÀNG LOẠT"
        title="Batch chứng chỉ"
        description="CSV gồm hai cột: email,course_id. Tối đa 500 dòng."
      />
      <div className="two-column">
        <section className="panel stack-form">
          <h2><FileSpreadsheet size={20} /> Tải CSV</h2>
          <p className="muted">
            Mỗi dòng cần người học đã ghi danh, hoàn thành bài, đạt quiz và liên kết ví.
          </p>
          <label className="file-drop">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handle(file);
              }}
            />
            <FileSpreadsheet size={28} />
            <strong>Chọn tệp CSV</strong>
            <small>email,course_id</small>
          </label>
          <Notice message={a.error} />
          {result && (
            <div className="success-box">
              Tổng {result.total} · Thành công {result.success} · Lỗi {result.failed}
            </div>
          )}
        </section>
        <section className="panel">
          <h2>Lịch sử batch</h2>
          {list.loading ? (
            <Loading />
          ) : list.data?.length ? (
            <div className="simple-list">
              {list.data.map((batch) => (
                <div className="simple-row" key={batch.id}>
                  <div>
                    <strong>{batch.filename}</strong>
                    <small>
                      {batch.total} dòng · {batch.success} thành công · {batch.failed} lỗi ·{' '}
                      {date(batch.created_at)}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Chưa có batch" description="Tải CSV để cấp chứng chỉ hàng loạt." />
          )}
        </section>
      </div>
    </>
  );
}
