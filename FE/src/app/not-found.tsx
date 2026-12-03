import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="empty">
      <h1>Không tìm thấy trang</h1>
      <p>Liên kết có thể đã thay đổi.</p>
      <Link className="button primary" href="/">
        Về tổng quan
      </Link>
    </div>
  );
}
