import { describe, expect, it } from 'vitest';
import { buildCardIndex } from '../src/lib/cards';
import { deckName, fabraryUrl, parseDeckText, resolveDeck } from '../src/lib/deck';
import raw from './fixtures/cards.json';

const cards = buildCardIndex([
  ...raw,
  { name: 'Grasp of Darkness', pitch: '', types: ['Runeblade', 'Equipment', 'Arms'] },
  { name: 'Arcanite Skullcap', pitch: '', types: ['Generic', 'Equipment', 'Head'] },
  { name: 'Runechant Token', pitch: '', types: ['Runeblade', 'Token', 'Aura'] },
]);
const file = 'src/content/articles/viserai/deck.txt';

const resolve = (text: string) => resolveDeck(parseDeckText(text), cards, file);
const summary = (entries: { count: number; card: { name: string } }[]) =>
  entries.map((e) => `${e.count} ${e.card.name}`);

describe('deck', () => {
  it('parses "3x Card Name (red)" and "3 Card Name (red)" the same way', () => {
    const expected = { main: [{ count: 3, name: 'Card Name', pitch: 'red' }], sideboard: [] };
    expect(parseDeckText('3x Card Name (red)')).toEqual(expected);
    expect(parseDeckText('3 Card Name (red)')).toEqual(expected);
    expect(parseDeckText('3x Card Name (RED)')).toEqual(expected);
  });

  it('parses a line without pitch', () => {
    expect(parseDeckText('1x Nebula Blade\r\n')).toEqual({ main: [{ count: 1, name: 'Nebula Blade' }], sideboard: [] });
  });

  it('reads the Hero: line and ignores Name:, Format:, Arena cards, Deck cards and blank lines', () => {
    const text = `Name: Viserai Runes
Hero: Viserai, Rune Blood
Format: Classic Constructed

Arena cards
1x Nebula Blade

Deck cards
3x Snatch (blue)
`;
    expect(parseDeckText(text)).toEqual({
      hero: 'Viserai, Rune Blood',
      main: [
        { count: 1, name: 'Nebula Blade' },
        { count: 3, name: 'Snatch', pitch: 'blue' },
      ],
      sideboard: [],
    });
  });

  it('"sideboard" in any case starts the sideboard', () => {
    for (const header of ['Sideboard', 'SIDEBOARD (2):', 'sideboard cards']) {
      const parsed = parseDeckText(`3x Snatch (red)\n${header}\n2x Sink Below\n1 Snatch (blue)`);
      expect(parsed.main).toEqual([{ count: 3, name: 'Snatch', pitch: 'red' }]);
      expect(parsed.sideboard).toEqual([
        { count: 2, name: 'Sink Below' },
        { count: 1, name: 'Snatch', pitch: 'blue' },
      ]);
    }
  });

  it('resolveDeck puts hero, equipment and weapons in their slots by type', () => {
    const deck = resolve(`1x Viserai, Rune Blood
1x Nebula Blade
1x Grasp of Darkness
3x Snatch (red)
Sideboard
1x Arcanite Skullcap
`);
    expect(deck.hero?.name).toBe('Viserai, Rune Blood');
    expect(summary(deck.equipment)).toEqual(['1 Nebula Blade', '1 Grasp of Darkness']);
    expect(summary(deck.sideboard.none)).toEqual(['1 Arcanite Skullcap']);
    expect(deck.sideboard.count).toBe(1);
  });

  it('resolveDeck groups deck cards by pitch, with no-pitch cards in none', () => {
    const deck = resolve(`3x Snatch (blue)
2x Sink Below
3x Snatch (red)
1x Runechant Token
3x Snatch (yellow)
`);
    expect(summary(deck.main.red)).toEqual(['2 Sink Below', '3 Snatch']);
    expect(summary(deck.main.yellow)).toEqual(['3 Snatch']);
    expect(summary(deck.main.blue)).toEqual(['3 Snatch']);
    expect(summary(deck.main.none)).toEqual(['1 Runechant Token']);
  });

  it('main.count excludes hero and equipment', () => {
    const deck = resolve(`1x Viserai, Rune Blood
1x Nebula Blade
1x Grasp of Darkness
3x Snatch (red)
2x Sink Below
1x Runechant Token
`);
    expect(deck.main.count).toBe(6);
  });

  it('empty text gives an empty deck', () => {
    expect(resolve('')).toEqual({
      hero: null,
      equipment: [],
      main: { red: [], yellow: [], blue: [], none: [], count: 0 },
      sideboard: { red: [], yellow: [], blue: [], none: [], count: 0 },
    });
  });

  it('a second hero fails naming the file', () => {
    expect(() => resolve('1x Viserai, Rune Blood\n1x Aurora, Shooting Star')).toThrow(`${file}: more than one hero`);
  });

  it('unknown card fails naming the file and card', () => {
    expect(() => resolve('3x Not A Card (red)')).toThrow(`${file}: unknown card "Not A Card"`);
  });

  it('missing pitch on a multi-pitch card fails as ambiguous', () => {
    expect(() => resolve('3x Snatch')).toThrow(
      `${file}: "Snatch" exists in several pitches, add (red), (yellow) or (blue)`,
    );
  });
});

describe('deck metadata', () => {
  const v1 = 'src/content/articles/viserai/decks/v1.txt';

  it('fabraryUrl finds a URL on a "Fabrary:" line', () => {
    expect(fabraryUrl('Name: X\nFabrary: https://fabrary.net/decks/01ABC_x-y\n1x Snatch (red)', v1)).toBe(
      'https://fabrary.net/decks/01ABC_x-y',
    );
  });

  it('fabraryUrl finds the URL in a footer sentence', () => {
    expect(fabraryUrl('See the full deck @ https://fabrary.net/decks/01ABC?ref=x.', v1)).toBe(
      'https://fabrary.net/decks/01ABC',
    );
  });

  it('fabraryUrl accepts www', () => {
    expect(fabraryUrl('https://www.fabrary.net/decks/Q1', v1)).toBe('https://www.fabrary.net/decks/Q1');
  });

  it('fabraryUrl finds the URL in CRLF text', () => {
    expect(fabraryUrl('Name: X\r\nFabrary: https://fabrary.net/decks/AB12\r\n1x Snatch (red)\r\n', v1)).toBe(
      'https://fabrary.net/decks/AB12',
    );
  });

  it('fabraryUrl throws naming the file when no link', () => {
    expect(() => fabraryUrl('Name: X\n1x Snatch (red)', v1)).toThrow(
      /^src\/content\/articles\/viserai\/decks\/v1\.txt: no FaBrary link/,
    );
  });

  it('fabraryUrl ignores non-deck fabrary URLs', () => {
    expect(() => fabraryUrl('https://fabrary.net/cards/x', v1)).toThrow(/no FaBrary link/);
  });

  it('deckName reads the Name: line', () => {
    expect(deckName('Name: Viserai Runechants\r\n')).toBe('Viserai Runechants');
  });

  it('deckName is null without a Name: line or with an empty one', () => {
    expect(deckName('Hero: Viserai\n1x Snatch (red)')).toBeNull();
    expect(deckName('Name:   \nHero: Viserai')).toBeNull();
  });

  it('resolveDeck takes the hero from the Hero: line when no card line names it', () => {
    expect(resolve('Hero: Viserai\n3x Snatch (red)').hero?.name).toBe('Viserai, Rune Blood');
    expect(resolve('Hero: Viserai, Rune Blood\n1x Viserai, Rune Blood\n3x Snatch (red)').hero?.name).toBe(
      'Viserai, Rune Blood',
    );
    expect(() => resolve('Hero: Nobody\n3x Snatch (red)')).toThrow(`${file}: unknown hero "Nobody"`);
  });

  it('parseDeckText ignores a Fabrary: line', () => {
    expect(parseDeckText('Fabrary: https://fabrary.net/decks/01ABC\n1x Snatch (red)')).toEqual({
      main: [{ count: 1, name: 'Snatch', pitch: 'red' }],
      sideboard: [],
    });
  });
});
