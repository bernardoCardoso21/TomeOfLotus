import { notFound } from 'next/navigation';
import { ArticleCard } from '@/components/ArticleCard';
import { SiteHeader } from '@/components/SiteHeader';
import { listArticlesOf } from '@/server/article-lists';
import { findUser } from '@/server/users';
import { getViewer } from '@/server/viewer';

export default async function ProfilePage({
  params,
}: PageProps<'/u/[username]'>) {
  const user = await findUser((await params).username);
  if (!user) notFound();
  const viewer = await getViewer();
  const articles = await listArticlesOf(viewer, user.id);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="page">
        <h1>{user.username}</h1>
        {articles.length === 0 && <p className="muted">No articles to show.</p>}
        {articles.map((article) => (
          <ArticleCard key={article.id} article={article} />
        ))}
      </main>
    </>
  );
}
