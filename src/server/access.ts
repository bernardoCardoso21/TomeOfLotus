import { eq, or, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, card } from '@/db/schema';
import { isUuid } from '@/lib/uuid';
import type { Visibility } from './articles';

export type Viewer = { id: string } | null;

type ArticleAccess = { ownerId: string; visibility: Visibility };

export type ArticleView = ArticleAccess & {
  id: string;
  title: string;
  format: string;
  hero: { name: string; imageUrl: string | null };
  settingsUpdatedAt: Date;
};

export function canEdit(viewer: Viewer, article: ArticleAccess): boolean {
  return viewer?.id === article.ownerId;
}

export function canRead(
  viewer: Viewer,
  article: ArticleAccess,
  isFriend: boolean,
): boolean {
  if (canEdit(viewer, article)) return true;
  if (article.visibility === 'public') return true;
  return article.visibility === 'friends' && isFriend;
}

/** `canRead` for lists. Friendships arrive in slice 7. */
export function readableBy(viewer: Viewer): SQL {
  const isPublic = eq(article.visibility, 'public');
  return viewer ? or(eq(article.ownerId, viewer.id), isPublic)! : isPublic;
}

async function findArticle(id: string): Promise<ArticleView | null> {
  if (!isUuid(id)) return null;
  const [found] = await db
    .select({
      id: article.id,
      ownerId: article.ownerId,
      visibility: article.visibility,
      title: article.title,
      format: article.format,
      hero: { name: card.name, imageUrl: card.imageUrl },
      settingsUpdatedAt: article.settingsUpdatedAt,
    })
    .from(article)
    .innerJoin(card, eq(card.id, article.heroCardId))
    .where(eq(article.id, id));
  return found ?? null;
}

export async function getReadableArticle(viewer: Viewer, id: string) {
  const found = await findArticle(id);
  // Friendships arrive in slice 7; until then nobody counts as a friend.
  return found && canRead(viewer, found, false) ? found : null;
}

export async function getEditableArticle(viewer: Viewer, id: string) {
  const found = await findArticle(id);
  return found && canEdit(viewer, found) ? found : null;
}
