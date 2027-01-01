import type { CSSProperties } from 'react';
import { notFound } from 'next/navigation';
import {
  ArticleSettings,
  EditableSections,
} from '@/components/ArticleSections';
import { CardImage } from '@/components/CardImage';
import { DecklistsProvider } from '@/components/Decklists';
import { HeroSide } from '@/components/HeroSide';
import { ReadOnlySections } from '@/components/ReadOnlySections';
import { RecordTable } from '@/components/RecordTable';
import { SiteHeader } from '@/components/SiteHeader';
import { presentColours } from '@/lib/colour';
import { titleSize } from '@/lib/title';
import { canEdit, getReadableArticle } from '@/server/access';
import { forReader, listDecklists } from '@/server/decklists';
import { findHeroArt } from '@/server/hero-art';
import { heroTheme } from '@/server/hero-theme';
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
  const [records, allLists, heroArt] = await Promise.all([
    getRecords(article, sections),
    listDecklists(article.id),
    findHeroArt(article.hero.name, article.hero.side),
  ]);
  const theme = heroTheme(article.hero.name, article.hero.side);
  const { ground, accent, link } = theme ?? presentColours;
  const readable = forReader(sections, allLists);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main
        className={theme ? 'article-page themed' : 'article-page'}
        style={
          {
            '--ground': ground,
            '--accent': accent,
            '--link': link,
          } as CSSProperties
        }
      >
        {theme && (
          <div className="article-backdrop">
            {heroArt ? (
              // eslint-disable-next-line @next/next/no-img-element -- added by hand, in any size
              <img src={heroArt.src} alt="" />
            ) : (
              <CardImage
                cardId={article.hero.cardId}
                side={article.hero.side}
                alt=""
              />
            )}
          </div>
        )}
        <HeroSide hero={article.hero} art={heroArt} />
        <div className="article-writing">
          <div className="hero-words">
            {isOwner ? (
              <ArticleSettings
                article={{ ...article, heroSide: article.hero.side }}
              />
            ) : (
              <h1
                className="article-title"
                data-size={titleSize(article.title)}
              >
                {article.title}
              </h1>
            )}
            <p className="hero-facts">
              {article.hero.name}
              <br />
              <span>{article.format}</span>
            </p>
          </div>
          <RecordTable
            key={records[0]?.listId}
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
        </div>
      </main>
    </>
  );
}
