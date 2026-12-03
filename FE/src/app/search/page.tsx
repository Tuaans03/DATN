import { SearchScreen } from '@/screens/social';
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <SearchScreen initial={q || ''} />;
}
