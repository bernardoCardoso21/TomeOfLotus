import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CreateArticle } from '@/components/CreateArticle';
import { SiteHeader } from '@/components/SiteHeader';
import { listHeroes } from '@/server/cards';
import { getViewer } from '@/server/viewer';

export const metadata: Metadata = { title: 'New article · Tome of Lotus' };

export default async function NewArticlePage() {
  const viewer = await getViewer();
  if (!viewer) redirect('/');
  const heroes = await listHeroes();
  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="page new-article">
        <div className="new-article-head">
          <h1>New article</h1>
          <Link href="/">Cancel</Link>
        </div>
        <CreateArticle heroes={heroes} />
      </main>
    </>
  );
}
