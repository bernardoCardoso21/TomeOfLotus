import { describe, expect, it } from 'vitest';
import { buildCardIndex } from '../src/lib/cards';
import { buildJournal } from '../src/lib/journal';
import raw from './fixtures/cards.json';

const cards = buildCardIndex(raw);
const file = 'src/content/articles/viserai/article.md';
const dir = 'src/content/articles/viserai';

const deckText = (id: string, name?: string) =>
  `${name ? `Name: ${name}\n` : ''}Fabrary: https://fabrary.net/decks/${id.toUpperCase()}
1x Viserai, Rune Blood
1x Nebula Blade
3x Snatch (red)
2x Sink Below
`;

const fence = '```';
const deck = (id: string) => `${fence}deck ${id}\n${fence}`;
const games = (...lines: string[]) => `${fence}games\n${lines.join('\n')}\n${fence}`;
const g = (opponent: string, result: 'W' | 'L', extra = '') =>
  `- { opponent: ${opponent}, order: first, result: ${result}${extra} }`;
const sbDeckText = (id: string) => `${deckText(id)}Sideboard\n2x Snatch (blue)\n1x Snatch (yellow)\n`;
const sideboard = (...entries: string[]) => `${fence}sideboard\n${entries.join('\n')}\n${fence}`;
const sb = (opponent: string, card = 'Snatch (blue)', extra = '') =>
  `- { opponent: ${opponent}, in: [${card}], out: [Sink Below]${extra} }`;
const sbFiles = { 'v1.txt': sbDeckText('v1'), 'v2.txt': sbDeckText('v2') };

const build = (markdown: string, deckFiles: Record<string, string> = { 'v1.txt': deckText('v1', 'Runes') }) =>
  buildJournal({ file, markdown, deckFiles }, cards);

describe('journal', () => {
  it('builds a version introduced in a section', () => {
    const j = build(`## 2026-12-02 | Start\n\n${deck('v1')}\n\n${games(g('Kano', 'W'), g('Aurora', 'L'))}\n`);
    expect(j.versions).toHaveLength(1);
    const v = j.versions[0];
    expect(v.id).toBe('v1');
    expect(v.name).toBe('Runes');
    expect(v.sectionId).toBe('entry-2026-12-02');
    expect(v.fabrary).toBe('https://fabrary.net/decks/V1');
    expect(v.file).toBe(`${dir}/decks/v1.txt`);
    expect(v.deck.hero?.name).toBe('Viserai, Rune Blood');
    expect(v.stats.overall).toMatchObject({ wins: 1, losses: 1 });
    expect(v.games.map((x) => x.deck)).toEqual(['v1', 'v1']);
    expect(j.games.map((x) => x.deck)).toEqual(['v1', 'v1']);
    expect(j.games[0].date).toBe('2026-12-02');
  });

  it('name falls back to the id without a Name: line', () => {
    const j = build(`## 2026-12-02\n${deck('v1')}\n`, { 'v1.txt': deckText('v1') });
    expect(j.versions[0].name).toBe('v1');
  });

  it('games go to the latest version introduced before them', () => {
    const md = [
      `## 2026-12-16\n${games(g('Kano', 'W'))}`,
      `## 2026-12-09\n${deck('v2')}`,
      `## 2026-12-02\n${deck('v1')}\n${games(g('Aurora', 'L'))}`,
    ].join('\n\n');
    const j = build(md, { 'v1.txt': deckText('v1'), 'v2.txt': deckText('v2') });
    expect(j.games.map((x) => [x.opponent, x.deck])).toEqual([
      ['Aurora', 'v1'],
      ['Kano', 'v2'],
    ]);
    expect(j.versions.map((v) => v.id)).toEqual(['v1', 'v2']);
  });

  it('same-date sections attribute in file order', () => {
    const md = [
      `## 2026-12-09 | Games\n${games(g('Kano', 'W'))}`,
      `## 2026-12-09 | New list\n${deck('v2')}`,
      `## 2026-12-02\n${deck('v1')}`,
    ].join('\n\n');
    const j = build(md, { 'v1.txt': deckText('v1'), 'v2.txt': deckText('v2') });
    expect(j.games[0].deck).toBe('v1');
    expect(j.versions[1].sectionId).toBe('entry-2026-12-09-2');
  });

  it('a marker earlier in the same section counts', () => {
    const md = [`## 2026-12-09\n${deck('v2')}\n${games(g('Kano', 'W'))}`, `## 2026-12-02\n${deck('v1')}`].join('\n\n');
    const j = build(md, { 'v1.txt': deckText('v1'), 'v2.txt': deckText('v2') });
    expect(j.games[0].deck).toBe('v2');
  });

  it('deck key overrides attribution', () => {
    const md = [
      `## 2026-12-09\n${deck('v2')}\n${games(g('Kano', 'W', ', deck: v1'), g('Aurora', 'W'))}`,
      `## 2026-12-02\n${deck('v1')}`,
    ].join('\n\n');
    const j = build(md, { 'v1.txt': deckText('v1'), 'v2.txt': deckText('v2') });
    expect(j.games.map((x) => x.deck)).toEqual(['v1', 'v2']);
    expect(j.versions[0].games.map((x) => x.opponent)).toEqual(['Kano']);
  });

  it('blocks are in source order', () => {
    const md = [
      `## 2026-12-09\n${games(g('Kano', 'W'))}\n${deck('v2')}`,
      `## 2026-12-02\n${deck('v1')}\n${games(g('Aurora', 'L'))}`,
    ].join('\n\n');
    const j = build(md, { 'v1.txt': deckText('v1'), 'v2.txt': deckText('v2') });
    expect(
      j.blocks.map((b) => [b.kind, b.sectionId, b.kind === 'deck' ? b.version : 'games' in b ? b.games.map((x) => x.deck).join() : '']),
    ).toEqual([
      ['games', 'entry-2026-12-09', 'v1'],
      ['deck', 'entry-2026-12-09', 'v2'],
      ['deck', 'entry-2026-12-02', 'v1'],
      ['games', 'entry-2026-12-02', 'v1'],
    ]);
    const first = j.blocks[0];
    expect(first.kind === 'games' && first.sectionDate).toBe('2026-12-09');
  });

  it('updated is the newest section or game date', () => {
    const j = build(`## 2026-12-19\n${deck('v1')}\n${games(g('Kano', 'W', ', date: 2026-12-20'))}\n`);
    expect(j.updated).toBe('2026-12-20');
  });

  it('CRLF article parses the same as LF', () => {
    const md = `## 2026-12-02\n${deck('v1')}\n${games(g('Kano', 'W'))}\n`;
    expect(build(md.replace(/\n/g, '\r\n'))).toEqual(build(md));
  });

  it('code fences of other languages are skipped', () => {
    const md = `## 2026-12-02\n${deck('v1')}\n${fence}text\n${games(g('Kano', 'W'))}\n${fence}\n`;
    const j = build(md);
    expect(j.games).toEqual([]);
    expect(j.blocks.map((b) => b.kind)).toEqual(['deck']);
  });

  it('sideboard block attaches to the current version', () => {
    const md = [`## 2026-12-09\n${deck('v2')}\n${sideboard(sb('Kano'))}`, `## 2026-12-02\n${deck('v1')}`].join('\n\n');
    const j = build(md, sbFiles);
    const [v1, v2] = j.versions;
    expect(v1.sideboardGuide).toEqual([]);
    expect(v2.sideboardGuide).toHaveLength(1);
    expect(v2.sideboardGuide[0]).toMatchObject({ opponent: 'Kano', deck: 'v2', date: '2026-12-09' });
    expect(v2.sideboardGuide[0].in.map((l) => [l.count, l.card.name, l.card.pitch])).toEqual([[1, 'Snatch', 'blue']]);
  });

  it('sideboard deck key overrides the current version', () => {
    const md = [
      `## 2026-12-09\n${deck('v2')}\n${sideboard(sb('Kano', 'Snatch (blue)', ', deck: v1'))}`,
      `## 2026-12-02\n${deck('v1')}`,
    ].join('\n\n');
    const j = build(md, sbFiles);
    expect(j.versions[0].sideboardGuide.map((x) => x.deck)).toEqual(['v1']);
    expect(j.versions[1].sideboardGuide).toEqual([]);
  });

  it('later guide for the same opponent replaces the earlier in sideboardGuide', () => {
    const md = [
      `## 2026-12-16\n${sideboard(sb('Kano', 'Snatch (yellow)'))}`,
      `## 2026-12-09\n${sideboard(sb('Kano'), sb('Aurora'))}`,
      `## 2026-12-02\n${deck('v1')}`,
    ].join('\n\n');
    const j = build(md, { 'v1.txt': sbDeckText('v1') });
    expect(j.versions[0].sideboardGuide.map((x) => [x.opponent, x.date, x.in[0].card.pitch])).toEqual([
      ['Aurora', '2026-12-09', 'blue'],
      ['Kano', '2026-12-16', 'yellow'],
    ]);
  });

  it('sideboard blocks appear in journal.blocks in source order', () => {
    const md = [
      `## 2026-12-09\n${sideboard(sb('Kano'))}\n${games(g('Kano', 'W'))}`,
      `## 2026-12-02\n${deck('v1')}\n${sideboard(sb('Aurora'))}`,
    ].join('\n\n');
    const j = build(md, { 'v1.txt': sbDeckText('v1') });
    expect(j.blocks.map((b) => [b.kind, b.sectionId])).toEqual([
      ['sideboard', 'entry-2026-12-09'],
      ['games', 'entry-2026-12-09'],
      ['deck', 'entry-2026-12-02'],
      ['sideboard', 'entry-2026-12-02'],
    ]);
    const first = j.blocks[0];
    expect(first.kind === 'sideboard' && first.guides.map((x) => [x.opponent, x.deck])).toEqual([['Kano', 'v1']]);
  });

  it('versions without guides have an empty sideboardGuide', () => {
    const j = build(`## 2026-12-02\n${deck('v1')}\n${games(g('Kano', 'W'))}\n`);
    expect(j.versions[0].sideboardGuide).toEqual([]);
  });

  describe('errors', () => {
    const expectError = (fn: () => unknown, message: string) => expect(fn).toThrow(message);

    it('sideboard before any version fails', () => {
      expectError(
        () => build(`## 2026-12-02\n${sideboard(sb('Kano'))}\n${deck('v1')}`, { 'v1.txt': sbDeckText('v1') }),
        `${file}: section "## 2026-12-02": sideboard 1: no deck version introduced yet`,
      );
    });

    it('sideboard with unknown deck key fails', () => {
      expectError(
        () =>
          build(`## 2026-12-02\n${deck('v1')}\n${sideboard(sb('Kano', 'Snatch (blue)', ', deck: v9'))}`, {
            'v1.txt': sbDeckText('v1'),
          }),
        `${file}: section "## 2026-12-02": sideboard 1: unknown deck version "v9"`,
      );
    });

    it('sideboard card missing from the version sideboard fails naming the version file', () => {
      expectError(
        () => build(`## 2026-12-02\n${deck('v1')}\n${sideboard(sb('Kano'))}`),
        `${file}: section "## 2026-12-02": sideboard 1: Snatch (blue) is not in the sideboard of ${dir}/decks/v1.txt`,
      );
    });

    it('game before any version fails', () => {
      expectError(
        () => build(`## 2026-12-02\n${games(g('Kano', 'W'))}\n${deck('v1')}`),
        `${file}: section "## 2026-12-02": game 1: no deck version introduced yet; add a deck block or a "deck:" key`,
      );
    });

    it('unknown deck key fails', () => {
      expectError(
        () => build(`## 2026-12-02\n${deck('v1')}\n${games(g('Kano', 'W'), g('Kano', 'W', ', deck: v9'))}`),
        `${file}: section "## 2026-12-02": game 2: unknown deck version "v9"`,
      );
    });

    it('deck block naming a missing file fails', () => {
      expectError(
        () => build(`## 2026-12-02\n${deck('v1')}\n${deck('v3')}`),
        `${file}: section "## 2026-12-02": deck block "v3": ${dir}/decks/v3.txt not found`,
      );
    });

    it('version introduced twice fails', () => {
      expectError(
        () => build(`## 2026-12-09\n${deck('v1')}\n\n## 2026-12-02 | First\n${deck('v1')}`),
        `${file}: section "## 2026-12-09": version "v1" is already introduced in section "## 2026-12-02 | First"`,
      );
    });

    it('unused deck file fails naming the deck file', () => {
      expectError(
        () => build(`## 2026-12-02\n${deck('v1')}`, { 'v1.txt': deckText('v1'), 'v3.txt': deckText('v3') }),
        `${dir}/decks/v3.txt: no section introduces this version; add a "${fence}deck v3" block`,
      );
    });

    it('bad deck file name fails', () => {
      expectError(
        () => build(`## 2026-12-02\n${deck('v1')}`, { 'v1.txt': deckText('v1'), 'V 2.txt': deckText('v2') }),
        `${dir}/decks/V 2.txt: file name must use only a-z, 0-9 and -`,
      );
    });

    it('non-empty deck block fails', () => {
      expectError(
        () => build(`## 2026-12-02\n${fence}deck v1\n3x Snatch (red)\n${fence}`),
        `${file}: section "## 2026-12-02": deck block "v1" must be empty; the list goes in decks/v1.txt`,
      );
    });

    it('deck block without id fails', () => {
      expectError(
        () => build(`## 2026-12-02\n${fence}deck\n${fence}`),
        `${file}: section "## 2026-12-02": deck block needs a version id, e.g. "${fence}deck v2"`,
      );
    });

    it('unclosed block fails', () => {
      expectError(
        () => build(`## 2026-12-02\n${deck('v1')}\n${fence}games\n${g('Kano', 'W')}\n`),
        `${file}: section "## 2026-12-02": unclosed games block`,
      );
    });

    it('deck file without FaBrary link fails naming the deck file', () => {
      expectError(
        () => build(`## 2026-12-02\n${deck('v1')}`, { 'v1.txt': '1x Viserai, Rune Blood\n' }),
        `${dir}/decks/v1.txt: no FaBrary link`,
      );
    });
  });

  it('sections lists every section newest first with id, date and subtitle', () => {
    const md = [`## 2026-12-01 | Start
${deck('v1')}`, `## 2026-12-03`, `## 2026-12-03 | Evening`].join('\n\n');
    expect(build(md).sections.map(({ id, date, subtitle }) => ({ id, date, subtitle }))).toEqual([
      { id: 'entry-2026-12-03', date: '2026-12-03', subtitle: null },
      { id: 'entry-2026-12-03-2', date: '2026-12-03', subtitle: 'Evening' },
      { id: 'entry-2026-12-01', date: '2026-12-01', subtitle: 'Start' },
    ]);
  });

  it('section version is the deck current at its end', () => {
    const md = [
      `## 2026-12-01
${deck('v1')}`,
      `## 2026-12-03
${games(g('Kano', 'W'))}`,
      `## 2026-12-05
${games(g('Kano', 'L'))}
${deck('v2')}`,
      `## 2026-12-07`,
    ].join('\n\n');
    const j = build(md, { 'v1.txt': deckText('v1'), 'v2.txt': deckText('v2') });
    expect(j.sections.map((s) => [s.date, s.version])).toEqual([
      ['2026-12-07', 'v2'],
      ['2026-12-05', 'v2'],
      ['2026-12-03', 'v1'],
      ['2026-12-01', 'v1'],
    ]);
  });

  it('sections before any deck version have version null', () => {
    const md = [`## 2026-12-01 | Notes`, `## 2026-12-02
${deck('v1')}`].join('\n\n');
    expect(build(md).sections.map((s) => s.version)).toEqual(['v1', null]);
  });

  it('journal games carry opponentImage', () => {
    const j = build(`## 2026-12-02
${deck('v1')}
${games(g('Kano', 'W'))}`);
    expect(j.games[0].opponentImage).toBe('https://example.com/kano.webp');
    expect(j.blocks.find((b) => b.kind === 'games')).toMatchObject({ games: [{ opponentImage: 'https://example.com/kano.webp' }] });
  });
});
