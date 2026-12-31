import { notFound } from 'next/navigation';
import { ArticleCard } from '@/components/ArticleCard';
import { Friendship } from '@/components/Friendship';
import { SiteHeader } from '@/components/SiteHeader';
import { listArticlesOf } from '@/server/article-lists';
import { getFriendState } from '@/server/friends';
import { findUser } from '@/server/users';
import { getViewer } from '@/server/viewer';

export default async function ProfilePage({
  params,
}: PageProps<'/u/[username]'>) {
  const user = await findUser((await params).username);
  if (!user) notFound();
  const viewer = await getViewer();
  const [articles, friendState] = await Promise.all([
    listArticlesOf(viewer, user.id),
    viewer && viewer.id !== user.id ? getFriendState(viewer.id, user.id) : null,
  ]);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="page">
        <div className="profile-head">
          <h1>{user.username}</h1>
          {friendState && <Friendship userId={user.id} state={friendState} />}
        </div>
        {articles.length === 0 && <p className="muted">No articles to show.</p>}
        {articles.map((article) => (
          <ArticleCard key={article.id} article={article} />
        ))}
      </main>
    </>
  );
}
