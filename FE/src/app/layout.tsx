import type { Metadata } from 'next';
import { SessionProvider } from '@/components/session';
import { Shell } from '@/components/shell';
import { ToastProvider } from '@/components/toast';
import './globals.css';
export const metadata: Metadata = {
  title: { default: 'Edu-Bchain | Học tập với niềm tin', template: '%s | Edu-Bchain' },
  description:
    'Nền tảng học trực tuyến ứng dụng Blockchain. Học tập, kiểm tra và xác minh chứng chỉ trên Ethereum Sepolia.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-scroll-behavior="smooth">
      <body>
        <SessionProvider>
          <ToastProvider>
            <Shell>{children}</Shell>
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
