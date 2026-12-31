import Link from 'next/link';
import { ArticleCard } from '@/components/ArticleCard';
import { AuthForm } from '@/components/AuthForm';
import { CreateArticle } from '@/components/CreateArticle';
import { DeleteArticle } from '@/components/DeleteArticle';
import { PublicArticles } from '@/components/PublicArticles';
import { SiteHeader } from '@/components/SiteHeader';
import { visibilityLabels } from '@/lib/visibility-labels';
import {
  listFriendsArticles,
  listPublicArticles,
} from '@/server/article-lists';
import { listMyArticles } from '@/server/articles';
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
  const [articles, publicArticles, friendsArticles] = await Promise.all([
    listMyArticles(viewer.id),
    listPublicArticles(),
    listFriendsArticles(viewer),
  ]);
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
            <ul className="row-list">
              {articles.map((article) => (
                <li key={article.id}>
                  <Link href={`/articles/${article.id}`}>{article.title}</Link>
                  <span className="muted">
                    {visibilityLabels[article.visibility]}
                  </span>
                  <DeleteArticle id={article.id} title={article.title} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="public-articles">
          <h2 id="public-articles">Public articles</h2>
          <PublicArticles articles={publicArticles} />
        </section>
        <section aria-labelledby="friends-articles">
          <h2 id="friends-articles">Friends&apos; articles</h2>
          {friendsArticles.length === 0 && (
            <p className="muted">Nothing shared with you yet.</p>
          )}
          {friendsArticles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </section>
      </main>
    </>
  );
}
