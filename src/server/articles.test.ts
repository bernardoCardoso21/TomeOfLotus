import { beforeEach, describe, expect, test } from 'vitest';
import { db } from '@/db/client';
import { article, decklist } from '@/db/schema';
import { makeHero, makeUser, resetDb } from '@/test/db';
import { createArticle, listMyArticles } from './articles';
import type { Deck, DeckSource } from './deck-source';
import { getRecords } from './record';

const deck: Deck = {
  deckId: 'A',
  name: 'Arcane Midrange',
  hero: 'Viserai, Rune Blood',
  format: 'Classic Constructed',
  cards: [{ name: 'Mauvrion Skies', color: 'Red', quantity: 3 }],
};
const results = [{ opponentHero: 'Viserai, Rune Blood', wins: 3, losses: 1 }];
const working: DeckSource = {
  getDeck: async () => ({ ok: true, deck }),
  getResults: async () => ({ ok: true, results }),
};
const failing: DeckSource = {
  getDeck: async () => ({ ok: false }),
  getResults: async () => ({ ok: false }),
};
const input = {
  url: 'https://fabrary.net/decks/A',
  title: 'My journal',
  visibility: 'private',
} as const;

beforeEach(resetDb);

async function expectNothingSaved() {
  expect(await db.$count(article)).toBe(0);
  expect(await db.$count(decklist)).toBe(0);
}

describe('createArticle', () => {
  test('saves the article with the hero and format of the deck', async () => {
    const owner = await makeUser();
    const hero = await makeHero();
    const result = await createArticle(
      owner.id,
      { ...input, title: '  My journal ' },
      working,
    );

    const [saved] = await db.select().from(article);
    expect(result).toEqual({ ok: true, id: saved.id });
    expect(saved).toMatchObject({
      ownerId: owner.id,
      title: 'My journal',
      visibility: 'private',
      heroCardId: hero.id,
      format: 'Classic Constructed',
    });
  });

  test('saves the deck as the first list', async () => {
    const owner = await makeUser();
    await makeHero();
    await createArticle(owner.id, input, working);

    expect(await db.select().from(decklist)).toMatchObject([
      {
        isCreationList: true,
        sourceUrl: input.url,
        sourceDeckId: 'A',
        name: 'Arcane Midrange',
        cards: deck.cards,
      },
    ]);
  });

  test('saves the results of the deck', async () => {
    const owner = await makeUser();
    await makeHero();
    await createArticle(owner.id, input, working);

    const [saved] = await db.select().from(article);
    expect((await getRecords(saved, []))[0]).toMatchObject({
      isFetched: true,
      rows: [{ hero: 'Viserai, Rune Blood', wins: 3, losses: 1 }],
    });
  });

  test('results that cannot be read do not stop the article', async () => {
    const owner = await makeUser();
    await makeHero();
    const result = await createArticle(owner.id, input, {
      ...working,
      getResults: failing.getResults,
    });

    expect(result).toMatchObject({ ok: true });
    const [saved] = await db.select().from(article);
    expect((await getRecords(saved, []))[0]).toMatchObject({
      isFetched: false,
      rows: [{ wins: 0, losses: 0 }],
    });
  });

  test('a deck that cannot be read saves nothing', async () => {
    const owner = await makeUser();
    await makeHero();
    const result = await createArticle(owner.id, input, failing);
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining('could not be read'),
    });
    await expectNothingSaved();
  });

  test('a deck with an unknown hero saves nothing', async () => {
    const owner = await makeUser();
    const result = await createArticle(owner.id, input, working);
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining('could not be read'),
    });
    await expectNothingSaved();
  });

  test('a blank title saves nothing', async () => {
    const owner = await makeUser();
    await makeHero();
    const result = await createArticle(
      owner.id,
      { ...input, title: '   ' },
      working,
    );
    expect(result).toEqual({ ok: false, error: 'Enter a title' });
    await expectNothingSaved();
  });
});

test('listMyArticles lists every visibility, and only my own', async () => {
  const me = await makeUser();
  const other = await makeUser();
  await makeHero();
  for (const visibility of ['public', 'private', 'friends'] as const) {
    await createArticle(
      me.id,
      { ...input, title: visibility, visibility },
      working,
    );
  }
  await createArticle(other.id, { ...input, title: 'theirs' }, working);

  const titles = (await listMyArticles(me.id)).map((a) => a.title);
  expect(titles.sort()).toEqual(['friends', 'private', 'public']);
});
