import Link from 'next/link';
import { AuthForm } from '@/components/AuthForm';
import { CreateArticle } from '@/components/CreateArticle';
import { SiteHeader } from '@/components/SiteHeader';
import { listMyArticles } from '@/server/articles';
import { getViewer } from '@/server/viewer';

const visibilityLabels = {
  public: 'Public',
  private: 'Private',
  friends: 'Friends',
};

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
  const articles = await listMyArticles(viewer.id);
  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="page">
        <section aria-labelledby="my-articles">
          <h2 id="my-articles">My articles</h2>
          <CreateArticle />
          {articles.length === 0 ? (
            <p className="muted">
              No articles yet. Create one from a Fabrary deck.
            </p>
          ) : (
            <ul className="article-list">
              {articles.map((article) => (
                <li key={article.id}>
                  <Link href={`/articles/${article.id}`}>{article.title}</Link>
                  <span className="muted">
                    {visibilityLabels[article.visibility]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
