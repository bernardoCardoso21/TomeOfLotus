import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { db } from '@/db/client';
import { article, card, decklist, image, result, section } from '@/db/schema';
import {
  makeArticle,
  makeFriends,
  makeHero,
  makeList,
  makeUser,
  memoryStorage,
  resetDb,
} from '@/test/db';
import {
  createArticle,
  deleteArticle,
  listMyArticles,
  updateArticle,
} from './articles';
import type { Deck, DeckSource } from './deck-source';
import { readImage, saveImage } from './images';
import { getRecords } from './record';
import { addSection, saveSection } from './sections';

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
const chosen = {
  url: 'https://fabrary.net/decks/A',
  title: 'My journal',
  visibility: 'private',
  format: 'Classic Constructed',
} as const;

beforeEach(resetDb);

async function expectNothingSaved() {
  expect(await db.$count(article)).toBe(0);
  expect(await db.$count(decklist)).toBe(0);
}

async function setupHero(name?: string) {
  const hero = await makeHero(name);
  return { hero, input: { ...chosen, heroId: hero.id } };
}

describe('createArticle', () => {
  test('saves the article with the chosen hero and format', async () => {
    const owner = await makeUser();
    const { hero, input } = await setupHero();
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
    const { input } = await setupHero();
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
    const { input } = await setupHero();
    await createArticle(owner.id, input, working);

    const [saved] = await db.select().from(article);
    expect((await getRecords(saved, []))[0]).toMatchObject({
      isFetched: true,
      rows: [{ hero: 'Viserai, Rune Blood', wins: 3, losses: 1 }],
    });
  });

  test('results that cannot be read do not stop the article', async () => {
    const owner = await makeUser();
    const { input } = await setupHero();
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
    const { input } = await setupHero();
    const result = await createArticle(owner.id, input, failing);
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining('could not be read'),
    });
    await expectNothingSaved();
  });

  test('a deck with an unknown hero saves nothing', async () => {
    const owner = await makeUser();
    const { input } = await setupHero('Viserai, the Forsaken');
    const result = await createArticle(owner.id, input, working);
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining('could not be read'),
    });
    await expectNothingSaved();
  });

  test('a blank title saves nothing', async () => {
    const owner = await makeUser();
    const { input } = await setupHero();
    const result = await createArticle(
      owner.id,
      { ...input, title: '   ' },
      working,
    );
    expect(result).toEqual({ ok: false, error: 'Enter a title' });
    await expectNothingSaved();
  });

  test('a title that could not be saved again later saves nothing', async () => {
    const owner = await makeUser();
    const { input } = await setupHero();
    const result = await createArticle(
      owner.id,
      { ...input, title: 'x'.repeat(201) },
      working,
    );
    expect(result).toEqual({
      ok: false,
      error: 'Enter a title of at most 200 characters',
    });
    await expectNothingSaved();
  });

  test('a blank deck address saves the article and no list', async () => {
    const owner = await makeUser();
    const { hero, input } = await setupHero();
    const source = { getDeck: vi.fn(), getResults: vi.fn() };
    const result = await createArticle(
      owner.id,
      { ...input, url: '  ' },
      source,
    );

    expect(result).toMatchObject({ ok: true });
    expect(await db.select().from(article)).toMatchObject([
      { heroCardId: hero.id, format: 'Classic Constructed' },
    ]);
    expect(await db.$count(decklist)).toBe(0);
    expect(source.getDeck).not.toHaveBeenCalled();
    expect(source.getResults).not.toHaveBeenCalled();
  });

  test.each([
    [
      'retired from the format',
      {
        legalFormats: ['Living Legend'],
        livingLegendFormats: ['Classic Constructed'],
      },
      {},
    ],
    ['an unknown card', {}, { heroId: 'unknown' }],
    ['in an unknown format', {}, { format: 'Draft' }],
  ])('a hero who is %s saves nothing', async (_, legality, change) => {
    const owner = await makeUser();
    const hero = await makeHero('Viserai, Rune Blood', legality);
    const result = await createArticle(
      owner.id,
      { ...chosen, heroId: hero.id, ...change },
      working,
    );
    expect(result).toEqual({
      ok: false,
      error: 'Choose a format and a hero who is legal in it.',
    });
    await expectNothingSaved();
  });

  test('a card that is not a hero saves nothing', async () => {
    const owner = await makeUser();
    const { hero, input } = await setupHero();
    await db.update(card).set({ isHero: false }).where(eq(card.id, hero.id));
    expect(await createArticle(owner.id, input, working)).toEqual({
      ok: false,
      error: 'Choose a format and a hero who is legal in it.',
    });
    await expectNothingSaved();
  });

  test.each([
    [
      'another hero',
      { hero: 'Kano', format: 'Silver Age' },
      'That deck is for Kano in Silver Age, not Viserai, the Forsaken in Classic Constructed.',
    ],
    [
      'another format',
      { hero: 'Viserai, the Forsaken', format: 'Blitz' },
      'That deck is for Viserai, the Forsaken in Blitz, not Viserai, the Forsaken in Classic Constructed.',
    ],
  ])('a deck for %s saves nothing', async (_, theirs, error) => {
    const owner = await makeUser();
    const { input } = await setupHero('Viserai, the Forsaken');
    await makeHero('Kano', { legalFormats: ['Silver Age'] });
    const source = {
      ...working,
      getDeck: async () => ({
        ok: true as const,
        deck: { ...deck, ...theirs },
      }),
    };
    expect(await createArticle(owner.id, input, source)).toEqual({
      ok: false,
      error,
    });
    await expectNothingSaved();
  });
});

test('listMyArticles lists every visibility, and only my own', async () => {
  const me = await makeUser();
  const other = await makeUser();
  const { input } = await setupHero();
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

describe('updateArticle', () => {
  async function saved(id: string) {
    const [found] = await db.select().from(article).where(eq(article.id, id));
    return found;
  }

  test('changes only what it is given, and marks the article as updated', async () => {
    const { owner, article: before } = await makeArticle({
      visibility: 'public',
    });
    await db.update(article).set({ updatedAt: new Date(0) });

    expect(
      await updateArticle(owner, before.id, { visibility: 'private' }),
    ).toMatchObject({ status: 'saved' });
    const hidden = await saved(before.id);
    expect(hidden).toMatchObject({
      title: before.title,
      visibility: 'private',
    });
    expect(hidden.updatedAt.getTime()).toBeGreaterThan(0);

    expect(
      await updateArticle(owner, before.id, { title: ' New ' }),
    ).toMatchObject({ status: 'saved' });
    expect(await saved(before.id)).toMatchObject({
      title: 'New',
      visibility: 'private',
    });
  });

  test.each(['  ', 'x'.repeat(201)])(
    'refuses a blank or too long title',
    async (title) => {
      const { owner, article: before } = await makeArticle({
        visibility: 'public',
      });
      expect(
        await updateArticle(owner, before.id, { title, visibility: 'private' }),
      ).toEqual({ status: 'invalid' });
      expect(await saved(before.id)).toEqual(before);
    },
  );

  test('saves the side of a hero with a back', async () => {
    const {
      owner,
      hero,
      article: before,
    } = await makeArticle({
      visibility: 'public',
    });
    expect(before.heroSide).toBe('front');
    await db.update(card).set({ hasBack: true }).where(eq(card.id, hero.id));

    for (const heroSide of ['back', 'front'] as const) {
      expect(await updateArticle(owner, before.id, { heroSide })).toMatchObject(
        { status: 'saved' },
      );
      expect(await saved(before.id)).toMatchObject({
        title: before.title,
        heroSide,
      });
    }
    expect(
      await updateArticle(await makeUser(), before.id, { heroSide: 'back' }),
    ).toEqual({ status: 'not-found' });
    expect((await saved(before.id)).heroSide).toBe('front');
  });

  test.each([
    ['another side', 'left', true],
    ['the back of a hero without one', 'back', false],
  ])('refuses %s', async (_, side, hasBack) => {
    const {
      owner,
      hero,
      article: before,
    } = await makeArticle({
      visibility: 'public',
    });
    await db.update(card).set({ hasBack }).where(eq(card.id, hero.id));
    expect(
      await updateArticle(owner, before.id, { heroSide: side as 'back' }),
    ).toEqual({ status: 'invalid' });
    expect(await saved(before.id)).toEqual(before);
  });

  test('refuses anyone but the owner, without saying why', async () => {
    const { owner, article: before } = await makeArticle({
      visibility: 'public',
    });
    const patch = { title: 'Hacked' };
    for (const viewer of [await makeUser(), null])
      expect(await updateArticle(viewer, before.id, patch)).toEqual({
        status: 'not-found',
      });
    for (const id of [randomUUID(), 'not-a-uuid'])
      expect(await updateArticle(owner, id, patch)).toEqual({
        status: 'not-found',
      });
    expect(await saved(before.id)).toEqual(before);
  });
});

describe('deleteArticle', () => {
  const now = new Date(2026, 11, 31, 12);
  const png = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');

  async function setup() {
    const made = await makeArticle({ visibility: 'public' });
    const storage = memoryStorage();
    const upload = async () => {
      const uploaded = await saveImage(
        made.owner,
        made.article.id,
        png,
        storage,
      );
      if (!uploaded.ok) throw new Error(uploaded.reason);
      return uploaded.id;
    };
    const show = async (articleId: string, imageId: string) => {
      const added = await addSection(made.owner, articleId, 'Week 1', now);
      await saveSection(made.owner, added!.id, {
        content: [{ type: 'image', props: { url: `/images/${imageId}` } }],
        version: 1,
        writer: 'tab-1',
      });
    };
    return { ...made, storage, upload, show };
  }

  test('removes the article with everything in it, and no other', async () => {
    const {
      owner,
      hero,
      article: doomed,
      storage,
      upload,
      show,
    } = await setup();
    const other = await makeArticle({ visibility: 'public' });
    await show(doomed.id, await upload());
    const list = await makeList(doomed.id, hero.id);
    await db.insert(result).values({
      decklistId: list.id,
      opponentHeroCardId: hero.id,
      wins: 1,
      losses: 0,
    });

    expect(await deleteArticle(owner, doomed.id, storage)).toBe(true);
    expect(await db.select().from(article)).toEqual([other.article]);
    for (const table of [section, decklist, result, image])
      expect(await db.$count(table)).toBe(0);
    expect(storage.files.size).toBe(0);
  });

  test('refuses anyone but the owner, and an unknown article', async () => {
    const { owner, article: kept, storage, upload } = await setup();
    await upload();
    for (const viewer of [await makeUser(), null])
      expect(await deleteArticle(viewer, kept.id, storage)).toBe(false);
    for (const id of [randomUUID(), 'not-a-uuid'])
      expect(await deleteArticle(owner, id, storage)).toBe(false);
    expect(await db.$count(article)).toBe(1);
    expect(storage.files.size).toBe(1);
  });

  test('an image that another article shows moves there', async () => {
    const { owner, article: doomed, storage, upload, show } = await setup();
    const [other] = await db
      .insert(article)
      .values({ ...doomed, id: undefined })
      .returning();
    const shared = await upload();
    await show(doomed.id, shared);
    await show(other.id, shared);
    const own = await upload();
    await show(doomed.id, own);

    await deleteArticle(owner, doomed.id, storage);
    expect([...storage.files.keys()]).toEqual([shared]);
    expect(await readImage(null, shared, storage)).not.toBeNull();
  });

  test.each([
    ['public', 'private'],
    ['private', 'public'],
    ['friends', 'public'],
    ['public', 'friends'],
  ] as const)(
    'an image that a %s and a %s article show stays readable for everyone',
    async (...visibilities) => {
      const { owner, article: doomed, storage, upload, show } = await setup();
      const shared = await upload();
      for (const visibility of visibilities) {
        const [other] = await db
          .insert(article)
          .values({ ...doomed, id: undefined, visibility })
          .returning();
        await show(other.id, shared);
      }
      await deleteArticle(owner, doomed.id, storage);
      expect(await readImage(null, shared, storage)).not.toBeNull();
    },
  );

  test.each([
    ['friends', 'private'],
    ['private', 'friends'],
  ] as const)(
    'an image that a %s and a %s article show stays readable for friends',
    async (...visibilities) => {
      const { owner, article: doomed, storage, upload, show } = await setup();
      const friend = await makeUser();
      await makeFriends(owner, friend);
      const shared = await upload();
      for (const visibility of visibilities) {
        const [other] = await db
          .insert(article)
          .values({ ...doomed, id: undefined, visibility })
          .returning();
        await show(other.id, shared);
      }
      await deleteArticle(owner, doomed.id, storage);
      expect(await readImage(friend, shared, storage)).not.toBeNull();
    },
  );

  test('a file that cannot be removed does not fail the deletion', async () => {
    const { owner, article: doomed, storage, upload } = await setup();
    await upload();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = {
      ...storage,
      delete: async () => {
        throw new Error('disk');
      },
    };
    expect(await deleteArticle(owner, doomed.id, broken)).toBe(true);
    expect(await db.$count(article)).toBe(0);
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });
});
