'use client';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { PageTitle, Notice, Loading, Empty, Require, CourseCard } from '@/components/ui';
import { useLoad, useAction, api } from '@/lib/api';
import { useToast } from '@/components/toast';
import type { Course } from '@/lib/types';

export function WishlistScreen() {
  return (
    <Require roles={['student']}>
      <WishlistContent />
    </Require>
  );
}

function WishlistContent() {
  const r = useLoad<Course[]>('/my/wishlist');
  const a = useAction();
  const toast = useToast();

  function remove(course: Course) {
    void a.run(async () => {
      await api('/courses/' + course.id + '/wishlist', { method: 'DELETE' });
      toast('Đã bỏ lưu khóa học.');
      r.reload();
    });
  }

  return (
    <>
      <PageTitle
        eyebrow="DANH SÁCH CỦA BẠN"
        title="Khóa học đã lưu"
        description="Những khóa học bạn muốn quay lại học sau."
        action={
          <Link className="button" href="/courses">
            Khám phá khóa học
          </Link>
        }
      />
      <Notice message={r.error || a.error} />
      {r.loading ? (
        <Loading />
      ) : !r.data?.length ? (
        <Empty
          title="Chưa lưu khóa học nào"
          description="Bấm biểu tượng trái tim ở trang khóa học để lưu lại."
        >
          <Link className="button primary" href="/courses">
            Khám phá ngay
          </Link>
        </Empty>
      ) : (
        <div className="course-grid">
          {r.data.map((course, index) => (
            <div className="wishlist-card-wrap" key={course.id}>
              <CourseCard course={course} index={index} />
              <button
                className="button small-button wishlist-remove"
                onClick={() => remove(course)}
                disabled={a.busy}
              >
                <Heart size={14} fill="currentColor" /> Bỏ lưu
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
