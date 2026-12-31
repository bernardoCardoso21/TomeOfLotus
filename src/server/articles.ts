import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, decklist, visibility } from '@/db/schema';
import { findHero } from './cards';
import type { DeckSource } from './deck-source';
import { saveResults } from './record';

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

  const result = await source.getDeck(input.url);
  const hero = result.ok ? await findHero(result.deck.hero) : null;
  if (!result.ok || !hero) {
    return {
      ok: false,
      error: 'That deck could not be read. Check the Fabrary URL.',
    };
  }

  const { deck } = result;
  const fetched = await source.getResults(deck.deckId);
  const id = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(article)
      .values({
        ownerId,
        title,
        visibility: input.visibility,
        heroCardId: hero.id,
        format: deck.format,
      })
      .returning({ id: article.id });
    const [list] = await tx
      .insert(decklist)
      .values({
        articleId: created.id,
        sourceUrl: input.url.trim(),
        sourceDeckId: deck.deckId,
        name: deck.name,
        heroCardId: hero.id,
        format: deck.format,
        cards: deck.cards,
      })
      .returning({ id: decklist.id });
    // Without them the article still opens, and its owner can refresh later.
    if (fetched.ok) await saveResults(tx, list.id, fetched.results);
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
