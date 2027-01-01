import Link from 'next/link';
import { formatDate } from '@/lib/dates';
import { visibilityLabels } from '@/lib/visibility-labels';
import type { ArticleSummary } from '@/server/article-lists';
import { CardImage } from './CardImage';

export function ArticleCard({ article }: { article: ArticleSummary }) {
  const { hero, record, visibility } = article;
  return (
    <article className="article-card">
      <CardImage
        cardId={hero.cardId}
        side={hero.side}
        alt={hero.name}
        loading="lazy"
      />
      <div>
        <h3>
          <Link href={`/articles/${article.id}`}>{article.title}</Link>
        </h3>
        <p>
          {hero.name} · {article.format}
        </p>
        <p>
          {record ? (
            <>
              Record <strong>{`${record.wins}-${record.losses}`}</strong>
            </>
          ) : (
            'No results yet'
          )}
        </p>
        <p className="muted">
          by <Link href={`/u/${article.author}`}>{article.author}</Link> ·
          Updated {formatDate(article.updatedOn)}
          {visibility !== 'public' && ` · ${visibilityLabels[visibility]}`}
        </p>
      </div>
    </article>
  );
}
