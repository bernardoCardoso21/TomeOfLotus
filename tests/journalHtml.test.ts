import { describe, expect, it } from 'vitest';
import type { Card } from '../src/lib/cards';
import type { Deck, DeckSection } from '../src/lib/deck';
import type { DeckVersion, JournalGame } from '../src/lib/journal';
import { gamesTableHtml, sideboardTableHtml, versionHtml } from '../src/lib/journalHtml';
import type { SideboardGuide } from '../src/lib/sideboard';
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
  opponentImage: null,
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
  sideboardGuide: [],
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

describe('versionHtml charts', () => {
  it('charts sit inside the details before the opponents list', () => {
    const html = versionHtml(version([game(), game({ result: 'L' }), game({ opponent: 'Kano' })]));
    const summary = html.indexOf('</summary>');
    const charts = html.indexOf('<div class="deck-version__charts">');
    const opponents = html.indexOf('deck-version__opponents');
    expect(summary).toBeGreaterThan(-1);
    expect(charts).toBeGreaterThan(summary);
    expect(opponents).toBeGreaterThan(charts);
    expect(html).toContain('chart--winrate');
    expect(html).toContain('chart--opponents');
  });

  it('no charts wrapper at 0 games', () => {
    expect(versionHtml(version([]))).not.toContain('deck-version__charts');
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

describe('versionHtml changes', () => {
  const text = (html: string) => html.replace(/<[^>]+>/g, '');
  const withMain = (entries: [number, Card][], sideboard: [number, Card][] = []): Deck => {
    const main = emptySection();
    main.red = entries.map(([count, c]) => ({ count, card: c }));
    main.count = entries.reduce((n, [count]) => n + count, 0);
    const side = emptySection();
    side.red = sideboard.map(([count, c]) => ({ count, card: c }));
    side.count = sideboard.reduce((n, [count]) => n + count, 0);
    return deck({ main, sideboard: side });
  };
  const sink = card('Sink Below', null, 'red');
  const crackle = card('Arcanic Crackle', null, 'red');
  const prev = (d: Deck) => version([], { id: 'v1', name: 'V1', deck: d });
  const next = (d: Deck) => version([], { id: 'v2', name: 'V2', deck: d });

  it('no changes block without previous', () => {
    expect(versionHtml(next(withMain([[3, sink]])))).not.toContain('deck-version__changes');
    expect(versionHtml(next(withMain([[3, sink]])), null)).not.toContain('deck-version__changes');
  });

  it('changes line lists ins then outs', () => {
    const html = versionHtml(next(withMain([[2, sink], [1, crackle]])), prev(withMain([[3, sink]])));
    expect(text(html)).toContain('Changes from V1: +1 Arcanic Crackle (red) · −1 Sink Below (red)');
    expect(html).toContain('<span class="change-in">+1 Arcanic Crackle (red)</span>');
    expect(html).toContain('<span class="change-out">−1 Sink Below (red)</span>');
    expect(html).not.toContain('Sideboard: ');
  });

  it('deck unchanged but sideboard changed', () => {
    const html = versionHtml(next(withMain([[3, sink]], [[1, crackle]])), prev(withMain([[3, sink]])));
    expect(html).toContain('Deck unchanged from V1');
    expect(text(html)).toContain('Sideboard: +1 Arcanic Crackle (red)');
    expect(text(html)).not.toContain(' · ');
  });

  it('identical decks say No changes', () => {
    const html = versionHtml(next(withMain([[3, sink]])), prev(withMain([[3, sink]])));
    expect(html).toContain('No changes from V1');
    expect(html).not.toContain('Sideboard:');
  });

  it('changes block sits after the FaBrary link and before the details', () => {
    const html = versionHtml(next(withMain([[3, sink]])), prev(withMain([[2, sink]])));
    const fabrary = html.indexOf('deck-version__fabrary');
    const changes = html.indexOf('deck-version__changes');
    const details = html.indexOf('<details');
    expect(fabrary).toBeGreaterThan(-1);
    expect(changes).toBeGreaterThan(fabrary);
    expect(details).toBeGreaterThan(changes);
  });

  it('escapes names in changes', () => {
    const html = versionHtml(next(withMain([[1, card('A & B', null, 'red')]])), prev(withMain([])));
    expect(html).toContain('+1 A &amp; B (red)');
  });
});

const guide = (overrides: Partial<SideboardGuide> = {}): SideboardGuide => ({
  opponent: 'Briar',
  in: [
    { count: 2, card: card('Arcanic Crackle', null, 'red') },
    { count: 1, card: card('Fate Foreseen', null, 'red') },
  ],
  out: [{ count: 3, card: card('Sink Below', null, 'red') }],
  deck: 'v1',
  date: '2026-12-02',
  ...overrides,
});

describe('sideboardTableHtml', () => {
  it('sideboard table lists in and out lines', () => {
    const html = sideboardTableHtml([guide()]);
    expect(html).toContain('<div class="sideboard-block">');
    expect(html).toContain('<table class="sideboard-table">');
    expect(html).toContain('<td>Briar</td>');
    expect(html).toContain('2x Arcanic Crackle (red)<br>1x Fate Foreseen (red)');
    expect(html).toContain('<td>3x Sink Below (red)</td>');
    expect(html).toContain('<td>v1</td>');
  });

  it('sideboard table escapes notes', () => {
    const html = sideboardTableHtml([guide({ note: '<b>fast</b> & "loud"' })]);
    expect(html).toContain('&lt;b&gt;fast&lt;/b&gt; &amp; &quot;loud&quot;');
    expect(html).not.toContain('<b>fast</b>');
  });
});

describe('versionHtml sideboard guide', () => {
  it('version block lists its sideboard guide inside the details', () => {
    const html = versionHtml(version([game()], { sideboardGuide: [guide()] }));
    const details = html.indexOf('<details class="deck-version__list">');
    const opponents = html.indexOf('deck-version__opponents');
    const sideboard = html.indexOf('<div class="deck-version__sideboard"><h4>Sideboard guide</h4>');
    const deckBlock = html.indexOf('deck-block');
    expect(details).toBeGreaterThan(-1);
    expect(sideboard).toBeGreaterThan(opponents);
    expect(opponents).toBeGreaterThan(details);
    expect(deckBlock).toBeGreaterThan(sideboard);
    expect(html).toContain('sideboard-table');
  });

  it('no sideboard guide heading when the version has none', () => {
    const html = versionHtml(version([game()]));
    expect(html).not.toContain('Sideboard guide');
    expect(html).not.toContain('sideboard-table');
  });
});
