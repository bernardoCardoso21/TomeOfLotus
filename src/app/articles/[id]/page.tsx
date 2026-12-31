import { notFound } from 'next/navigation';
import { EditableSections } from '@/components/ArticleSections';
import { ReadOnlySections } from '@/components/ReadOnlySections';
import { RecordTable } from '@/components/RecordTable';
import { SiteHeader } from '@/components/SiteHeader';
import { canEdit, getReadableArticle } from '@/server/access';
import { getRecord } from '@/server/record';
import { listSections } from '@/server/sections';
import { getViewer } from '@/server/viewer';

export default async function ArticlePage({
  params,
}: PageProps<'/articles/[id]'>) {
  const viewer = await getViewer();
  const article = await getReadableArticle(viewer, (await params).id);
  if (!article) notFound();
  const [record, sections] = await Promise.all([
    getRecord(article),
    listSections(article.id),
  ]);
  const isOwner = canEdit(viewer, article);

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
          <div>
            <h1>{article.title}</h1>
            <p className="muted">
              {article.hero.name} · <span>{article.format}</span>
            </p>
          </div>
        </div>
        <RecordTable record={record} canRefresh={isOwner} />
        {isOwner ? (
          <EditableSections articleId={article.id} sections={sections} />
        ) : (
          <ReadOnlySections sections={sections} />
        )}
      </main>
    </>
  );
}
