import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { db } from '@/db/client';
import { card, decklist, result } from '@/db/schema';
import { makeArticle, makeList, makeUser, resetDb } from '@/test/db';
import type { DeckSource } from './deck-source';
import { addDecklist, forReader, listDecklists } from './decklists';
import type { Block } from './section-content';

const url = 'https://fabrary.net/decks/B';
const viserai = 'Viserai, Rune Blood';

function sourceWith({ hero = viserai, hasResults = true } = {}) {
  return {
    getDeck: vi.fn(async () => ({
      ok: true as const,
      deck: {
        deckId: 'B',
        name: 'Aggro v2',
        hero,
        format: 'Classic Constructed',
        cards: [{ name: 'Mauvrion Skies', color: 'Red', quantity: 3 } as const],
      },
    })),
    getResults: vi.fn<DeckSource['getResults']>(async () =>
      hasResults
        ? { ok: true, results: [{ opponentHero: viserai, wins: 5, losses: 0 }] }
        : { ok: false },
    ),
  };
}

beforeEach(resetDb);

describe('addDecklist', () => {
  test('stores the deck and its results, and gives what to show', async () => {
    const { owner, article } = await makeArticle({ visibility: 'public' });
    await db.insert(card).values({
      id: 'skies',
      name: 'Mauvrion Skies',
      pitch: 1,
      types: ['Action'],
      isHero: false,
      legalFormats: [],
      livingLegendFormats: [],
    });

    const added = await addDecklist(
      owner,
      article.id,
      ` ${url} `,
      sourceWith(),
    );
    const list = added.ok ? added.list : null;
    expect(list).toEqual({
      id: expect.any(String),
      name: 'Aggro v2',
      url,
      groups: [
        {
          title: 'Red',
          cards: [{ name: 'Mauvrion Skies', quantity: 3, cardId: 'skies' }],
        },
      ],
    });
    expect(await db.select().from(decklist)).toMatchObject([
      { id: list!.id, isCreationList: false, sourceDeckId: 'B' },
    ]);
    expect(await db.select().from(result)).toMatchObject([
      { decklistId: list!.id, wins: 5, losses: 0 },
    ]);
  });

  test('adds a deck whose results cannot be read', async () => {
    const { owner, article } = await makeArticle({ visibility: 'public' });
    const source = sourceWith({ hasResults: false });
    const added = await addDecklist(owner, article.id, url, source);
    expect(added).toMatchObject({ ok: true });
    const [saved] = await db.select().from(decklist);
    expect(saved.resultsFetchedAt).toBeNull();
  });

  test('stores nothing when the deck cannot be read', async () => {
    const { owner, article } = await makeArticle({ visibility: 'public' });
    const unreadable: DeckSource = {
      ...sourceWith(),
      getDeck: async () => ({ ok: false }),
    };
    const unknownHero = sourceWith({ hero: 'Nobody' });
    expect(await addDecklist(owner, article.id, url, unreadable)).toEqual({
      ok: false,
      reason: 'unreadable',
    });
    expect(await addDecklist(owner, article.id, url, unknownHero)).toEqual({
      ok: false,
      reason: 'unreadable',
    });
    expect(await db.$count(decklist)).toBe(0);
  });

  test('is only for the owner', async () => {
    const { article, owner } = await makeArticle({ visibility: 'public' });
    const source = sourceWith();
    const stranger = await makeUser();
    expect(await addDecklist(stranger, article.id, url, source)).toEqual({
      ok: false,
      reason: 'not-allowed',
    });
    expect(await addDecklist(null, article.id, url, source)).toEqual({
      ok: false,
      reason: 'not-allowed',
    });
    expect(await addDecklist(owner, randomUUID(), url, source)).toEqual({
      ok: false,
      reason: 'not-allowed',
    });
    expect(source.getDeck).not.toHaveBeenCalled();
    expect(await db.$count(decklist)).toBe(0);
  });
});

test('listDecklists gives the lists of one article', async () => {
  const mine = await makeArticle({ visibility: 'public' });
  const other = await makeArticle({ visibility: 'public', hero: 'Azalea' });
  const list = await makeList(mine.article.id, mine.hero.id);
  await makeList(other.article.id, other.hero.id);
  expect(await listDecklists(mine.article.id)).toEqual([
    { id: list.id, name: list.name, url: list.sourceUrl, groups: [] },
  ]);
});

test('forReader leaves out every trace of a list the article does not show', () => {
  const [shownId, removedId, foreignId] = [1, 2, 3].map(() => randomUUID());
  const list = (id: string) => ({
    id,
    name: id,
    url: `${url}-${id}`,
    groups: [],
  });
  const block = (listId: string, children: Block[] = []) => ({
    id: `block-${listId}`,
    type: 'decklist',
    props: { listId, url: `${url}-${listId}` },
    children,
  });
  const text = { type: 'paragraph', props: {}, content: 'Hello' };
  const sections = [
    { title: 'Week 1', content: [text, block(shownId, [block(foreignId)])] },
  ];

  const view = forReader(sections, [list(shownId), list(removedId)]);
  expect(view.lists).toEqual([list(shownId)]);
  expect(view.sections).toMatchObject([
    { title: 'Week 1', content: [text, { props: { listId: shownId } }] },
  ]);
  expect(JSON.stringify(view)).not.toContain(removedId);
  expect(JSON.stringify(view.sections)).not.toContain(`${url}-${foreignId}`);
  expect(JSON.stringify(view.sections)).not.toContain(
    `"listId":"${foreignId}"`,
  );
});
