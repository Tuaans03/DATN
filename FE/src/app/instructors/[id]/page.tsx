import { InstructorScreen } from '@/screens/social';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InstructorScreen id={id} />;
}
