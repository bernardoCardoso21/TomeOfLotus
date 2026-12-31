import { asc, eq, inArray } from 'drizzle-orm';
import { db, type Transaction } from '@/db/client';
import { card, decklist } from '@/db/schema';
import { groupCards, type DeckGroup } from '@/lib/deck-groups';
import { listIdsIn } from '@/lib/list-ids';
import { getEditableArticle, type Viewer } from './access';
import { findHero } from './cards';
import type { Deck, DeckSource, ResultsResult } from './deck-source';
import { saveResults } from './record';
import type { Block } from './section-content';

export type DecklistView = {
  id: string;
  name: string;
  url: string;
  groups: DeckGroup[];
};

export type AddDecklistResult =
  | { ok: true; list: DecklistView }
  | { ok: false; reason: 'unreadable' | 'not-allowed' };

export type ReadDeck = {
  url: string;
  deck: Deck;
  heroId: string;
  results: ResultsResult;
};

/** Null when the deck cannot be read. Missing results do not count as that. */
export async function readDeck(
  url: string,
  source: DeckSource,
): Promise<ReadDeck | null> {
  const found = await source.getDeck(url);
  const hero = found.ok ? await findHero(found.deck.hero) : null;
  if (!found.ok || !hero) return null;
  return {
    url: url.trim(),
    deck: found.deck,
    heroId: hero.id,
    results: await source.getResults(found.deck.deckId),
  };
}

export async function insertList(
  tx: Transaction,
  articleId: string,
  { url, deck, heroId, results }: ReadDeck,
  isCreationList: boolean,
): Promise<string> {
  const [list] = await tx
    .insert(decklist)
    .values({
      articleId,
      isCreationList,
      sourceUrl: url,
      sourceDeckId: deck.deckId,
      name: deck.name,
      heroCardId: heroId,
      format: deck.format,
      cards: deck.cards,
    })
    .returning({ id: decklist.id });
  // Without them the list still shows, and its owner can refresh later.
  if (results.ok) await saveResults(tx, list.id, results.results);
  return list.id;
}

async function toViews(
  lists: (typeof decklist.$inferSelect)[],
): Promise<DecklistView[]> {
  const names = new Set(lists.flatMap((l) => l.cards.map((c) => c.name)));
  const known = await db
    .select({
      id: card.id,
      name: card.name,
      pitch: card.pitch,
      types: card.types,
    })
    .from(card)
    .where(inArray(card.name, [...names]))
    .orderBy(asc(card.pitch), asc(card.id));
  return lists.map((list) => ({
    id: list.id,
    name: list.name,
    url: list.sourceUrl,
    groups: groupCards(list.cards, known),
  }));
}

/**
 * The list belongs to the article at once, but shows up in it only when a
 * decklist block names it.
 */
export async function addDecklist(
  viewer: Viewer,
  articleId: string,
  url: string,
  source: DeckSource,
): Promise<AddDecklistResult> {
  if (!(await getEditableArticle(viewer, articleId)))
    return { ok: false, reason: 'not-allowed' };
  const read = await readDeck(url, source);
  if (!read) return { ok: false, reason: 'unreadable' };
  const id = await db.transaction((tx) =>
    insertList(tx, articleId, read, false),
  );
  const [list] = await toViews(
    await db.select().from(decklist).where(eq(decklist.id, id)),
  );
  return { ok: true, list };
}

/** Also lists that no block names any more, so only the owner may be sent all. */
export async function listDecklists(
  articleId: string,
): Promise<DecklistView[]> {
  return toViews(
    await db.select().from(decklist).where(eq(decklist.articleId, articleId)),
  );
}

function withoutHiddenLists(content: Block[], shownIds: Set<string>): Block[] {
  return content.map((block) => {
    const { listId } = (block.props ?? {}) as { listId?: string };
    const isHidden = block.type === 'decklist' && !shownIds.has(listId ?? '');
    return {
      ...block,
      ...(isHidden && { props: {} }),
      ...(Array.isArray(block.children) && {
        children: withoutHiddenLists(block.children, shownIds),
      }),
    };
  });
}

/**
 * A removed list, or a block copied from a private article, must not reach
 * readers even in the page's data.
 */
export function forReader<S extends { content: Block[] }>(
  sections: S[],
  allLists: DecklistView[],
): { sections: S[]; lists: DecklistView[] } {
  const named = new Set(sections.flatMap((s) => listIdsIn(s.content)));
  const lists = allLists.filter((list) => named.has(list.id));
  const shownIds = new Set(lists.map((list) => list.id));
  return {
    lists,
    sections: sections.map((s) => ({
      ...s,
      content: withoutHiddenLists(s.content, shownIds),
    })),
  };
}
