import { drizzle } from 'drizzle-orm/node-postgres';
import { beforeEach, describe, expect, test } from 'vitest';
import { db } from '@/db/client';
import { article, card } from '@/db/schema';
import { getReadableArticle } from '@/server/access';
import { makeUser, resetDb } from '@/test/db';
import { saveCards, toCardRow, type RawCard } from './import-cards';

function rawCard(overrides: Partial<RawCard> = {}): RawCard {
  return {
    unique_id: 'card-1',
    name: 'Mauvrion Skies',
    pitch: '1',
    types: ['Runeblade', 'Action'],
    ...overrides,
  };
}

describe('toCardRow', () => {
  test('maps identity, pitch and types', () => {
    expect(toCardRow(rawCard())).toMatchObject({
      id: 'card-1',
      name: 'Mauvrion Skies',
      pitch: 1,
      types: ['Runeblade', 'Action'],
      isHero: false,
    });
  });

  test('a card without a pitch has a null pitch', () => {
    expect(toCardRow(rawCard({ pitch: '' })).pitch).toBeNull();
  });

  test('a card with the Hero type is a hero', () => {
    const hero = rawCard({ types: ['Runeblade', 'Hero'] });
    expect(toCardRow(hero).isHero).toBe(true);
  });

  test('names every format the card is legal in', () => {
    const card = rawCard({
      cc_legal: true,
      blitz_legal: true,
      commoner_legal: true,
      ll_legal: true,
      silver_age_legal: true,
    });
    expect(toCardRow(card).legalFormats).toEqual([
      'Classic Constructed',
      'Blitz',
      'Commoner',
      'Living Legend',
      'Silver Age',
    ]);
  });

  test('a Living Legend hero is retired from the format, not legal in it', () => {
    const row = toCardRow(rawCard({ cc_legal: true, cc_living_legend: true }));
    expect(row.legalFormats).toEqual([]);
    expect(row.livingLegendFormats).toEqual(['Classic Constructed']);
  });

  const face = (is_DFC: boolean, is_front: boolean) => ({
    double_sided_card_info: [{ is_DFC, is_front }],
  });

  test.each([
    ['a flip side', [face(true, false)], []],
    ['the front of a flip card', [face(true, true)], ['Classic Constructed']],
    [
      'one card with both sides',
      [face(true, false), face(true, true)],
      ['Classic Constructed'],
    ],
    [
      'the back of two cards printed back to back',
      [face(false, false)],
      ['Classic Constructed'],
    ],
  ])('a hero that is %s', (_, printings, legal) => {
    const raw = rawCard({ types: ['Hero'], cc_legal: true, printings });
    expect(toCardRow(raw).legalFormats).toEqual(legal);
  });

  test.each([
    ['the front of a flip card', ['Hero'], [face(true, true)], true],
    ['a flip side', ['Hero'], [face(true, false)], false],
    [
      'one card with both sides',
      ['Hero'],
      [face(true, false), face(true, true)],
      false,
    ],
    ['printed back to back', ['Hero'], [face(false, true)], false],
    ['not a hero', ['Action'], [face(true, true)], false],
  ])('whether a card that is %s has a back', (_, types, printings, hasBack) => {
    expect(toCardRow(rawCard({ types, printings })).hasBack).toBe(hasBack);
  });

  test.each(['cc_banned', 'cc_suspended'] as const)(
    'a card with %s is neither legal nor retired',
    (flag) => {
      const row = toCardRow(rawCard({ cc_legal: true, [flag]: true }));
      expect(row.legalFormats).toEqual([]);
      expect(row.livingLegendFormats).toEqual([]);
    },
  );
});

describe('saveCards', () => {
  // The import script's database has no schema attached.
  const plain = drizzle(db.$client);
  beforeEach(resetDb);

  test('importing the cards again keeps the saved image link', async () => {
    const url = 'https://vault.test/skies.webp';
    await saveCards(plain, [toCardRow(rawCard())]);
    await db.update(card).set({ imageUrl: url, imageCheckedAt: new Date() });

    await saveCards(plain, [toCardRow(rawCard({ name: 'Mauvrion Skies II' }))]);

    const [saved] = await db.select().from(card);
    expect(saved).toMatchObject({ name: 'Mauvrion Skies II', imageUrl: url });
    expect(saved.imageCheckedAt).not.toBeNull();
  });

  test('new card data changes a hero that has an article, which stays readable', async () => {
    const hero = toCardRow(rawCard({ types: ['Hero'], cc_legal: true }));
    await saveCards(plain, [hero]);
    const links = {
      imageUrl: 'https://vault.test/front.webp',
      backImageUrl: 'https://vault.test/back.webp',
    };
    await db.update(card).set(links);
    const owner = await makeUser();
    const [created] = await db
      .insert(article)
      .values({
        ownerId: owner.id,
        title: 'Journal',
        visibility: 'private',
        heroCardId: hero.id,
        format: 'Classic Constructed',
      })
      .returning();

    await saveCards(plain, [
      {
        ...hero,
        hasBack: true,
        legalFormats: ['Blitz'],
        livingLegendFormats: ['Classic Constructed'],
      },
    ]);

    const [saved] = await db.select().from(card);
    expect(saved).toMatchObject({
      hasBack: true,
      legalFormats: ['Blitz'],
      livingLegendFormats: ['Classic Constructed'],
      ...links,
    });
    expect(await getReadableArticle(owner, created.id)).toMatchObject({
      format: 'Classic Constructed',
      hero: { cardId: hero.id, name: hero.name, hasBack: true, side: 'front' },
    });
  });
});
