import { describe, expect, test } from 'vitest';
import { toCardRow, type RawCard } from './import-cards';

function rawCard(overrides: Partial<RawCard> = {}): RawCard {
  return {
    unique_id: 'card-1',
    name: 'Mauvrion Skies',
    pitch: '1',
    types: ['Runeblade', 'Action'],
    printings: [{ image_url: 'https://cards.test/a.png' }],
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

  test('uses the first printing that has an image', () => {
    const card = rawCard({
      printings: [
        { image_url: null },
        { image_url: 'https://cards.test/b.png' },
        { image_url: 'https://cards.test/c.png' },
      ],
    });
    expect(toCardRow(card).imageUrl).toBe('https://cards.test/b.png');
  });

  test('a card with no image anywhere is kept with a null image', () => {
    const card = rawCard({ printings: [{ image_url: null }] });
    expect(toCardRow(card)).toMatchObject({ id: 'card-1', imageUrl: null });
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

  test.each(['cc_banned', 'cc_suspended'] as const)(
    'a card with %s is neither legal nor retired',
    (flag) => {
      const row = toCardRow(rawCard({ cc_legal: true, [flag]: true }));
      expect(row.legalFormats).toEqual([]);
      expect(row.livingLegendFormats).toEqual([]);
    },
  );
});
