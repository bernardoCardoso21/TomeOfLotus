import { and, asc, desc, eq, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, card, user } from '@/db/schema';
import { localDate } from '@/lib/dates';
import { readableBy, type Viewer } from './access';
import type { Visibility } from './articles';
import { getCurrentTotals } from './record';

export type ArticleSummary = {
  id: string;
  title: string;
  visibility: Visibility;
  format: string;
  hero: { name: string; imageUrl: string | null };
  author: string;
  updatedOn: string;
  /** Null when the results of the current list were never fetched. */
  record: { wins: number; losses: number } | null;
};

async function listArticles(where: SQL): Promise<ArticleSummary[]> {
  const found = await db
    .select({
      id: article.id,
      title: article.title,
      visibility: article.visibility,
      format: article.format,
      hero: { name: card.name, imageUrl: card.imageUrl },
      author: user.username,
      updatedAt: article.updatedAt,
    })
    .from(article)
    .innerJoin(card, eq(card.id, article.heroCardId))
    .innerJoin(user, eq(user.id, article.ownerId))
    .where(where)
    .orderBy(desc(article.updatedAt), asc(article.id));
  const totals = await getCurrentTotals(found.map(({ id }) => id));
  return found.map(({ updatedAt, author, ...rest }) => ({
    ...rest,
    author: author ?? '',
    updatedOn: localDate(updatedAt),
    record: totals.get(rest.id) ?? null,
  }));
}

export async function listPublicArticles() {
  return listArticles(eq(article.visibility, 'public'));
}

export async function listArticlesOf(viewer: Viewer, ownerId: string) {
  return listArticles(and(eq(article.ownerId, ownerId), readableBy(viewer))!);
}
