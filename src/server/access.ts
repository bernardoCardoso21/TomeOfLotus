import { and, eq, exists, or, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, card, friendship } from '@/db/schema';
import { isUuid } from '@/lib/uuid';
import type { Visibility } from './articles';
import type { CardSide } from './cards';
import { friendshipWith, getFriendState } from './friends';

export type Viewer = { id: string } | null;

type ArticleAccess = { ownerId: string; visibility: Visibility };

export type ArticleView = ArticleAccess & {
  id: string;
  title: string;
  format: string;
  hero: { cardId: string; name: string; hasBack: boolean; side: CardSide };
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

/** `canRead` for lists. */
export function readableBy(viewer: Viewer): SQL {
  const isPublic = eq(article.visibility, 'public');
  if (!viewer) return isPublic;
  const isFriend = exists(
    db
      .select({ id: friendship.id })
      .from(friendship)
      .where(friendshipWith(viewer.id, article.ownerId)),
  );
  return or(
    eq(article.ownerId, viewer.id),
    isPublic,
    and(eq(article.visibility, 'friends'), isFriend),
  )!;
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
      hero: {
        cardId: card.id,
        name: card.name,
        hasBack: card.hasBack,
        side: article.heroSide,
      },
      settingsUpdatedAt: article.settingsUpdatedAt,
    })
    .from(article)
    .innerJoin(card, eq(card.id, article.heroCardId))
    .where(eq(article.id, id));
  return found ?? null;
}

export async function getReadableArticle(viewer: Viewer, id: string) {
  const found = await findArticle(id);
  if (!found) return null;
  const isFriend =
    viewer !== null &&
    (await getFriendState(viewer.id, found.ownerId)) === 'friends';
  return canRead(viewer, found, isFriend) ? found : null;
}

export async function getEditableArticle(viewer: Viewer, id: string) {
  const found = await findArticle(id);
  return found && canEdit(viewer, found) ? found : null;
}
