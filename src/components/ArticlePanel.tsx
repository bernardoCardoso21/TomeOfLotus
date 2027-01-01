import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { formatDate } from '@/lib/dates';
import { visibilityLabels } from '@/lib/visibility-labels';
import type { ArticlePanelData } from '@/server/article-panels';
import { CardImage } from './CardImage';
import { GamePips } from './GamePips';

export function ArticlePanel({
  article,
  names,
  children,
}: {
  article: ArticlePanelData;
  /** What a reader of this list doesn't know yet. */
  names: 'author' | 'visibility';
  children?: ReactNode;
}) {
  const { hero, record, art, colours } = article;
  const url = `/articles/${article.id}`;
  return (
    <article
      className="article-panel"
      style={
        {
          '--ground': colours.ground,
          '--accent': colours.accent,
          '--link': colours.link,
        } as CSSProperties
      }
    >
      {/* The title is the same link, so the keyboard skips this one. */}
      <Link href={url} className="panel-picture" tabIndex={-1}>
        {art ? (
          // eslint-disable-next-line @next/next/no-img-element -- added by hand, in any size
          <img
            src={`${art.src}&size=small`}
            alt={hero.name}
            width={art.width}
            height={art.height}
            loading="lazy"
          />
        ) : (
          <CardImage
            cardId={hero.cardId}
            side={hero.side}
            alt={hero.name}
            width={546}
            height={763}
            loading="lazy"
            fallback={<span className="no-image">{hero.name}</span>}
          />
        )}
      </Link>
      <div className="panel-facts">
        <h2>
          <Link href={url}>{article.title}</Link>
        </h2>
        <p>{hero.name}</p>
        <p className="muted">{article.format}</p>
        {record ? (
          <div className="panel-record">
            <p>
              <span className="visually-hidden">Record </span>
              {`${record.wins}-${record.losses}`}
            </p>
            <GamePips {...record} />
          </div>
        ) : (
          <p className="panel-record muted">No results yet</p>
        )}
        <p className="muted">
          {names === 'author' ? (
            <>
              by <Link href={`/u/${article.author}`}>{article.author}</Link>
            </>
          ) : (
            visibilityLabels[article.visibility]
          )}{' '}
          · Updated {formatDate(article.updatedOn)}
        </p>
        {art?.artist && (
          <p className="muted panel-credit">Illustration by {art.artist}</p>
        )}
        {children}
      </div>
    </article>
  );
}
