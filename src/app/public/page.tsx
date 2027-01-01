import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ArticleListPage } from '@/components/ArticleListPage';
import { PublicArticles } from '@/components/PublicArticles';
import { listPublicArticles } from '@/server/article-lists';
import { toPanels } from '@/server/article-panels';
import { getViewer } from '@/server/viewer';

export const metadata: Metadata = { title: 'Public Articles · Tome of Lotus' };

export default async function PublicArticlesPage() {
  const viewer = await getViewer();
  if (!viewer) redirect('/');
  return (
    <ArticleListPage viewer={viewer} open="Public Articles">
      <PublicArticles articles={await toPanels(await listPublicArticles())} />
    </ArticleListPage>
  );
}
