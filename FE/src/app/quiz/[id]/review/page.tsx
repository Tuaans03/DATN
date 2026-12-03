import { QuizReviewScreen } from '@/screens/learning';
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ attempt?: string }>;
}) {
  const { id } = await params;
  const { attempt } = await searchParams;
  return <QuizReviewScreen id={id} attempt={attempt} />;
}
