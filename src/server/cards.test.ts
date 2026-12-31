import { randomUUID } from 'node:crypto';
import { beforeEach, expect, test } from 'vitest';
import { db } from '@/db/client';
import { card } from '@/db/schema';
import { resetDb } from '@/test/db';
import { cardImageUrl, searchCards } from './cards';

beforeEach(resetDb);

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

test('gives the image address of a card, or null', async () => {
  const url = 'https://cards.test/snatch.png';
  expect(await cardImageUrl(await makeCard('Snatch', 1, url))).toBe(url);
  expect(await cardImageUrl(await makeCard('Blank', 1))).toBeNull();
  expect(await cardImageUrl('unknown')).toBeNull();
});
