import type { Card } from './cards';
import type { Deck, DeckEntry, DeckSection } from './deck';

export interface CardCount {
  card: Card;
  count: number;
}

export interface CardDelta {
  in: CardCount[];
  out: CardCount[];
}

export interface DeckDiff {
  deck: CardDelta;
  sideboard: CardDelta;
}

const PITCH_ORDER = ['red', 'yellow', 'blue', null];

export function cardLabel(card: Card): string {
  return card.pitch ? `${card.name} (${card.pitch})` : card.name;
}

const sectionEntries = (s: DeckSection): DeckEntry[] => [...s.red, ...s.yellow, ...s.blue, ...s.none];

function tally(entries: DeckEntry[]): Map<string, CardCount> {
  const counts = new Map<string, CardCount>();
  for (const { card, count } of entries) {
    const key = `${card.name}\u0000${card.pitch ?? ''}`;
    const existing = counts.get(key);
    if (existing) existing.count += count;
    else counts.set(key, { card, count });
  }
  return counts;
}

const compare = (a: CardCount, b: CardCount) =>
  a.card.name.localeCompare(b.card.name) || PITCH_ORDER.indexOf(a.card.pitch) - PITCH_ORDER.indexOf(b.card.pitch);

function delta(prev: DeckEntry[], next: DeckEntry[]): CardDelta {
  const before = tally(prev);
  const after = tally(next);
  const result: CardDelta = { in: [], out: [] };
  for (const [key, a] of after) {
    const change = a.count - (before.get(key)?.count ?? 0);
    if (change > 0) result.in.push({ card: a.card, count: change });
  }
  for (const [key, b] of before) {
    const change = b.count - (after.get(key)?.count ?? 0);
    if (change > 0) result.out.push({ card: b.card, count: change });
  }
  result.in.sort(compare);
  result.out.sort(compare);
  return result;
}

const deckEntries = (d: Deck): DeckEntry[] => [
  ...(d.hero ? [{ count: 1, card: d.hero }] : []),
  ...d.equipment,
  ...sectionEntries(d.main),
];

export function diffDecks(prev: Deck, next: Deck): DeckDiff {
  return {
    deck: delta(deckEntries(prev), deckEntries(next)),
    sideboard: delta(sectionEntries(prev.sideboard), sectionEntries(next.sideboard)),
  };
}
