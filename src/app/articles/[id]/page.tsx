import { notFound } from 'next/navigation';
import {
  ArticleSettings,
  EditableSections,
} from '@/components/ArticleSections';
import { DecklistsProvider } from '@/components/Decklists';
import { ReadOnlySections } from '@/components/ReadOnlySections';
import { RecordTable } from '@/components/RecordTable';
import { SiteHeader } from '@/components/SiteHeader';
import { canEdit, getReadableArticle } from '@/server/access';
import { forReader, listDecklists } from '@/server/decklists';
import { getRecords } from '@/server/record';
import { listSections } from '@/server/sections';
import { getViewer } from '@/server/viewer';

export default async function ArticlePage({
  params,
}: PageProps<'/articles/[id]'>) {
  const viewer = await getViewer();
  const article = await getReadableArticle(viewer, (await params).id);
  if (!article) notFound();
  const isOwner = canEdit(viewer, article);
  const sections = await listSections(article.id);
  const [records, allLists] = await Promise.all([
    getRecords(article, sections),
    listDecklists(article.id),
  ]);
  const readable = forReader(sections, allLists);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="page">
        <div className="article-head">
          {article.hero.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- card images come from several outside hosts
            <img
              className="hero"
              src={article.hero.imageUrl}
              alt={article.hero.name}
            />
          )}
          <div className="article-facts">
            {isOwner ? (
              <ArticleSettings article={article} />
            ) : (
              <h1>{article.title}</h1>
            )}
            <p className="muted">
              {article.hero.name} · <span>{article.format}</span>
            </p>
          </div>
        </div>
        <RecordTable
          key={records[0].listId}
          records={records}
          canRefresh={isOwner}
        />
        {isOwner ? (
          // All of them, so that undoing a removal finds the list again.
          <DecklistsProvider lists={allLists} articleId={article.id}>
            <EditableSections articleId={article.id} sections={sections} />
          </DecklistsProvider>
        ) : (
          <DecklistsProvider lists={readable.lists}>
            <ReadOnlySections sections={readable.sections} />
          </DecklistsProvider>
        )}
      </main>
    </>
  );
}
