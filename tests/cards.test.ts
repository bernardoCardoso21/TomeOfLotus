import { describe, expect, it } from 'vitest';
import { buildCardIndex, compactDataset, heroShortName } from '../src/lib/cards';
import raw from './fixtures/cards.json';

const index = buildCardIndex(raw);
const ctx = 'viserai/deck.txt';

describe('cards', () => {
  it('pitch "1"/"2"/"3"/"" maps to red/yellow/blue/null', () => {
    expect(index.find('Snatch', 'red', ctx).pitch).toBe('red');
    expect(index.find('Snatch', 'yellow', ctx).pitch).toBe('yellow');
    expect(index.find('Snatch', 'blue', ctx).pitch).toBe('blue');
    expect(index.find('Nebula Blade', undefined, ctx).pitch).toBeNull();
  });

  it('find returns the card for an exact pitch', () => {
    expect(index.find('Snatch', 'yellow', ctx)).toEqual({
      name: 'Snatch',
      pitch: 'yellow',
      types: ['Generic', 'Action', 'Attack'],
      imageUrl: 'https://example.com/snatch-yellow.webp',
    });
  });

  it('find throws naming context and card for an unknown name', () => {
    expect(() => index.find('Not A Card', undefined, ctx)).toThrow('viserai/deck.txt: unknown card "Not A Card"');
  });

  it('find throws when pitch is missing and the card has several pitches', () => {
    expect(() => index.find('Snatch', undefined, ctx)).toThrow(
      'viserai/deck.txt: "Snatch" exists in several pitches, add (red), (yellow) or (blue)',
    );
  });

  it('find without pitch works for a single-pitch card', () => {
    expect(index.find('Sink Below', undefined, ctx).pitch).toBe('red');
  });

  it('findAny without pitch returns a card for a multi-pitch name', () => {
    expect(index.findAny('Snatch', undefined, ctx).name).toBe('Snatch');
  });

  it('name lookup is case-insensitive', () => {
    expect(index.find('  sNATCH ', 'blue', ctx).name).toBe('Snatch');
  });

  it('resolveHero matches short name "Aurora" to "Aurora, Shooting Star"', () => {
    expect(index.resolveHero('Aurora', ctx).name).toBe('Aurora, Shooting Star');
  });

  it('resolveHero prefers the adult hero when a young version also matches', () => {
    expect(index.resolveHero('Viserai', ctx).name).toBe('Viserai, Rune Blood');
  });

  it('resolveHero throws on two non-young candidates', () => {
    expect(() => index.resolveHero('Prism', ctx)).toThrow(
      'viserai/deck.txt: hero "Prism" is ambiguous: Prism, Sculptor of Arc Light, Prism, Awakener of Sol',
    );
  });

  it('resolveHero ignores non-hero cards with the same name', () => {
    expect(index.resolveHero('Kano', ctx).name).toBe('Kano, Dracai of Aether');
    expect(() => index.resolveHero('Snatch', ctx)).toThrow('viserai/deck.txt: unknown hero "Snatch"');
  });

  it('imageUrl is null when no printing has an image', () => {
    expect(index.find('Nebula Blade', undefined, ctx).imageUrl).toBeNull();
    expect(index.find('Snatch', 'red', ctx).imageUrl).toBe('https://example.com/snatch-red.webp');
  });

  it('imageUrl skips printings hosted on the defunct CloudFront distributions', () => {
    const card = (urls: string[]) => ({
      name: 'Test Card',
      pitch: '',
      types: ['Generic', 'Action'],
      printings: urls.map((image_url) => ({ image_url })),
    });
    const live = 'https://storage.googleapis.com/fabmaster/cardfaces/TST001.png';
    const dead = [
      'https://d2wlb52bya4y8z.cloudfront.net/media/cards/large/TST001.webp',
      'https://dhhim4ltzu1pj.cloudfront.net/media/images/TST001.width-450.png',
    ];
    expect(buildCardIndex([card([...dead, live])]).find('Test Card', undefined, ctx).imageUrl).toBe(live);
    expect(buildCardIndex([card(dead)]).find('Test Card', undefined, ctx).imageUrl).toBeNull();
  });

  describe('printing choice', () => {
    const p = (set: string, edition: string, extra: Record<string, unknown> = {}) => ({
      set_id: set,
      edition,
      foiling: 'S',
      rarity: 'C',
      art_variations: [],
      image_url: `https://example.com/${set}-${edition}.webp`,
      ...extra,
    });
    const card = (printings: unknown[]) => ({ name: 'Test Card', pitch: '', types: ['Generic', 'Action'], printings });
    const imageOf = (printings: unknown[], releases: Record<string, string>) =>
      buildCardIndex([card(printings)], releases).find('Test Card', undefined, ctx).imageUrl;

    it('picks the earliest plain printing', () => {
      const url = imageOf(
        [
          p('1HP', 'N', { image_url: 'https://example.com/1HP371.webp' }),
          p('WTR', 'A', { image_url: 'https://example.com/WTR167.webp' }),
          p('WTR', 'U', { image_url: 'https://example.com/U-WTR167.webp' }),
        ],
        { '1HP|N': '2022-05-06', 'WTR|A': '2019-10-11', 'WTR|U': '2020-11-06' },
      );
      expect(url?.endsWith('/WTR167.webp')).toBe(true);
    });

    it('skips foil, promo, alt-art and non-English printings', () => {
      const url = imageOf(
        [
          p('AAA', 'A', { foiling: 'R' }),
          p('BBB', 'A', { rarity: 'P' }),
          p('CCC', 'A', { art_variations: ['AA'] }),
          p('DDD', 'A', { image_url: 'https://example.com/ZH_X.webp' }),
          p('EEE', 'A'),
        ],
        { 'AAA|A': '2019-01-01', 'BBB|A': '2019-01-02', 'CCC|A': '2019-01-03', 'DDD|A': '2019-01-04', 'EEE|A': '2023-01-01' },
      );
      expect(url).toBe('https://example.com/EEE-A.webp');
    });

    it('falls back to the first live image when no printing is plain', () => {
      const url = imageOf([p('AAA', 'A', { foiling: 'R' }), p('BBB', 'A', { rarity: 'P' })], {
        'AAA|A': '2020-01-01',
        'BBB|A': '2019-01-01',
      });
      expect(url).toBe('https://example.com/AAA-A.webp');
    });

    it('undated printings sort after dated ones', () => {
      const url = imageOf([p('AAA', 'A'), p('BBB', 'A')], { 'BBB|A': '2024-01-01' });
      expect(url).toBe('https://example.com/BBB-A.webp');
    });
  });

  it('heroShortName strips the subtitle', () => {
    expect(heroShortName(index.resolveHero('Aurora', ctx))).toBe('Aurora');
  });
});

describe('compactDataset', () => {
  it('compact dataset resolves like the full one', () => {
    const compact = compactDataset(raw);
    const small = buildCardIndex(compact);
    const strip = ({ name, pitch }: { name: string; pitch: string | null }) => ({ name, pitch });
    for (const [name, pitch] of [
      ['Snatch', 'red'],
      ['Snatch', 'blue'],
      ['Nebula Blade', undefined],
      ['Sink Below', undefined],
    ] as const) {
      expect(strip(small.find(name, pitch, ctx))).toEqual(strip(index.find(name, pitch, ctx)));
    }
    for (const hero of ['Viserai', 'Aurora', 'Kano', 'Viserai, Rune Blood']) {
      expect(strip(small.resolveHero(hero, ctx))).toEqual(strip(index.resolveHero(hero, ctx)));
    }
    expect(JSON.stringify(compact).length).toBeLessThan(JSON.stringify(raw).length);
    expect(JSON.stringify(compact)).not.toContain('printings');
  });
});
