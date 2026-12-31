import { and, arrayContains, asc, eq, inArray, or, sql } from 'drizzle-orm';
import { db, type Transaction } from '@/db/client';
import { card, decklist, result } from '@/db/schema';
import { listIdsIn } from '@/lib/list-ids';
import { isUuid } from '@/lib/uuid';
import { getEditableArticle, type Viewer } from './access';
import type { DeckSource, HeroResult } from './deck-source';
import type { SectionView } from './sections';

export type RecordRow = {
  heroId: string;
  hero: string;
  wins: number;
  losses: number;
};

export type ListRecord = {
  listId: string;
  name: string;
  /** The name, with where the list is when another list has the same name. */
  label: string;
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

/** Newest first, so the first is the current list; the creation list is last. */
async function findLists(
  articleId: string,
  sections: Pick<SectionView, 'title' | 'content'>[],
) {
  const places = new Map<string, string>();
  for (const { title, content } of sections.toReversed()) {
    for (const id of listIdsIn(content).toReversed()) {
      if (!places.has(id)) places.set(id, title);
    }
  }
  const found = await db
    .select({
      id: decklist.id,
      name: decklist.name,
      isCreationList: decklist.isCreationList,
      resultsFetchedAt: decklist.resultsFetchedAt,
    })
    .from(decklist)
    .where(
      and(
        eq(decklist.articleId, articleId),
        or(
          eq(decklist.isCreationList, true),
          inArray(decklist.id, [...places.keys()]),
        ),
      ),
    );
  const added = [...places].flatMap(([id, place]) => {
    const list = found.find((l) => l.id === id && !l.isCreationList);
    return list ? [{ ...list, place }] : [];
  });
  const creationList = found.find((list) => list.isCreationList)!;
  return [...added, { ...creationList, place: 'first list' }];
}

export async function getRecords(
  article: { id: string; format: string },
  sections: Pick<SectionView, 'title' | 'content'>[],
): Promise<ListRecord[]> {
  const lists = await findLists(article.id, sections);
  const games = await db
    .select({
      listId: result.decklistId,
      heroId: result.opponentHeroCardId,
      wins: result.wins,
      losses: result.losses,
    })
    .from(result)
    .where(
      inArray(
        result.decklistId,
        lists.map((list) => list.id),
      ),
    );
  const heroes = await db
    .select({
      id: card.id,
      name: card.name,
      isLegal: sql<boolean>`${arrayContains(card.legalFormats, [article.format])}`,
    })
    .from(card)
    .where(
      and(
        eq(card.isHero, true),
        or(
          arrayContains(card.legalFormats, [article.format]),
          inArray(
            card.id,
            games.map((game) => game.heroId),
          ),
        ),
      ),
    )
    .orderBy(asc(card.name));

  return lists.map((list) => {
    const isNameShared = lists.some(
      (other) => other !== list && other.name === list.name,
    );
    const played = new Map(
      games
        .filter((game) => game.listId === list.id)
        .map((game) => [game.heroId, game]),
    );
    const rows = heroes
      .map(({ id, name, isLegal }) => {
        const { wins, losses } = played.get(id) ?? { wins: 0, losses: 0 };
        return { heroId: id, hero: name, wins, losses, isLegal };
      })
      .filter((row) => row.isLegal || row.wins + row.losses > 0)
      .sort((a, b) => b.wins + b.losses - (a.wins + a.losses))
      .map(({ heroId, hero, wins, losses }) => ({
        heroId,
        hero,
        wins,
        losses,
      }));
    return {
      listId: list.id,
      name: list.name,
      label: isNameShared ? `${list.name} · ${list.place}` : list.name,
      isFetched: list.resultsFetchedAt !== null,
      rows,
    };
  });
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
