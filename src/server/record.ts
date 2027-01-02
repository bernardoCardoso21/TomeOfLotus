import {
  and,
  arrayContains,
  asc,
  eq,
  inArray,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import { db, type Transaction } from '@/db/client';
import { card, decklist, result, section } from '@/db/schema';
import { notPlayable } from '@/lib/left-out-heroes';
import { listIdsIn } from '@/lib/list-ids';
import { isUuid } from '@/lib/uuid';
import { getEditableArticle, type Viewer } from './access';
import type { DeckSource, HeroResult } from './deck-source';
import type { Block } from './section-content';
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

type SectionContent = Pick<SectionView, 'title' | 'content'>;

/** Where each list is, newest first. */
function placesOf(sections: SectionContent[]): Map<string, string> {
  const places = new Map<string, string>();
  for (const { title, content } of sections.toReversed()) {
    for (const id of listIdsIn(content).toReversed()) {
      if (!places.has(id)) places.set(id, title);
    }
  }
  return places;
}

/** Newest first, so the first is the current list; the creation list is last. */
function orderLists<L extends { id: string; isCreationList: boolean }>(
  lists: L[],
  places: Map<string, string>,
): (L & { place: string })[] {
  const added = [...places].flatMap(([id, place]) => {
    const list = lists.find((l) => l.id === id && !l.isCreationList);
    return list ? [{ ...list, place }] : [];
  });
  const creationList = lists.find((list) => list.isCreationList);
  return creationList
    ? [...added, { ...creationList, place: 'first list' }]
    : added;
}

async function findLists(articleId: string, sections: SectionContent[]) {
  const places = placesOf(sections);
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
  return orderLists(found, places);
}

/** Per article; null when the results of its current list were never fetched. */
export async function getCurrentTotals(
  articleIds: string[],
): Promise<Map<string, { wins: number; losses: number } | null>> {
  const lists = await db
    .select({
      id: decklist.id,
      articleId: decklist.articleId,
      isCreationList: decklist.isCreationList,
      resultsFetchedAt: decklist.resultsFetchedAt,
      wins: sql<number>`coalesce(sum(${result.wins}), 0)::int`,
      losses: sql<number>`coalesce(sum(${result.losses}), 0)::int`,
    })
    .from(decklist)
    .leftJoin(result, eq(result.decklistId, decklist.id))
    .where(inArray(decklist.articleId, articleIds))
    .groupBy(decklist.id);
  const sections = await db
    .select({
      articleId: section.articleId,
      title: section.title,
      content: sql<Block[]>`${section.content}`,
    })
    .from(section)
    .where(
      and(
        inArray(section.articleId, articleIds),
        // Most sections have no list, and their text need not be loaded.
        sql`jsonb_path_exists(${section.content}, '$.** ? (@.type == "decklist")')`,
      ),
    )
    .orderBy(asc(section.position), asc(section.id));

  const listsOf = Map.groupBy(lists, (list) => list.articleId);
  const sectionsOf = Map.groupBy(sections, (s) => s.articleId);
  return new Map(
    [...listsOf].map(([articleId, own]) => {
      const places = placesOf(sectionsOf.get(articleId) ?? []);
      const [current] = orderLists(own, places);
      return [
        articleId,
        current?.resultsFetchedAt
          ? { wins: current.wins, losses: current.losses }
          : null,
      ];
    }),
  );
}

export async function getRecords(
  article: { id: string; format: string },
  sections: SectionContent[],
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
  const isOpponent = and(
    arrayContains(card.legalFormats, [article.format]),
    notInArray(card.name, [...notPlayable]),
  );
  const heroes = await db
    .select({
      id: card.id,
      name: card.name,
      isLegal: sql<boolean>`${isOpponent}`,
    })
    .from(card)
    .where(
      and(
        eq(card.isHero, true),
        or(
          isOpponent,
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
