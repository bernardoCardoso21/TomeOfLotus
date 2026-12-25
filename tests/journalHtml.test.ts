import { describe, expect, it } from 'vitest';
import type { Card } from '../src/lib/cards';
import type { Deck, DeckSection } from '../src/lib/deck';
import type { DeckVersion, Journal, JournalGame } from '../src/lib/journal';
import { deckPanelHtml, gamesListHtml, journalTopHtml, sideboardTableHtml, versionHtml } from '../src/lib/journalHtml';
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

const section = (groups: Partial<Omit<DeckSection, 'count'>>): DeckSection => {
  const out = { ...emptySection(), ...groups };
  out.count = [out.red, out.yellow, out.blue, out.none].flat().reduce((n, e) => n + e.count, 0);
  return out;
};

describe('deckPanelHtml', () => {
  it('panel shows hero avatar, deck name, hero name and FaBrary link', () => {
    const html = deckPanelHtml(version([]));
    expect(html).toContain('<section class="deck-panel" id="deck-v1">');
    expect(html).toContain('<img class="hero-avatar" src="https://img.test/Viserai, Rune Blood.png" alt="Viserai, Rune Blood">');
    expect(html).toContain('<h3 class="deck-panel__name">Viserai v1</h3>');
    expect(html).toContain('<p class="deck-panel__hero">Viserai, Rune Blood</p>');
    expect(html).toContain('<a class="deck-panel__fabrary" href="https://fabrary.net/decks/AAA">View on FaBrary</a>');
  });

  it('id overrides the section id', () => {
    expect(deckPanelHtml(version([]), 'current-deck')).toContain('<section class="deck-panel" id="current-deck">');
  });

  it('panel shows the record line and opponents', () => {
    const html = deckPanelHtml(version([game(), game({ opponent: 'Kano' }), game({ order: 'second', result: 'L' })]));
    expect(html).toContain('<p class="deck-panel__record">Record 2-1 (67%) · Going first 2-0 (100%) · Going second 0-1 (0%)</p>');
    expect(html).toContain('vs Dorinthea 1-1 (50%)');
  });

  it('panel with no games says No games yet and has no opponents list', () => {
    const html = deckPanelHtml(version([]));
    expect(html).toContain('No games yet');
    expect(html).not.toContain('deck-version__opponents');
  });

  it('panel lists cards in one grid ordered red, yellow, blue, none with count badges', () => {
    const main = section({
      none: [{ count: 1, card: card('None Card') }],
      blue: [{ count: 1, card: card('Blue Card') }],
      red: [{ count: 3, card: card('Red Card') }],
      yellow: [{ count: 2, card: card('Yellow Card', null) }],
    });
    const html = deckPanelHtml(version([], { deck: deck({ main }) }));
    const grid = html.slice(html.indexOf('<h4>Deck, 7 cards</h4>'));
    expect(grid.match(/<div class="card-grid/g)).toHaveLength(1);
    const order = ['alt="Red Card"', 'Yellow Card</div>', 'alt="Blue Card"', 'alt="None Card"'].map((s) => grid.indexOf(s));
    expect(order.every((n) => n > -1)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(html).toContain('<figure class="card"><img src="https://img.test/Red Card.png" alt="Red Card" loading="lazy"><span class="card-count">3</span></figure>');
    expect(html).toContain('<figure class="card"><div class="card-placeholder">Yellow Card</div><span class="card-count">2</span></figure>');
    expect(html).toContain('<div class="card-grid card-grid--small">');
  });

  it('panel headings count cards', () => {
    const main = section({ red: [{ count: 60, card: card('Red Card') }] });
    const sideboard = section({ blue: [{ count: 14, card: card('Blue Card') }] });
    const html = deckPanelHtml(version([], { deck: deck({ main, sideboard }) }));
    expect(html).toContain('<h4>Deck, 60 cards</h4>');
    expect(html).toContain('<h4>Sideboard, 14 cards</h4>');
    expect(html).not.toContain('Arena');
    expect(deckPanelHtml(version([]))).not.toContain('Sideboard,');
  });

  it('equipment with count 1 has no badge', () => {
    const equipment = [
      { count: 1, card: card('Nebula Blade') },
      { count: 2, card: card('Dagger') },
    ];
    const html = deckPanelHtml(version([], { deck: deck({ equipment }) }));
    expect(html).toContain('<h4>Arena</h4>');
    expect(html).toContain('<figure class="card"><img src="https://img.test/Nebula Blade.png" alt="Nebula Blade" loading="lazy"></figure>');
    expect(html).toContain('alt="Dagger" loading="lazy"><span class="card-count">2</span>');
  });

  it('deck and hero names are escaped', () => {
    const html = deckPanelHtml(version([], { name: 'Viserai <b>&</b>', deck: deck({ hero: card('Viserai <b>&</b>') }) }));
    expect(html).toContain('<h3 class="deck-panel__name">Viserai &lt;b&gt;&amp;&lt;/b&gt;</h3>');
    expect(html).toContain('<p class="deck-panel__hero">Viserai &lt;b&gt;&amp;&lt;/b&gt;</p>');
    expect(html).not.toContain('<b>');
  });
});

describe('versionHtml', () => {
  it('current version links to the top panel instead of repeating it', () => {
    const html = versionHtml(version([]), null, true);
    expect(html).toContain('<div class="deck-version" id="version-v1">');
    expect(html).toContain('<a href="#current-deck">Current deck, shown above</a>');
    expect(html).not.toContain('deck-panel');
  });

  it('older version shows its panel without charts or details', () => {
    const html = versionHtml(version([game(), game({ result: 'L' })]), null, false);
    expect(html).toContain('<section class="deck-panel" id="deck-v1">');
    expect(html).not.toContain('#current-deck');
    expect(html).not.toContain('<details');
    expect(html).not.toContain('chart');
  });
});

describe('gamesListHtml', () => {
  it('one row per game with portrait, opponent, order and result', () => {
    const html = gamesListHtml(
      [game({ opponentImage: 'https://img.test/dori.png' }), game({ opponent: 'Bravo', order: 'second' })],
      '2026-12-02',
    );
    expect(html.match(/<li class="game /g)).toHaveLength(2);
    expect(html).toContain('<img class="hero-avatar hero-avatar--small" src="https://img.test/dori.png" alt="">');
    expect(html).toContain('<span class="game__opponent">Dorinthea</span>');
    expect(html).toContain('<span class="game__opponent">Bravo</span>');
    expect(html).toContain('<span class="game__order">going first</span>');
    expect(html).toContain('<span class="game__order">going second</span>');
    expect(html).toContain('<span class="game__result">W</span>');
    expect(html.indexOf('Dorinthea')).toBeLessThan(html.indexOf('Bravo'));
  });

  it('rows are marked win or loss', () => {
    const html = gamesListHtml([game(), game({ result: 'L' })], '2026-12-02');
    expect(html).toContain('<li class="game game--win">');
    expect(html).toContain('<li class="game game--loss">');
    expect(html).toContain('<span class="game__result">L</span>');
  });

  it('meta shows event, note and deck, and the date only when it differs from the section date', () => {
    const html = gamesListHtml(
      [
        game({ event: 'Armory', note: 'Lost tempo turn 3' }),
        game({ date: '2026-12-03', deck: 'v2' }),
      ],
      '2026-12-02',
    );
    expect(html).toContain('<span class="game__meta">Armory · Lost tempo turn 3 · v1</span>');
    expect(html).toContain('<span class="game__meta">3 Dec 2026 · v2</span>');
    expect(html).not.toContain('2 Dec 2026');
  });

  it('no portrait img when the opponent has no image', () => {
    expect(gamesListHtml([game()], '2026-12-02')).not.toContain('<img');
  });

  it('event and note are escaped', () => {
    const html = gamesListHtml([game({ note: '5 < 6 & "ok"', event: '<script>' })], '2026-12-02');
    expect(html).toContain('5 &lt; 6 &amp; &quot;ok&quot;');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('subtotal stays', () => {
    const html = gamesListHtml([game(), game({ order: 'second', result: 'L' })], '2026-12-02');
    expect(html).toContain('<p class="games-subtotal">1-1 (50%)</p>');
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
    expect(versionHtml(next(withMain([[3, sink]])), null, false)).not.toContain('deck-version__changes');
  });

  it('changes line lists ins then outs', () => {
    const html = versionHtml(next(withMain([[2, sink], [1, crackle]])), prev(withMain([[3, sink]])), false);
    expect(text(html)).toContain('Changes from V1: +1 Arcanic Crackle (red) · −1 Sink Below (red)');
    expect(html).toContain('<span class="change-in">+1 Arcanic Crackle (red)</span>');
    expect(html).toContain('<span class="change-out">−1 Sink Below (red)</span>');
    expect(html).not.toContain('Sideboard: ');
  });

  it('deck unchanged but sideboard changed', () => {
    const html = versionHtml(next(withMain([[3, sink]], [[1, crackle]])), prev(withMain([[3, sink]])), false);
    expect(html).toContain('Deck unchanged from V1');
    expect(text(html)).toContain('Sideboard: +1 Arcanic Crackle (red)');
    expect(text(html)).not.toContain(' · ');
  });

  it('identical decks say No changes', () => {
    const html = versionHtml(next(withMain([[3, sink]])), prev(withMain([[3, sink]])), false);
    expect(html).toContain('No changes from V1');
    expect(html).not.toContain('Sideboard:');
  });

  it('older version shows changes then its panel', () => {
    const html = versionHtml(next(withMain([[3, sink]])), prev(withMain([[2, sink]])), false);
    const changes = html.indexOf('deck-version__changes');
    const panel = html.indexOf('<section class="deck-panel"');
    expect(changes).toBeGreaterThan(-1);
    expect(panel).toBeGreaterThan(changes);
  });

  it('current version shows changes then the link', () => {
    const html = versionHtml(next(withMain([[3, sink]])), prev(withMain([[2, sink]])), true);
    expect(html.indexOf('#current-deck')).toBeGreaterThan(html.indexOf('deck-version__changes'));
  });

  it('escapes names in changes', () => {
    const html = versionHtml(next(withMain([[1, card('A & B', null, 'red')]])), prev(withMain([])), false);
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

describe('deckPanelHtml sideboard guide', () => {
  it('panel lists its sideboard guide after the opponents', () => {
    const html = deckPanelHtml(version([game()], { sideboardGuide: [guide()] }));
    const opponents = html.indexOf('deck-version__opponents');
    const sideboard = html.indexOf('<div class="deck-version__sideboard"><h4>Sideboard guide</h4>');
    expect(opponents).toBeGreaterThan(html.indexOf('<h4>Deck,'));
    expect(sideboard).toBeGreaterThan(opponents);
    expect(html).toContain('sideboard-table');
  });

  it('no sideboard guide heading when the version has none', () => {
    const html = deckPanelHtml(version([game()]));
    expect(html).not.toContain('Sideboard guide');
    expect(html).not.toContain('sideboard-table');
  });
});

const journal = (overrides: Partial<Journal> = {}): Journal => ({
  versions: [],
  games: [],
  blocks: [],
  updated: null,
  sections: [],
  ...overrides,
});

describe('journalTopHtml', () => {
  it('record shows overall, going first and going second', () => {
    const games = [game(), game({ opponent: 'Kano' }), game({ order: 'second', result: 'L' })];
    const html = journalTopHtml(journal({ games }));
    expect(html).toContain('<section class="journal-record">');
    expect(html).toContain('Record 2-1 (67%) · 3 games');
    expect(html).toContain('Going first 2-0 (100%)');
    expect(html).toContain('Going second 0-1 (0%)');
  });

  it('no games: says No games yet, no matchups, no charts', () => {
    const html = journalTopHtml(journal());
    expect(html).toContain('No games yet');
    expect(html).not.toContain('Going first');
    expect(html).not.toContain('class="matchups"');
    expect(html).not.toContain('journal-charts');
  });

  it('matchups list each opponent with portrait, record and win rate, most games first', () => {
    const games = [
      game({ opponent: 'Kano', opponentImage: 'https://img.test/kano.png' }),
      game({ opponent: 'Dorinthea', opponentImage: 'https://img.test/dori.png', result: 'L' }),
      game({ opponent: 'Dorinthea', opponentImage: 'https://img.test/dori2.png' }),
    ];
    const html = journalTopHtml(journal({ games }));
    expect(html).toContain('<ul class="matchups">');
    const dori = html.indexOf('Dorinthea');
    const kano = html.indexOf('Kano');
    expect(dori).toBeGreaterThan(-1);
    expect(dori).toBeLessThan(kano);
    expect(html).toContain('<img class="hero-avatar hero-avatar--small" src="https://img.test/dori.png" alt="">');
    expect(html).not.toContain('dori2.png');
    expect(html).toContain('<span class="matchup__record">1-1</span>');
    expect(html).toContain('<span class="matchup__rate">50%</span>');
    expect(html).toContain('<span class="matchup__rate">100%</span>');
  });

  it('current deck panel uses the newest version with id current-deck', () => {
    const v1 = version([]);
    const v2 = version([], { id: 'v2', name: 'Viserai v2' });
    const html = journalTopHtml(journal({ versions: [v1, v2] }));
    expect(html).toContain('<h2>Current deck</h2>');
    expect(html).toContain('<section class="deck-panel" id="current-deck">');
    expect(html).toContain('<h3 class="deck-panel__name">Viserai v2</h3>');
    expect(html).not.toContain('<h3 class="deck-panel__name">Viserai v1</h3>');
  });

  it('no deck version: no current deck panel', () => {
    const html = journalTopHtml(journal());
    expect(html).not.toContain('Current deck');
    expect(html).not.toContain('deck-panel');
  });

  it('table of contents groups sections by version, newest first, linking to section ids', () => {
    const v1 = version([]);
    const v2 = version([], { id: 'v2', name: 'Viserai v2' });
    const sections = [
      { id: 'entry-2026-12-10', date: '2026-12-10', subtitle: 'League', version: 'v2' },
      { id: 'entry-2026-12-05', date: '2026-12-05', subtitle: null, version: 'v2' },
      { id: 'entry-2026-12-02', date: '2026-12-02', subtitle: null, version: 'v1' },
    ];
    const html = journalTopHtml(journal({ versions: [v1, v2], sections }));
    const toc = html.slice(html.indexOf('<nav class="toc">'));
    expect(toc).toContain('<a href="#entry-2026-12-10">10 Dec 2026 · League</a>');
    expect(toc).toContain('<a href="#entry-2026-12-05">5 Dec 2026</a>');
    expect(toc).toContain('<a href="#entry-2026-12-02">2 Dec 2026</a>');
    expect(toc.indexOf('Viserai v2')).toBeLessThan(toc.indexOf('entry-2026-12-10'));
    expect(toc.indexOf('entry-2026-12-05')).toBeLessThan(toc.indexOf('Viserai v1'));
    expect(toc.indexOf('Viserai v1')).toBeLessThan(toc.indexOf('entry-2026-12-02'));
    expect(toc.split('class="toc__group"').length - 1).toBe(2);
  });

  it('sections before any deck are grouped under No deck yet', () => {
    const sections = [
      { id: 'entry-2026-12-05', date: '2026-12-05', subtitle: null, version: 'v1' },
      { id: 'entry-2026-12-01', date: '2026-12-01', subtitle: null, version: null },
    ];
    const html = journalTopHtml(journal({ versions: [version([])], sections }));
    const toc = html.slice(html.indexOf('<nav class="toc">'));
    expect(toc.indexOf('No deck yet')).toBeGreaterThan(toc.indexOf('entry-2026-12-05'));
    expect(toc.indexOf('No deck yet')).toBeLessThan(toc.indexOf('entry-2026-12-01'));
  });

  it('subtitles and deck names are escaped in the table of contents', () => {
    const sections = [{ id: 'entry-2026-12-05', date: '2026-12-05', subtitle: '<b>R&D</b>', version: 'v1' }];
    const html = journalTopHtml(journal({ versions: [version([], { name: 'A <i>deck</i>' })], sections }));
    const toc = html.slice(html.indexOf('<nav class="toc">'));
    expect(toc).toContain('&lt;b&gt;R&amp;D&lt;/b&gt;');
    expect(toc).toContain('A &lt;i&gt;deck&lt;/i&gt;');
    expect(toc).not.toContain('<b>');
  });
});
