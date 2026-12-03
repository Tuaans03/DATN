import { PortfolioScreen } from '@/screens/social';
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PortfolioScreen slug={slug} />;
}
