import Link from 'next/link';
import { ArticleListPage } from '@/components/ArticleListPage';
import { ArticlePanel } from '@/components/ArticlePanel';
import { AuthForm } from '@/components/AuthForm';
import { DeleteArticle } from '@/components/DeleteArticle';
import { listArticlesOf } from '@/server/article-lists';
import { toPanels } from '@/server/article-panels';
import { getViewer } from '@/server/viewer';

export default async function Home() {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <main className="auth">
        <h1>Tome of Lotus</h1>
        <p>Keep a journal of your Flesh and Blood decks.</p>
        <AuthForm mode="sign-in" />
        <p>
          <Link href="/forgot-password">Forgot password</Link>
        </p>
        <p>
          New here? <Link href="/sign-up">Sign up</Link>
        </p>
      </main>
    );
  }
  const articles = await toPanels(await listArticlesOf(viewer, viewer.id));
  return (
    <ArticleListPage viewer={viewer} open="My Articles">
      <div className="list-actions">
        <Link href="/articles/new" className="button primary">
          Create article
        </Link>
      </div>
      {articles.length === 0 && <p className="muted">No articles yet.</p>}
      <div className="panels">
        {articles.map((article) => (
          <ArticlePanel key={article.id} article={article} names="visibility">
            <DeleteArticle id={article.id} title={article.title} />
          </ArticlePanel>
        ))}
      </div>
    </ArticleListPage>
  );
}
