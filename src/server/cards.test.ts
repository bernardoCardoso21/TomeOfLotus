import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { db } from '@/db/client';
import { card } from '@/db/schema';
import { makeHero, resetDb } from '@/test/db';
import type { findCardImage, VaultAnswer } from './card-vault';
import { cardImageUrl, findLegalHero, listHeroes, searchCards } from './cards';

// A failed search pauses the next ones, so each test starts an hour later.
let clock = Date.now();

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime((clock += 60 * 60 * 1000));
  await resetDb();
});

afterEach(() => vi.useRealTimers());

const secondsLater = (seconds: number) =>
  vi.setSystemTime(Date.now() + seconds * 1000);

async function makeCard(name: string, pitch: number | null, imageUrl?: string) {
  const id = randomUUID();
  await db.insert(card).values({
    id,
    name,
    pitch,
    imageUrl,
    types: [],
    isHero: false,
    legalFormats: [],
    livingLegendFormats: [],
  });
  return id;
}

test('lists a name printed in three pitches once, with its lowest pitch', async () => {
  await makeCard('Mauvrion Skies', 3);
  const red = await makeCard('Mauvrion Skies', 1);
  await makeCard('Mauvrion Skies', 2);
  const only = await makeCard('Mauvrion Peak', null);
  expect(await searchCards('mauv')).toEqual([
    { id: only, name: 'Mauvrion Peak' },
    { id: red, name: 'Mauvrion Skies' },
  ]);
});

test('lists the heroes offered in some format, by name, with their formats', async () => {
  const viserai = await makeHero('Viserai, the Forsaken');
  const kano = await makeHero('Kano', {
    legalFormats: ['Commoner', 'Silver Age'],
  });
  await makeHero('Azalea', { legalFormats: ['Blitz', 'Commoner'] });
  for (const name of ['Kavdaen, Trader of Skins', 'Zuul'])
    await makeHero(name, { legalFormats: ['Silver Age'] });
  await makeHero('Viserai, Usurper', { legalFormats: [] });
  await makeHero('Chane', {
    legalFormats: [],
    livingLegendFormats: ['Classic Constructed'],
  });
  await makeCard('Snatch', 1);
  await db
    .update(card)
    .set({ legalFormats: ['Classic Constructed'] })
    .where(eq(card.name, 'Snatch'));

  expect(await listHeroes()).toEqual([
    { id: kano.id, name: 'Kano', formats: ['Silver Age'] },
    {
      id: viserai.id,
      name: 'Viserai, the Forsaken',
      formats: ['Classic Constructed'],
    },
  ]);
});

test('finds a hero only in a format they are legal in', async () => {
  const viserai = await makeHero('Viserai, Rune Blood', {
    legalFormats: ['Living Legend'],
    livingLegendFormats: ['Classic Constructed'],
  });
  const snatch = await makeCard('Snatch', 1);
  await db
    .update(card)
    .set({ legalFormats: ['Living Legend'] })
    .where(eq(card.id, snatch));

  expect(await findLegalHero(viserai.id, 'Living Legend')).toEqual({
    id: viserai.id,
    name: 'Viserai, Rune Blood',
  });
  expect(await findLegalHero(viserai.id, 'Classic Constructed')).toBeNull();
  expect(await findLegalHero(viserai.id, 'Draft')).toBeNull();
  expect(await findLegalHero(snatch, 'Living Legend')).toBeNull();
  expect(await findLegalHero('unknown', 'Living Legend')).toBeNull();
});

test('finds no hero in a format that is not offered, and none that is left out', async () => {
  const everywhere = { legalFormats: ['Blitz', 'Silver Age'] };
  const kano = await makeHero('Kano', everywhere);
  const kavdaen = await makeHero('Kavdaen, Trader of Skins', everywhere);
  const zuul = await makeHero('Zuul', everywhere);
  expect(await findLegalHero(kano.id, 'Silver Age')).not.toBeNull();
  expect(await findLegalHero(kano.id, 'Blitz')).toBeNull();
  expect(await findLegalHero(kavdaen.id, 'Silver Age')).toBeNull();
  expect(await findLegalHero(zuul.id, 'Silver Age')).toBeNull();
});

const url = 'https://vault.test/snatch.webp';

const answers = (answer: VaultAnswer) =>
  vi.fn<typeof findCardImage>(async () => answer);

const dayAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000);

test('gives a saved link without asking Card Vault', async () => {
  const id = await makeCard('Snatch', 1, url);
  const find = answers({
    ok: true,
    front: 'https://vault.test/other.webp',
    back: null,
  });
  expect(await cardImageUrl(id, 'front', find)).toBe(url);
  expect(find).not.toHaveBeenCalled();
});

test('asks for the name and pitch once and saves the link', async () => {
  const id = await makeCard('Snatch', 1);
  const find = answers({ ok: true, front: url, back: null });
  expect(await cardImageUrl(id, 'front', find)).toBe(url);
  expect(await cardImageUrl(id, 'front', find)).toBe(url);
  expect(find.mock.calls).toEqual([['Snatch', 1]]);
});

test('remembers for 7 days that there is no image', async () => {
  const id = await makeCard('Blank', null);
  const find = answers({ ok: true, front: null, back: null });
  expect(await cardImageUrl(id, 'front', find)).toBeNull();
  expect(await cardImageUrl(id, 'front', find)).toBeNull();
  expect(find).toHaveBeenCalledTimes(1);

  await db
    .update(card)
    .set({ imageCheckedAt: dayAgo(6) })
    .where(eq(card.id, id));
  await cardImageUrl(id, 'front', find);
  expect(find).toHaveBeenCalledTimes(1);

  await db
    .update(card)
    .set({ imageCheckedAt: dayAgo(8) })
    .where(eq(card.id, id));
  await cardImageUrl(id, 'front', find);
  expect(find).toHaveBeenCalledTimes(2);
});

test('saves nothing when Card Vault gives no answer', async () => {
  const id = await makeCard('Snatch', 1);
  const down = answers({ ok: false });
  expect(await cardImageUrl(id, 'front', down)).toBeNull();
  secondsLater(31);
  expect(await cardImageUrl(id, 'front', down)).toBeNull();
  expect(down).toHaveBeenCalledTimes(2);
  secondsLater(31);
  expect(
    await cardImageUrl(
      id,
      'front',
      answers({ ok: true, front: url, back: null }),
    ),
  ).toBe(url);
});

test('two requests for one card share one search', async () => {
  const id = await makeCard('Snatch', 1);
  const find = answers({ ok: true, front: url, back: null });
  expect(
    await Promise.all([
      cardImageUrl(id, 'front', find),
      cardImageUrl(id, 'front', find),
    ]),
  ).toEqual([url, url]);
  expect(find).toHaveBeenCalledTimes(1);
});

const makeTenCards = () =>
  Promise.all(Array.from({ length: 10 }, (_, i) => makeCard(`Card ${i}`, 1)));

/** Finds every card, and counts how many searches overlap. */
function slowSearch() {
  let running = 0;
  const seen = { most: 0 };
  const find = vi.fn<typeof findCardImage>(async (name) => {
    seen.most = Math.max(seen.most, ++running);
    await new Promise((resolve) => setTimeout(resolve, 30));
    running--;
    return { ok: true, front: `https://vault.test/${name}`, back: null };
  });
  return { find, seen };
}

const linksOfTen = Array.from(
  { length: 10 },
  (_, i) => `https://vault.test/Card ${i}`,
);

test('runs at most 4 searches at once', async () => {
  const ids = await makeTenCards();
  const { find, seen } = slowSearch();
  expect(
    await Promise.all(ids.map((id) => cardImageUrl(id, 'front', find))),
  ).toEqual(linksOfTen);
  expect(seen.most).toBe(4);
});

test.each([
  ['gives no answer', async (): Promise<VaultAnswer> => ({ ok: false })],
  ['is rejected', () => Promise.reject(new Error('offline'))],
])('after a search %s, no card is searched for 30 seconds', async (_, fail) => {
  const first = await makeCard('Snatch', 1);
  const other = await makeCard('Nimblism', 1);
  await cardImageUrl(first, 'front', fail).catch(() => null);
  const find = answers({ ok: true, front: url, back: null });

  expect(await cardImageUrl(other, 'front', find)).toBeNull();
  secondsLater(29);
  expect(await cardImageUrl(other, 'front', find)).toBeNull();
  expect(find).not.toHaveBeenCalled();

  secondsLater(2);
  expect(await cardImageUrl(other, 'front', find)).toBe(url);
});

test('gives saved links while searching is paused', async () => {
  const saved = await makeCard('Snatch', 1, url);
  await cardImageUrl(
    await makeCard('Nimblism', 1),
    'front',
    answers({ ok: false }),
  );
  expect(await cardImageUrl(saved, 'front', answers({ ok: false }))).toBe(url);
});

test('queued searches end at once after one fails, and free their slots', async () => {
  const ids = await makeTenCards();
  const answer: ((answer: VaultAnswer) => void)[] = [];
  const held = vi.fn<typeof findCardImage>(
    () => new Promise((resolve) => answer.push(resolve)),
  );
  const lookups = ids.map((id) => cardImageUrl(id, 'front', held));
  await vi.waitFor(() => expect(held).toHaveBeenCalledTimes(4));
  // Time for the other six to join the queue.
  await new Promise((resolve) => setTimeout(resolve, 200));

  for (const resolve of answer) resolve({ ok: false });

  expect(await Promise.all(lookups)).toEqual(Array(10).fill(null));
  expect(held).toHaveBeenCalledTimes(4);
  const saved = await db.select().from(card);
  expect(saved.filter((c) => c.imageUrl || c.imageCheckedAt)).toEqual([]);

  secondsLater(31);
  const { find, seen } = slowSearch();
  expect(
    await Promise.all(ids.map((id) => cardImageUrl(id, 'front', find))),
  ).toEqual(linksOfTen);
  expect(seen.most).toBe(4);
});

const back = 'https://vault.test/snatch-back.webp';

test('one search gives and saves both sides', async () => {
  const id = await makeCard('Min, Genius', null);
  const find = answers({ ok: true, front: url, back });
  expect(
    await Promise.all([
      cardImageUrl(id, 'front', find),
      cardImageUrl(id, 'back', find),
    ]),
  ).toEqual([url, back]);
  expect(await cardImageUrl(id, 'back', find)).toBe(back);
  expect(await cardImageUrl(id, 'front', find)).toBe(url);
  expect(find).toHaveBeenCalledTimes(1);
});

test('remembers for 7 days that there is no back', async () => {
  const id = await makeCard('Snatch', 1);
  const find = answers({ ok: true, front: url, back: null });
  expect(await cardImageUrl(id, 'back', find)).toBeNull();
  expect(await cardImageUrl(id, 'back', find)).toBeNull();
  expect(find).toHaveBeenCalledTimes(1);
});

test('asks for neither side while searching is paused', async () => {
  const id = await makeCard('Min, Genius', null);
  await cardImageUrl(id, 'front', answers({ ok: false }));
  const find = answers({ ok: true, front: url, back });
  expect(await cardImageUrl(id, 'back', find)).toBeNull();
  expect(find).not.toHaveBeenCalled();
  secondsLater(31);
  expect(await cardImageUrl(id, 'back', find)).toBe(back);
});

/** A two-sided hero whose front is saved without a back. */
async function makeCardWithoutBack(daysSinceAsked: number) {
  const id = await makeCard('Min, Genius', null, url);
  await db
    .update(card)
    .set({ hasBack: true, imageCheckedAt: dayAgo(daysSinceAsked) })
    .where(eq(card.id, id));
  return id;
}

test('asks for a missing back again after 7 days', async () => {
  const id = await makeCardWithoutBack(6);
  const find = answers({ ok: true, front: url, back: null });
  expect(await cardImageUrl(id, 'back', find)).toBeNull();
  expect(find).not.toHaveBeenCalled();

  secondsLater(2 * 24 * 60 * 60);
  expect(await cardImageUrl(id, 'back', find)).toBeNull();
  expect(await cardImageUrl(id, 'back', find)).toBeNull();
  expect(find).toHaveBeenCalledTimes(1);

  secondsLater(8 * 24 * 60 * 60);
  const found = answers({ ok: true, front: url, back });
  expect(await cardImageUrl(id, 'back', found)).toBe(back);
  expect(await cardImageUrl(id, 'front', found)).toBe(url);
  expect(found).toHaveBeenCalledTimes(1);
});

test('gives the saved front while a search for the back fails or is paused', async () => {
  const id = await makeCardWithoutBack(8);
  const down = answers({ ok: false });
  expect(await cardImageUrl(id, 'front', down)).toBe(url);
  expect(await cardImageUrl(id, 'front', down)).toBe(url);
  expect(await cardImageUrl(id, 'back', down)).toBeNull();
  expect(down).toHaveBeenCalledTimes(1);
});

test('never replaces a saved front with none', async () => {
  const id = await makeCardWithoutBack(8);
  const find = answers({ ok: true, front: null, back });
  expect(await cardImageUrl(id, 'front', find)).toBe(url);
  expect(await cardImageUrl(id, 'back', find)).toBe(back);
  expect(find).toHaveBeenCalledTimes(1);
});

test('gives null for an unknown card without asking Card Vault', async () => {
  const find = answers({ ok: true, front: url, back: null });
  expect(await cardImageUrl('unknown', 'front', find)).toBeNull();
  expect(find).not.toHaveBeenCalled();
});
