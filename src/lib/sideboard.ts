import { parse } from 'yaml';
import { heroShortName, type Card, type CardIndex, type Pitch } from './cards';
import type { Deck, DeckEntry, DeckSection } from './deck';

export interface SideboardLine {
  count: number;
  card: Card;
}

export interface BlockSideboard {
  opponent: string;
  in: SideboardLine[];
  out: SideboardLine[];
  note?: string;
  deck?: string;
}

export interface SideboardGuide extends BlockSideboard {
  deck: string;
  date: string;
}

const KEYS = new Set(['opponent', 'in', 'out', 'note', 'deck']);
const LINE = /^(?:(\d+)x?\s+)?(.+?)(?:\s+\((red|yellow|blue)\))?\s*$/i;

function parseLines(value: unknown, key: 'in' | 'out', context: string, cards: CardIndex): SideboardLine[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${context}: ${key} must be a non-empty list of cards`);
  }
  return value.map((item) => {
    if (typeof item !== 'string') throw new Error(`${context}: ${key} lines must be text like "2x Card Name (red)"`);
    const match = LINE.exec(item.trim());
    if (!match) throw new Error(`${context}: ${key} line "${item}" is not like "2x Card Name (red)"`);
    const count = match[1] === undefined ? 1 : Number(match[1]);
    if (count < 1) throw new Error(`${context}: ${key} line "${item}" needs a count of at least 1`);
    const pitch = match[3]?.toLowerCase() as Pitch | undefined;
    return { count, card: cards.find(match[2], pitch, context) };
  });
}

const total = (lines: SideboardLine[]) => lines.reduce((sum, l) => sum + l.count, 0);

export function parseSideboardBlock(yamlText: string, context: string, cards: CardIndex): BlockSideboard[] {
  let doc: unknown;
  try {
    doc = parse(yamlText);
  } catch (e) {
    throw new Error(`${context}: invalid YAML: ${(e as Error).message}`);
  }
  if (doc === null || doc === undefined) return [];
  if (!Array.isArray(doc)) throw new Error(`${context}: expected a list of sideboard swaps`);

  return doc.map((item, i) => {
    const ctx = `${context}: sideboard ${i + 1}`;
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new Error(`${ctx}: expected a mapping with opponent, in and out`);
    }
    const fields = item as Record<string, unknown>;
    for (const k of Object.keys(fields)) {
      if (!KEYS.has(k)) throw new Error(`${ctx}: unknown key "${k}"`);
    }
    const { opponent, note, deck } = fields;
    if (typeof opponent !== 'string') throw new Error(`${ctx}: opponent must be a hero name`);
    if (note !== undefined && typeof note !== 'string') throw new Error(`${ctx}: note must be text`);
    if (deck !== undefined && (typeof deck !== 'string' || !/^[a-z0-9-]+$/.test(deck))) {
      throw new Error(`${ctx}: deck must be a version id like "v2"`);
    }
    const guide: BlockSideboard = {
      opponent: heroShortName(cards.resolveHero(opponent, ctx)),
      in: parseLines(fields.in, 'in', ctx, cards),
      out: parseLines(fields.out, 'out', ctx, cards),
    };
    const a = total(guide.in);
    const b = total(guide.out);
    if (a !== b) throw new Error(`${ctx}: brings in ${a} cards but takes out ${b}`);
    if (note !== undefined) guide.note = note;
    if (deck !== undefined) guide.deck = deck;
    return guide;
  });
}

const cardKey = (card: Card) => `${card.name}\u0000${card.pitch ?? ''}`;
const label = (card: Card) => (card.pitch ? `${card.name} (${card.pitch})` : card.name);
const sectionEntries = (s: DeckSection): DeckEntry[] => [...s.red, ...s.yellow, ...s.blue, ...s.none];

function counts(entries: { count: number; card: Card }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) map.set(cardKey(e.card), (map.get(cardKey(e.card)) ?? 0) + e.count);
  return map;
}

function checkAgainst(lines: SideboardLine[], held: Map<string, number>, where: string, context: string, file: string) {
  for (const [key, wanted] of counts(lines)) {
    const card = lines.find((l) => cardKey(l.card) === key)!.card;
    const n = held.get(key) ?? 0;
    if (n === 0) throw new Error(`${context}: ${label(card)} is not in the ${where} of ${file}`);
    if (wanted > n) throw new Error(`${context}: ${label(card)}: only ${n} in the ${where} of ${file}`);
  }
}

export function checkSideboard(guide: BlockSideboard, deck: Deck, context: string, file: string): void {
  const main = [...(deck.hero ? [{ count: 1, card: deck.hero }] : []), ...deck.equipment, ...sectionEntries(deck.main)];
  checkAgainst(guide.in, counts(sectionEntries(deck.sideboard)), 'sideboard', context, file);
  checkAgainst(guide.out, counts(main), 'deck', context, file);
}
