import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { db } from '@/db/client';
import { article, card, section } from '@/db/schema';
import { makeArticle, makeHero, makeList, makeUser, resetDb } from '@/test/db';
import type { DeckSource, HeroResult } from './deck-source';
import { getCurrentTotals, getRecords, refreshResults } from './record';

type Article = Parameters<typeof getRecords>[0];

async function getRecord(article: Article) {
  return (await getRecords(article, []))[0];
}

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

describe('getRecords', () => {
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

  test('lists a hero who is not playable only when there are games', async () => {
    const { refresh, rows } = await setup();
    const taipanis = 'Taipanis, Dracai of Judgement';
    await makeHero(taipanis);
    await makeHero('Zuul, Clubcaste');
    expect(await rows()).toEqual([`${viserai} 0-0`, 'Zuul, Clubcaste 0-0']);
    await refresh([{ opponentHero: taipanis, wins: 1, losses: 0 }]);
    expect(await rows()).toEqual([
      `${taipanis} 1-0`,
      `${viserai} 0-0`,
      'Zuul, Clubcaste 0-0',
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
      name: list.name,
      isFetched: false,
    });
    await refresh([]);
    expect(await getRecord(article)).toMatchObject({ isFetched: true });
  });

  test('gives no record without a list to show', async () => {
    const { article, hero } = await makeArticle({ visibility: 'public' });
    expect(await getRecords(article, [])).toEqual([]);
    await makeList(article.id, hero.id, { isCreationList: false });
    expect(await getRecords(article, [])).toEqual([]);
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

  describe('with decklist blocks', () => {
    async function setupLists() {
      const made = await makeArticle({ visibility: 'public' });
      const add = (name: string, isCreationList = false) =>
        makeList(made.article.id, made.hero.id, { name, isCreationList });
      return {
        ...made,
        first: await add('First', true),
        a: await add('A'),
        b: await add('B'),
      };
    }
    const block = ({ id }: { id: string }) => ({
      type: 'decklist',
      props: { listId: id },
    });
    const section = (title: string, ...lists: { id: string }[]) => ({
      title,
      content: lists.map(block),
    });
    const names = async (
      article: Article,
      ...sections: ReturnType<typeof section>[]
    ) => (await getRecords(article, sections)).map((record) => record.name);

    test('gives the lowest block first and the creation list last', async () => {
      const { article, a, b } = await setupLists();
      expect(await names(article)).toEqual(['First']);
      expect(
        await names(article, section('1'), section('2'), section('4', b)),
      ).toEqual(['B', 'First']);
      expect(
        await names(article, section('1', b), section('2'), section('3', a)),
      ).toEqual(['A', 'B', 'First']);
      expect(await names(article, section('1', a, b))).toEqual([
        'B',
        'A',
        'First',
      ]);
    });

    test('counts a list in two places once, at its last place', async () => {
      const { article, a, b } = await setupLists();
      expect(await names(article, section('1', a, b), section('2', a))).toEqual(
        ['A', 'B', 'First'],
      );
    });

    test('leaves out a list of another article', async () => {
      const { article, a } = await setupLists();
      const other = await makeArticle({ visibility: 'public', hero: 'Azalea' });
      const theirs = await makeList(other.article.id, other.hero.id);
      expect(await names(article, section('1', a, theirs))).toEqual([
        'A',
        'First',
      ]);
    });

    test('each list has its own rows', async () => {
      const { article, owner, a, first } = await setupLists();
      const kano = 'Kano, Dracai of Aether';
      await makeHero(kano, { legalFormats: [] });
      await refreshResults(
        owner,
        first.id,
        sourceWith([{ opponentHero: viserai, wins: 3, losses: 1 }]),
      );
      await refreshResults(
        owner,
        a.id,
        sourceWith([{ opponentHero: kano, wins: 0, losses: 2 }]),
      );
      const records = await getRecords(article, [section('1', a)]);
      expect(
        records.map(({ rows }) =>
          rows.map((row) => `${row.hero} ${row.wins}-${row.losses}`),
        ),
      ).toEqual([[`${kano} 0-2`, `${viserai} 0-0`], [`${viserai} 3-1`]]);
    });

    test('names the section only when two lists share a name', async () => {
      const { article, hero, a } = await setupLists();
      const again = await makeList(article.id, hero.id, {
        name: 'First',
        isCreationList: false,
      });
      const records = await getRecords(article, [
        section('Week 1', a),
        section('Week 2', again),
      ]);
      expect(records.map((record) => record.label)).toEqual([
        'First · Week 2',
        'A',
        'First · first list',
      ]);
    });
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

describe('getCurrentTotals', () => {
  async function setupTotals() {
    const made = await setup();
    if (!(await db.$count(card, eq(card.name, bravo)))) await makeHero(bravo);
    const add = async (wins: number | null) => {
      const list = await makeList(made.article.id, made.hero.id, {
        isCreationList: false,
      });
      const results =
        wins === null ? null : [{ opponentHero: bravo, wins, losses: 0 }];
      await refreshResults(made.owner, list.id, sourceWith(results));
      return list.id;
    };
    const block = (listId: string, children: object[] = []) => ({
      type: 'decklist',
      props: { listId, url: '' },
      children,
    });
    const write = (position: number, content: object[]) =>
      db.insert(section).values({
        articleId: made.article.id,
        position,
        title: 'Week',
        createdOn: '2026-12-31',
        content,
      });
    const total = async () =>
      (await getCurrentTotals([made.article.id])).get(made.article.id);
    return { ...made, add, block, write, total };
  }

  test('adds up the games of the creation list', async () => {
    const { refresh, total } = await setupTotals();
    expect(await total()).toBeNull();
    await refresh([]);
    expect(await total()).toEqual({ wins: 0, losses: 0 });
    await refresh([
      { opponentHero: bravo, wins: 1, losses: 2 },
      { opponentHero: viserai, wins: 3, losses: 1 },
    ]);
    expect(await total()).toEqual({ wins: 4, losses: 3 });
  });

  test('follows the last decklist block, also a nested one', async () => {
    const { refresh, add, block, write, total } = await setupTotals();
    await refresh([{ opponentHero: bravo, wins: 1, losses: 0 }]);
    const [two, three, four] = [await add(2), await add(3), await add(4)];
    await write(2, [{ type: 'paragraph', children: [block(three)] }]);
    await write(1, [block(two), block(four)]);
    await write(3, [{ type: 'paragraph', content: 'decklist' }]);
    expect(await total()).toEqual({ wins: 3, losses: 0 });
  });

  test('is null when the current list was never fetched', async () => {
    const { refresh, add, block, write, total } = await setupTotals();
    await refresh([{ opponentHero: bravo, wins: 1, losses: 0 }]);
    await write(1, [block(await add(null))]);
    expect(await total()).toBeNull();
  });

  test('keeps articles apart, also when a block was copied', async () => {
    const mine = await setupTotals();
    await mine.refresh([{ opponentHero: bravo, wins: 1, losses: 0 }]);
    const theirs = await setupTotals();
    const theirList = await theirs.add(5);
    await theirs.write(1, [theirs.block(theirList)]);
    await mine.write(1, [mine.block(theirList)]);

    const totals = await getCurrentTotals([mine.article.id, theirs.article.id]);
    expect(totals.get(mine.article.id)).toEqual({ wins: 1, losses: 0 });
    expect(totals.get(theirs.article.id)).toEqual({ wins: 5, losses: 0 });
  });

  test('is null or missing without a list to show', async () => {
    const without = await makeArticle({ visibility: 'public' });
    const unnamed = await makeArticle({ visibility: 'public', hero: 'Azalea' });
    await makeList(unnamed.article.id, unnamed.hero.id, {
      isCreationList: false,
      resultsFetchedAt: new Date(),
    });
    const totals = await getCurrentTotals([
      without.article.id,
      unnamed.article.id,
    ]);
    expect(totals.get(without.article.id)).toBeUndefined();
    expect(totals.get(unnamed.article.id)).toBeNull();
  });

  test('gives nothing for no articles', async () => {
    expect((await getCurrentTotals([])).size).toBe(0);
  });
});
