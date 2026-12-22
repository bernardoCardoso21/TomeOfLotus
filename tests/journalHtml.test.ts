import { describe, expect, it } from 'vitest';
import type { Card } from '../src/lib/cards';
import type { Deck, DeckSection } from '../src/lib/deck';
import type { DeckVersion, JournalGame } from '../src/lib/journal';
import { gamesTableHtml, versionHtml } from '../src/lib/journalHtml';
import { computeStats } from '../src/lib/stats';

const card = (name: string, imageUrl: string | null = `https://img.test/${name}.png`, pitch: Card['pitch'] = null): Card => ({
  name,
  pitch,
  types: [],
  imageUrl,
});

const emptySection = (): DeckSection => ({ red: [], yellow: [], blue: [], none: [], count: 0 });

const deck = (overrides: Partial<Deck> = {}): Deck => ({
  hero: card('Viserai, Rune Blood'),
  equipment: [],
  main: emptySection(),
  sideboard: emptySection(),
  ...overrides,
});

const game = (overrides: Partial<JournalGame> = {}): JournalGame => ({
  date: '2026-12-02',
  opponent: 'Dorinthea',
  order: 'first',
  result: 'W',
  deck: 'v1',
  ...overrides,
});

const version = (games: JournalGame[], overrides: Partial<DeckVersion> = {}): DeckVersion => ({
  id: 'v1',
  name: 'Viserai v1',
  fabrary: 'https://fabrary.net/decks/AAA',
  file: 'src/content/articles/viserai/decks/v1.txt',
  deck: deck(),
  sectionId: 'entry-2026-12-02',
  games,
  stats: computeStats(games),
  ...overrides,
});

describe('versionHtml', () => {
  it('version block shows name, record line and FaBrary link', () => {
    const html = versionHtml(
      version([game(), game({ opponent: 'Kano' }), game({ order: 'second', result: 'L' })]),
    );
    expect(html).toContain('<section class="deck-version" id="deck-v1">');
    expect(html).toContain('Viserai v1');
    expect(html).toContain('Record 2-1 (67%) · Going first 2-0 (100%) · Going second 0-1 (0%)');
    expect(html).toContain('href="https://fabrary.net/decks/AAA"');
    expect(html).toContain('<ul class="deck-version__opponents">');
    expect(html).toContain('vs Dorinthea 1-1 (50%)');
  });

  it('version with no games says No games yet and has no opponents list', () => {
    const html = versionHtml(version([]));
    expect(html).toContain('No games yet');
    expect(html).not.toContain('Record');
    expect(html).not.toContain('deck-version__opponents');
  });

  it('decklist is inside a closed details', () => {
    const html = versionHtml(version([]));
    expect(html).toContain('<details class="deck-version__list">');
    expect(html).not.toMatch(/<details[^>]*open/);
    const summary = html.indexOf('<summary>Decklist and matchups</summary>');
    expect(summary).toBeGreaterThan(-1);
    expect(html.indexOf('card-grid')).toBeGreaterThan(summary);
  });

  it('cards render as figures with image or name and count', () => {
    const main = emptySection();
    main.none = [
      { count: 3, card: card('Sink Below', 'https://img.test/sink.png') },
      { count: 2, card: card('No Image', null) },
    ];
    main.count = 5;
    const html = versionHtml(version([], { deck: deck({ main }) }));
    expect(html).toContain(
      '<figure class="card"><img src="https://img.test/sink.png" alt="Sink Below" loading="lazy"><figcaption class="card-count">×3</figcaption></figure>',
    );
    expect(html).toContain('<figure class="card"><div class="card-placeholder">No Image</div><figcaption class="card-count">×2</figcaption></figure>');
    expect(html).toContain(
      '<figure class="card"><img src="https://img.test/Viserai, Rune Blood.png" alt="Viserai, Rune Blood" loading="lazy"></figure>',
    );
    expect(html).toContain('<h4>Deck, 5 cards</h4>');
  });

  it('pitch groups render in red, yellow, blue order', () => {
    const main = emptySection();
    main.blue = [{ count: 1, card: card('Blue Card') }];
    main.red = [{ count: 1, card: card('Red Card') }];
    main.yellow = [{ count: 1, card: card('Yellow Card') }];
    main.count = 3;
    const html = versionHtml(version([], { deck: deck({ main }) }));
    const red = html.indexOf('alt="Red Card"');
    const yellow = html.indexOf('alt="Yellow Card"');
    const blue = html.indexOf('alt="Blue Card"');
    expect(red).toBeGreaterThan(-1);
    expect(red).toBeLessThan(yellow);
    expect(yellow).toBeLessThan(blue);
  });
});

describe('gamesTableHtml', () => {
  it('games table has no date column when all dates match the section', () => {
    const html = gamesTableHtml([game(), game()], '2026-12-02');
    expect(html).not.toContain('<th scope="col">Date</th>');
    expect(html).not.toContain('2 Dec 2026');
  });

  it('date column appears only when a date differs from the section', () => {
    const html = gamesTableHtml([game(), game({ date: '2026-12-03' })], '2026-12-02');
    expect(html).toContain('<th scope="col">Date</th>');
    expect(html).toContain('<td>2 Dec 2026</td>');
    expect(html).toContain('<td>3 Dec 2026</td>');
  });

  it('games table shows 1st/2nd, deck id and subtotal', () => {
    const html = gamesTableHtml(
      [game({ deck: 'v2' }), game({ order: 'second', result: 'L', deck: 'v2' })],
      '2026-12-02',
    );
    expect(html).toContain('<td>1st</td>');
    expect(html).toContain('<td>2nd</td>');
    expect(html).toContain('<td>v2</td>');
    expect(html).toContain('<p class="games-subtotal">1-1 (50%)</p>');
    expect(html.indexOf('<td>1st</td>')).toBeLessThan(html.indexOf('<td>2nd</td>'));
  });

  it('escapes names, notes and events', () => {
    const table = gamesTableHtml([game({ note: '<script>', event: 'Armory "Night"' })], '2026-12-02');
    expect(table).toContain('&lt;script&gt;');
    expect(table).not.toContain('<script>');
    expect(table).toContain('Armory &quot;Night&quot;');
    const block = versionHtml(version([], { name: 'A & B' }));
    expect(block).toContain('A &amp; B');
  });
});
