import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, visibility } from '@/db/schema';
import { unreadableDeck } from '@/lib/unreadable-deck';
import { insertList, readDeck } from './decklists';
import type { DeckSource } from './deck-source';

export type Visibility = (typeof visibility.enumValues)[number];

type NewArticle = { url: string; title: string; visibility: Visibility };
type CreateResult = { ok: true; id: string } | { ok: false; error: string };

export function isVisibility(value: unknown): value is Visibility {
  return (visibility.enumValues as readonly unknown[]).includes(value);
}

export async function createArticle(
  ownerId: string,
  input: NewArticle,
  source: DeckSource,
): Promise<CreateResult> {
  const title = input.title.trim();
  if (!title) return { ok: false, error: 'Enter a title' };

  const read = await readDeck(input.url, source);
  if (!read) {
    return {
      ok: false,
      error: unreadableDeck,
    };
  }

  const id = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(article)
      .values({
        ownerId,
        title,
        visibility: input.visibility,
        heroCardId: read.heroId,
        format: read.deck.format,
      })
      .returning({ id: article.id });
    await insertList(tx, created.id, read, true);
    return created.id;
  });
  return { ok: true, id };
}

export async function listMyArticles(ownerId: string) {
  return db
    .select({
      id: article.id,
      title: article.title,
      visibility: article.visibility,
    })
    .from(article)
    .where(eq(article.ownerId, ownerId))
    .orderBy(desc(article.updatedAt));
}
