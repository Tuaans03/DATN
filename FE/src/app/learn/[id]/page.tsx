import { LessonScreen } from '@/screens/learning';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LessonScreen id={id} />;
}
