import type { Metadata } from 'next';
import { VerifyDetail } from '@/screens/certificates';

type Props = { params: Promise<{ id: string }> };

const STATUS_LABEL: Record<string, string> = {
  valid: 'Hợp lệ',
  revoked: 'Đã thu hồi',
  tampered: 'Dữ liệu không khớp',
  pending: 'Chờ xác nhận',
  not_on_chain: 'Chưa có trên chuỗi',
  untrusted_registry: 'Registry không tin cậy',
  unavailable: 'Chưa thể xác minh',
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const base = process.env.API_URL || 'http://127.0.0.1:8080';
  try {
    const response = await fetch(`${base}/api/verify/${id}`, { cache: 'no-store' });
    if (!response.ok) throw new Error('not found');
    const proof = await response.json();
    const status = STATUS_LABEL[proof.verification] || 'Chưa xác minh';
    const title = `${proof.course_title} · ${status}`;
    const description = `Chứng chỉ Edu-Bchain trên Ethereum Sepolia. Trạng thái: ${status}. Mã chứng chỉ: ${id}.`;
    return {
      title,
      description,
      openGraph: { title, description, type: 'website' },
      twitter: { card: 'summary', title, description },
      robots: { index: proof.verification === 'valid', follow: true },
    };
  } catch {
    return {
      title: 'Xác minh chứng chỉ',
      description: 'Tra cứu chứng chỉ Edu-Bchain và đối chiếu bằng chứng trên Ethereum Sepolia.',
      robots: { index: false, follow: false },
    };
  }
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <VerifyDetail id={id} />;
}
