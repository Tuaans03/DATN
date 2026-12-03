import { ResetPasswordScreen } from '@/screens/auth';
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <ResetPasswordScreen token={token || ''} />;
}
