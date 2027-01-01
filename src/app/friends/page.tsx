import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ArticleListPage } from '@/components/ArticleListPage';
import { ArticlePanel } from '@/components/ArticlePanel';
import { listFriendsArticles } from '@/server/article-lists';
import { toPanels } from '@/server/article-panels';
import { getViewer } from '@/server/viewer';

export const metadata: Metadata = { title: 'Friend Articles · Tome of Lotus' };

export default async function FriendArticlesPage() {
  const viewer = await getViewer();
  if (!viewer) redirect('/');
  const articles = await toPanels(await listFriendsArticles(viewer));
  return (
    <ArticleListPage viewer={viewer} open="Friend Articles">
      {articles.length === 0 && (
        <p className="muted">Nothing shared with you yet.</p>
      )}
      <div className="panels">
        {articles.map((article) => (
          <ArticlePanel key={article.id} article={article} names="author" />
        ))}
      </div>
    </ArticleListPage>
  );
}
