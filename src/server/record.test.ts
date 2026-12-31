import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { db } from '@/db/client';
import { article, card } from '@/db/schema';
import { makeArticle, makeHero, makeList, makeUser, resetDb } from '@/test/db';
import type { DeckSource, HeroResult } from './deck-source';
import { getRecord, refreshResults } from './record';

beforeEach(resetDb);

function sourceWith(results: HeroResult[] | null) {
  return {
    getDeck: async () => ({ ok: false }),
    getResults: vi.fn(async () =>
      results ? { ok: true, results } : { ok: false },
    ),
  } as DeckSource & { getResults: ReturnType<typeof vi.fn> };
}

async function setup() {
  const made = await makeArticle({ visibility: 'public' });
  const list = await makeList(made.article.id, made.hero.id);
  return {
    ...made,
    list,
    refresh: (results: HeroResult[] | null) =>
      refreshResults(made.owner, list.id, sourceWith(results)),
    rows: async () =>
      (await getRecord(made.article)).rows.map(
        (row) => `${row.hero} ${row.wins}-${row.losses}`,
      ),
  };
}

const viserai = 'Viserai, Rune Blood';
const bravo = 'Bravo, Showstopper';
const dorinthea = 'Dorinthea Ironsong';

describe('getRecord', () => {
  test('lists legal heroes, those with the most games first', async () => {
    const { refresh, rows } = await setup();
    for (const name of [dorinthea, bravo, 'Azalea', 'Katsu, the Wanderer'])
      await makeHero(name);
    await refresh([
      { opponentHero: bravo, wins: 1, losses: 2 },
      { opponentHero: 'Katsu, the Wanderer', wins: 3, losses: 1 },
    ]);
    expect(await rows()).toEqual([
      'Katsu, the Wanderer 3-1',
      `${bravo} 1-2`,
      'Azalea 0-0',
      `${dorinthea} 0-0`,
      `${viserai} 0-0`,
    ]);
  });

  test('lists a hero who is not legal only when there are games', async () => {
    const { refresh, rows } = await setup();
    await makeHero('Kano, Dracai of Aether', {
      legalFormats: [],
      livingLegendFormats: ['Classic Constructed'],
    });
    await makeHero('Kano', { legalFormats: ['Blitz'] });
    expect(await rows()).toEqual([`${viserai} 0-0`]);

    await refresh([
      { opponentHero: 'Kano, Dracai of Aether', wins: 0, losses: 0 },
    ]);
    expect(await rows()).toEqual([`${viserai} 0-0`]);

    await refresh([
      { opponentHero: 'Kano, Dracai of Aether', wins: 0, losses: 2 },
      { opponentHero: 'Kano', wins: 1, losses: 0 },
    ]);
    expect(await rows()).toEqual([
      'Kano, Dracai of Aether 0-2',
      'Kano 1-0',
      `${viserai} 0-0`,
    ]);
  });

  test('leaves out cards that are not heroes', async () => {
    const { rows } = await setup();
    await db.insert(card).values({
      id: randomUUID(),
      name: 'Snatch',
      types: [],
      isHero: false,
      legalFormats: ['Classic Constructed'],
      livingLegendFormats: [],
    });
    expect(await rows()).toEqual([`${viserai} 0-0`]);
  });

  test('tells a list without games from one never fetched', async () => {
    const { article, list, refresh } = await setup();
    expect(await getRecord(article)).toMatchObject({
      listId: list.id,
      listName: list.name,
      isFetched: false,
    });
    await refresh([]);
    expect(await getRecord(article)).toMatchObject({ isFetched: true });
  });

  test('does not mix in the results of another article', async () => {
    const { rows } = await setup();
    const other = await makeArticle({ visibility: 'public', hero: 'Azalea' });
    const otherList = await makeList(other.article.id, other.hero.id);
    await refreshResults(
      other.owner,
      otherList.id,
      sourceWith([{ opponentHero: viserai, wins: 4, losses: 0 }]),
    );
    expect(await rows()).toEqual(['Azalea 0-0', `${viserai} 0-0`]);
  });
});

describe('refreshResults', () => {
  test('replaces the results, also of an opponent no longer there', async () => {
    const { list, owner, rows } = await setup();
    await makeHero(bravo);
    const first = sourceWith([{ opponentHero: bravo, wins: 1, losses: 0 }]);
    expect(await refreshResults(owner, list.id, first)).toBe(true);
    expect(first.getResults).toHaveBeenCalledWith(list.sourceDeckId);

    const second = sourceWith([{ opponentHero: viserai, wins: 2, losses: 1 }]);
    expect(await refreshResults(owner, list.id, second)).toBe(true);
    expect(await rows()).toEqual([`${viserai} 2-1`, `${bravo} 0-0`]);
  });

  test('adds up an opponent listed twice', async () => {
    const { refresh, rows } = await setup();
    await refresh([
      { opponentHero: viserai, wins: 1, losses: 0 },
      { opponentHero: viserai, wins: 2, losses: 3 },
    ]);
    expect(await rows()).toEqual([`${viserai} 3-3`]);
  });

  test('skips an unknown hero, with a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { refresh, rows } = await setup();
    await refresh([
      { opponentHero: 'Nobody', wins: 1, losses: 0 },
      { opponentHero: viserai, wins: 2, losses: 0 },
    ]);
    expect(await rows()).toEqual([`${viserai} 2-0`]);
    expect(warn).toHaveBeenCalledWith(expect.any(String), ['Nobody']);
    warn.mockRestore();
  });

  test('keeps the old results when the source fails', async () => {
    const { article, refresh, rows } = await setup();
    await refresh([{ opponentHero: viserai, wins: 1, losses: 0 }]);
    expect(await refresh(null)).toBe(false);
    expect(await rows()).toEqual([`${viserai} 1-0`]);
    expect(await getRecord(article)).toMatchObject({ isFetched: true });
  });

  test('is only for the owner, and only for a list that exists', async () => {
    const { list, owner } = await setup();
    const source = sourceWith([]);
    expect(await refreshResults(await makeUser(), list.id, source)).toBe(false);
    expect(await refreshResults(null, list.id, source)).toBe(false);
    expect(await refreshResults(owner, randomUUID(), source)).toBe(false);
    expect(await refreshResults(owner, 'not-a-uuid', source)).toBe(false);
    expect(source.getResults).not.toHaveBeenCalled();
  });

  test('works twice at the same time', async () => {
    const { refresh, rows } = await setup();
    const results = [{ opponentHero: viserai, wins: 1, losses: 0 }];
    expect(
      await Promise.all(Array.from({ length: 8 }, () => refresh(results))),
    ).toEqual(Array(8).fill(true));
    expect(await rows()).toEqual([`${viserai} 1-0`]);
  });

  test('does not count as an update of the article', async () => {
    const { article: before, refresh } = await setup();
    await refresh([]);
    const [after] = await db
      .select()
      .from(article)
      .where(eq(article.id, before.id));
    expect(after.updatedAt).toEqual(before.updatedAt);
  });
});
