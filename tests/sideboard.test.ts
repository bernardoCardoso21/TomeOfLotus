import { describe, expect, it } from 'vitest';
import { buildCardIndex } from '../src/lib/cards';
import { parseDeckText, resolveDeck } from '../src/lib/deck';
import { checkSideboard, parseSideboardBlock } from '../src/lib/sideboard';
import raw from './fixtures/cards.json';

const cards = buildCardIndex(raw);
const ctx = 'src/content/articles/viserai/article.md: section "## 2026-12-02"';
const deckFile = 'src/content/articles/viserai/decks/v1.txt';

const deck = resolveDeck(
  parseDeckText(`1x Viserai, Rune Blood
1x Nebula Blade
3x Snatch (red)
2x Sink Below
Sideboard
2x Snatch (blue)
1x Snatch (yellow)
`),
  cards,
  deckFile,
);

const parse = (yaml: string) => parseSideboardBlock(yaml, ctx, cards);
const check = (yaml: string) => checkSideboard(parse(yaml)[0], deck, `${ctx}: sideboard 1`, deckFile);
const lines = (ls: { count: number; card: { name: string; pitch: string | null } }[]) =>
  ls.map((l) => [l.count, l.card.name, l.card.pitch]);

describe('sideboard', () => {
  it('parses counts, default count 1 and pitch', () => {
    const [guide] = parse(`- opponent: Aurora, Shooting Star
  in: [2x Snatch (blue), Snatch (yellow)]
  out: [2 Sink Below, Snatch (red)]
  note: Race them
  deck: v1
`);
    expect(guide.opponent).toBe('Aurora');
    expect(lines(guide.in)).toEqual([
      [2, 'Snatch', 'blue'],
      [1, 'Snatch', 'yellow'],
    ]);
    expect(lines(guide.out)).toEqual([
      [2, 'Sink Below', 'red'],
      [1, 'Snatch', 'red'],
    ]);
    expect(guide.note).toBe('Race them');
    expect(guide.deck).toBe('v1');
  });

  it('unknown key fails naming the entry', () => {
    expect(() => parse(`- opponent: Kano\n  inn: [Snatch (blue)]\n  out: [Sink Below]\n`)).toThrow(
      `${ctx}: sideboard 1: unknown key "inn"`,
    );
  });

  it('unequal swap fails', () => {
    expect(() => parse(`- opponent: Kano\n  in: [2x Snatch (blue)]\n  out: [Sink Below]\n`)).toThrow(
      `${ctx}: sideboard 1: brings in 2 cards but takes out 1`,
    );
  });

  it('in count above sideboard fails', () => {
    expect(() => check(`- opponent: Kano\n  in: [2x Snatch (yellow)]\n  out: [2x Sink Below]\n`)).toThrow(
      `${ctx}: sideboard 1: Snatch (yellow): only 1 in the sideboard of ${deckFile}`,
    );
  });

  it('in card not in sideboard fails', () => {
    expect(() => check(`- opponent: Kano\n  in: [Snatch (red)]\n  out: [Sink Below]\n`)).toThrow(
      `${ctx}: sideboard 1: Snatch (red) is not in the sideboard of ${deckFile}`,
    );
  });

  it('out card not in deck fails', () => {
    expect(() => check(`- opponent: Kano\n  in: [Snatch (yellow)]\n  out: [Snatch (blue)]\n`)).toThrow(
      `${ctx}: sideboard 1: Snatch (blue) is not in the deck of ${deckFile}`,
    );
  });

  it('equipment can be taken out', () => {
    expect(() => check(`- opponent: Kano\n  in: [Snatch (yellow)]\n  out: [Nebula Blade]\n`)).not.toThrow();
  });
});
