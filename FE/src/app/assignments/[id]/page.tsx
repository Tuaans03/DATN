import { AssignmentScreen } from '@/screens/learning';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AssignmentScreen id={id} />;
}
