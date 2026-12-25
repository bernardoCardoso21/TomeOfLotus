import { describe, expect, it } from 'vitest';
import { buildCardIndex } from '../src/lib/cards';
import { parseGameBlock } from '../src/lib/games';
import raw from './fixtures/cards.json';

const cards = buildCardIndex(raw);

describe('parseGameBlock', () => {
  const context = 'src/content/articles/viserai/article.md: section "## 2026-12-02 | First Armory"';
  const block = (text: string) => parseGameBlock(text, context, cards, '2026-12-02');

  it('date defaults to the section date', () => {
    expect(block('- { opponent: Kano, order: first, result: W }')).toEqual([
      { date: '2026-12-02', opponent: 'Kano', order: 'first', result: 'W', opponentImage: 'https://example.com/kano.webp' },
    ]);
  });

  it('opponentImage is the resolved hero image', () => {
    expect(block('- { opponent: kano, order: first, result: W }')[0].opponentImage).toBe('https://example.com/kano.webp');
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

  it('opponent "aurora" and "Aurora, Shooting Star" both normalize to "Aurora"', () => {
    const text = `- { opponent: aurora, order: first, result: W }
- { opponent: "Aurora, Shooting Star", order: first, result: W }
`;
    expect(block(text).map((g) => g.opponent)).toEqual(['Aurora', 'Aurora']);
  });

  it('impossible date 2026-02-30 fails', () => {
    expect(() => block('- { date: 2026-02-30, opponent: Kano, order: first, result: W }')).toThrow(
      /game 1: date must be a real date in YYYY-MM-DD form/,
    );
  });

  it('unknown opponent fails naming the game number', () => {
    expect(() => block('- { opponent: Nobody, order: first, result: W }')).toThrow(/game 1: unknown hero "Nobody"/);
  });

  it('a non-list block fails', () => {
    expect(() => block('opponent: Kano\n')).toThrow(/expected a list of games/);
  });

  it('bad result fails', () => {
    expect(() => block('- { opponent: Kano, order: first, result: D }')).toThrow(/game 1: result must be "W" or "L"/);
  });
});
