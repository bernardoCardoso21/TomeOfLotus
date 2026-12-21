import { describe, expect, it } from 'vitest';
import { buildCardIndex } from '../src/lib/cards';
import { parseGameBlock, parseGames } from '../src/lib/games';
import raw from './fixtures/cards.json';

const cards = buildCardIndex(raw);
const file = 'src/content/articles/viserai/games.yaml';

const parse = (text: string) => parseGames(text, file, cards);

describe('games', () => {
  it('parses a valid game with all fields', () => {
    const text = `- date: 2026-12-17
  opponent: Aurora
  order: first
  result: W
  event: Armory
  note: "Lost tempo turn 3"
`;
    expect(parse(text)).toEqual([
      { date: '2026-12-17', opponent: 'Aurora', order: 'first', result: 'W', event: 'Armory', note: 'Lost tempo turn 3' },
    ]);
  });

  it('event and note are optional', () => {
    const text = `- date: 2026-12-17
  opponent: Kano
  order: second
  result: L
- date: 2026-12-18
  opponent: Viserai
  order: first
  result: W
`;
    expect(parse(text)).toEqual([
      { date: '2026-12-17', opponent: 'Kano', order: 'second', result: 'L' },
      { date: '2026-12-18', opponent: 'Viserai', order: 'first', result: 'W' },
    ]);
  });

  it('empty text returns []', () => {
    expect(parse('')).toEqual([]);
    expect(parse('# no games yet\n')).toEqual([]);
  });

  it('opponent "aurora" and "Aurora, Shooting Star" both normalize to "Aurora"', () => {
    const text = `- { date: 2026-12-17, opponent: aurora, order: first, result: W }
- { date: 2026-12-18, opponent: "Aurora, Shooting Star", order: first, result: W }
`;
    expect(parse(text).map((g) => g.opponent)).toEqual(['Aurora', 'Aurora']);
  });

  it('bad order fails naming file and game number', () => {
    const text = `- { date: 2026-12-17, opponent: Kano, order: first, result: W }
- { date: 2026-12-18, opponent: Kano, order: third, result: W }
`;
    expect(() => parse(text)).toThrow(`${file}: game 2: order must be "first" or "second"`);
  });

  it('bad result fails naming file and game number', () => {
    const text = `- { date: 2026-12-17, opponent: Kano, order: first, result: D }`;
    expect(() => parse(text)).toThrow(`${file}: game 1: result must be "W" or "L"`);
  });

  it('impossible date 2026-02-30 fails', () => {
    const text = `- { date: 2026-02-30, opponent: Kano, order: first, result: W }`;
    expect(() => parse(text)).toThrow(`${file}: game 1: date must be a real date in YYYY-MM-DD form`);
  });

  it('unknown opponent fails naming file and game number', () => {
    const text = `- { date: 2026-12-17, opponent: Nobody, order: first, result: W }`;
    expect(() => parse(text)).toThrow(`${file}: game 1: unknown hero "Nobody"`);
  });

  it('a non-list document fails naming the file', () => {
    expect(() => parse('date: 2026-12-17\n')).toThrow(`${file}: expected a list of games`);
  });

  it('unknown keys fail', () => {
    const text = `- { date: 2026-12-17, opponent: Kano, order: first, result: W, deck: x }`;
    expect(() => parse(text)).toThrow(`${file}: game 1: unknown key "deck"`);
  });
});

describe('parseGameBlock', () => {
  const context = 'src/content/articles/viserai/article.md: section "## 2026-12-02 | First Armory"';
  const block = (text: string) => parseGameBlock(text, context, cards, '2026-12-02');

  it('date defaults to the section date', () => {
    expect(block('- { opponent: Kano, order: first, result: W }')).toEqual([
      { date: '2026-12-02', opponent: 'Kano', order: 'first', result: 'W' },
    ]);
  });

  it('explicit date wins', () => {
    expect(block('- { date: 2026-12-03, opponent: Kano, order: first, result: W }')[0].date).toBe('2026-12-03');
  });

  it('deck key is kept', () => {
    expect(block('- { opponent: Kano, order: first, result: W, deck: v2 }')[0].deck).toBe('v2');
  });

  it('deck must be a version id', () => {
    expect(() => block('- { opponent: Kano, order: first, result: W, deck: "V 2" }')).toThrow(
      /game 1: deck must be a version id/,
    );
  });

  it('unknown key fails naming context and game number', () => {
    expect(() => block('- { opponent: Kano, order: first, result: W, foo: 1 }')).toThrow(
      /^src\/content\/articles\/viserai\/article\.md: section .*: game 1: unknown key "foo"/,
    );
  });

  it('empty block returns []', () => {
    expect(block('')).toEqual([]);
  });

  it('bad result fails', () => {
    expect(() => block('- { opponent: Kano, order: first, result: D }')).toThrow(/game 1: result must be "W" or "L"/);
  });
});
