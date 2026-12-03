'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="empty">
      <AlertCircle size={34} />
      <h1>Có lỗi khi tải trang</h1>
      <p>
        Dữ liệu có thể đang tạm thời không khả dụng. Bạn có thể thử lại hoặc về trang tổng quan.
      </p>
      <div className="row-actions">
        <button className="button primary" onClick={reset}>
          Thử lại
        </button>
        <Link className="button" href="/">
          Về tổng quan
        </Link>
      </div>
    </div>
  );
}
