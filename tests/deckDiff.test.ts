import { describe, expect, it } from 'vitest';
import type { Card, Pitch } from '../src/lib/cards';
import type { Deck, DeckEntry, DeckSection } from '../src/lib/deck';
import { cardLabel, diffDecks } from '../src/lib/deckDiff';

const card = (name: string, pitch: Pitch | null = null): Card => ({ name, pitch, types: [], imageUrl: null });

const section = (entries: DeckEntry[] = []): DeckSection => ({
  red: entries.filter((e) => e.card.pitch === 'red'),
  yellow: entries.filter((e) => e.card.pitch === 'yellow'),
  blue: entries.filter((e) => e.card.pitch === 'blue'),
  none: entries.filter((e) => e.card.pitch === null),
  count: entries.reduce((n, e) => n + e.count, 0),
});

const hero = card('Viserai, Rune Blood');
const hood = card('Nullrune Hood');
const ironweave = card('Aether Ironweave');
const sinkRed = card('Sink Below', 'red');
const sinkBlue = card('Sink Below', 'blue');

const deck = (main: DeckEntry[] = [], overrides: Partial<Deck> = {}): Deck => ({
  hero,
  equipment: [{ count: 1, card: hood }],
  main: section(main),
  sideboard: section(),
  ...overrides,
});

describe('diffDecks', () => {
  it('identical decks have no changes', () => {
    const d = deck([{ count: 3, card: sinkRed }]);
    expect(diffDecks(d, d)).toEqual({ deck: { in: [], out: [] }, sideboard: { in: [], out: [] } });
  });

  it('count increase is an in', () => {
    const diff = diffDecks(deck([{ count: 2, card: sinkRed }]), deck([{ count: 3, card: sinkRed }]));
    expect(diff.deck.in).toEqual([{ card: sinkRed, count: 1 }]);
    expect(diff.deck.out).toEqual([]);
  });

  it('pitch change is an in and an out', () => {
    const diff = diffDecks(deck([{ count: 3, card: sinkRed }]), deck([{ count: 3, card: sinkBlue }]));
    expect(diff.deck.in).toEqual([{ card: sinkBlue, count: 3 }]);
    expect(diff.deck.out).toEqual([{ card: sinkRed, count: 3 }]);
  });

  it('equipment and hero count as deck', () => {
    const diff = diffDecks(deck(), deck([], { equipment: [{ count: 1, card: ironweave }] }));
    expect(diff.deck.in).toEqual([{ card: ironweave, count: 1 }]);
    expect(diff.deck.out).toEqual([{ card: hood, count: 1 }]);
    const heroSwap = diffDecks(deck(), deck([], { hero: card('Kano') }));
    expect(heroSwap.deck.in).toEqual([{ card: card('Kano'), count: 1 }]);
    expect(heroSwap.deck.out).toEqual([{ card: hero, count: 1 }]);
  });

  it('sideboard is diffed separately', () => {
    const diff = diffDecks(deck(), deck([], { sideboard: section([{ count: 2, card: sinkBlue }]) }));
    expect(diff.deck).toEqual({ in: [], out: [] });
    expect(diff.sideboard.in).toEqual([{ card: sinkBlue, count: 2 }]);
  });

  it('sorted by name then pitch', () => {
    const next = deck([
      { count: 1, card: card('Zap', 'red') },
      { count: 1, card: sinkBlue },
      { count: 1, card: card('Sink Below', 'yellow') },
      { count: 1, card: sinkRed },
      { count: 1, card: card('Arcanic Crackle', 'red') },
    ]);
    const labels = diffDecks(deck(), next).deck.in.map((c) => cardLabel(c.card));
    expect(labels).toEqual(['Arcanic Crackle (red)', 'Sink Below (red)', 'Sink Below (yellow)', 'Sink Below (blue)', 'Zap (red)']);
  });

  it('cardLabel', () => {
    expect(cardLabel(sinkRed)).toBe('Sink Below (red)');
    expect(cardLabel(hood)).toBe('Nullrune Hood');
  });
});
