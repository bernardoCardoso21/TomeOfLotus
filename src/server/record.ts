import {
  and,
  arrayContains,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  or,
  sql,
} from 'drizzle-orm';
import { db } from '@/db/client';
import { card, decklist, result } from '@/db/schema';
import { isUuid } from '@/lib/uuid';
import { getEditableArticle, type Viewer } from './access';
import type { DeckSource, HeroResult } from './deck-source';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type RecordRow = {
  heroId: string;
  hero: string;
  wins: number;
  losses: number;
};

export type RecordView = {
  listId: string;
  listName: string;
  isFetched: boolean;
  rows: RecordRow[];
};

export async function saveResults(
  tx: Transaction,
  listId: string,
  results: HeroResult[],
): Promise<void> {
  // First, so that its row lock makes a second refresh wait for this one.
  await tx
    .update(decklist)
    .set({ resultsFetchedAt: new Date() })
    .where(eq(decklist.id, listId));
  await tx.delete(result).where(eq(result.decklistId, listId));

  const totals = new Map<string, { wins: number; losses: number }>();
  for (const { opponentHero, wins, losses } of results) {
    const total = totals.get(opponentHero) ?? { wins: 0, losses: 0 };
    totals.set(opponentHero, {
      wins: total.wins + wins,
      losses: total.losses + losses,
    });
  }
  const heroes = await tx
    .select({ id: card.id, name: card.name })
    .from(card)
    .where(and(eq(card.isHero, true), inArray(card.name, [...totals.keys()])));
  const known = new Set(heroes.map((hero) => hero.name));
  const unknown = [...totals.keys()].filter((name) => !known.has(name));
  if (unknown.length > 0) {
    console.warn('Results left out: heroes not in the card data', unknown);
  }
  if (heroes.length === 0) return;
  await tx.insert(result).values(
    heroes.map((hero) => ({
      decklistId: listId,
      opponentHeroCardId: hero.id,
      ...totals.get(hero.name)!,
    })),
  );
}

export async function getRecord(article: {
  id: string;
  format: string;
}): Promise<RecordView> {
  const [list] = await db
    .select({
      id: decklist.id,
      name: decklist.name,
      resultsFetchedAt: decklist.resultsFetchedAt,
    })
    .from(decklist)
    .where(and(eq(decklist.articleId, article.id), isNull(decklist.sectionId)));

  const wins = sql<number>`coalesce(${result.wins}, 0)`;
  const losses = sql<number>`coalesce(${result.losses}, 0)`;
  const rows = await db
    .select({ heroId: card.id, hero: card.name, wins, losses })
    .from(card)
    .leftJoin(
      result,
      and(
        eq(result.opponentHeroCardId, card.id),
        eq(result.decklistId, list.id),
      ),
    )
    .where(
      and(
        eq(card.isHero, true),
        or(
          arrayContains(card.legalFormats, [article.format]),
          sql`${wins} + ${losses} > 0`,
        ),
      ),
    )
    .orderBy(desc(sql`${wins} + ${losses}`), asc(card.name));

  return {
    listId: list.id,
    listName: list.name,
    isFetched: list.resultsFetchedAt !== null,
    rows,
  };
}

/** False when the results are as they were: not the owner's list, or not readable. */
export async function refreshResults(
  viewer: Viewer,
  listId: string,
  source: DeckSource,
): Promise<boolean> {
  if (!isUuid(listId)) return false;
  const [list] = await db
    .select({
      articleId: decklist.articleId,
      sourceDeckId: decklist.sourceDeckId,
    })
    .from(decklist)
    .where(eq(decklist.id, listId));
  if (!list || !(await getEditableArticle(viewer, list.articleId)))
    return false;

  const fetched = await source.getResults(list.sourceDeckId);
  if (!fetched.ok) return false;
  await db.transaction((tx) => saveResults(tx, listId, fetched.results));
  return true;
}
