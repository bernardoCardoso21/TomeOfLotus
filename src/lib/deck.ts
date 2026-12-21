import { loadCardIndex, type Card, type CardIndex, type Pitch } from './cards';

export interface DeckLine {
  count: number;
  name: string;
  pitch?: Pitch;
}

export interface DeckEntry {
  count: number;
  card: Card;
}

export interface DeckSection {
  red: DeckEntry[];
  yellow: DeckEntry[];
  blue: DeckEntry[];
  none: DeckEntry[];
  count: number;
}

export interface Deck {
  hero: Card | null;
  equipment: DeckEntry[];
  main: DeckSection;
  sideboard: DeckSection;
}

const CARD_LINE = /^(\d+)x?\s+(.+?)(?:\s+\((red|yellow|blue)\))?\s*$/i;

export function parseDeckText(text: string): { main: DeckLine[]; sideboard: DeckLine[] } {
  const main: DeckLine[] = [];
  const sideboard: DeckLine[] = [];
  let target = main;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^sideboard/i.test(line)) {
      target = sideboard;
      continue;
    }
    const match = CARD_LINE.exec(line);
    if (!match) continue;
    const entry: DeckLine = { count: Number(match[1]), name: match[2] };
    if (match[3]) entry.pitch = match[3].toLowerCase() as Pitch;
    target.push(entry);
  }
  return { main, sideboard };
}

const FABRARY_URL = /https:\/\/(?:www\.)?fabrary\.net\/decks\/[A-Za-z0-9_-]+/;

export function fabraryUrl(text: string, file: string): string {
  const match = FABRARY_URL.exec(text);
  if (!match) throw new Error(`${file}: no FaBrary link; add a line "Fabrary: https://fabrary.net/decks/..."`);
  return match[0];
}

export function deckName(text: string): string | null {
  const match = /^name:(.*)$/im.exec(text);
  const name = match?.[1].trim();
  return name ? name : null;
}

const emptySection =(): DeckSection => ({ red: [], yellow: [], blue: [], none: [], count: 0 });

const isEquipment = (card: Card) => card.types.includes('Equipment') || card.types.includes('Weapon');

function addToSection(section: DeckSection, entry: DeckEntry): void {
  section[entry.card.pitch ?? 'none'].push(entry);
  section.count += entry.count;
}

export function resolveDeck(lines: { main: DeckLine[]; sideboard: DeckLine[] }, cards: CardIndex, file: string): Deck {
  const deck: Deck = { hero: null, equipment: [], main: emptySection(), sideboard: emptySection() };
  for (const line of lines.main) {
    const card = cards.find(line.name, line.pitch, file);
    if (card.types.includes('Hero')) {
      if (deck.hero) throw new Error(`${file}: more than one hero`);
      deck.hero = card;
    } else if (isEquipment(card)) {
      deck.equipment.push({ count: line.count, card });
    } else {
      addToSection(deck.main, { count: line.count, card });
    }
  }
  for (const line of lines.sideboard) {
    const card = cards.find(line.name, line.pitch, file);
    const entry = { count: line.count, card };
    if (isEquipment(card)) {
      deck.sideboard.none.push(entry);
      deck.sideboard.count += entry.count;
    } else {
      addToSection(deck.sideboard, entry);
    }
  }
  return deck;
}

interface Fs {
  readFile(path: string, encoding: 'utf8'): Promise<string>;
}

// @types/node is not installed, so fs is typed locally (same as cards.ts).
const loadFs = (): Promise<Fs> => import(/* @vite-ignore */ 'node:fs/promises' as string);

export async function loadDeck(slug: string): Promise<Deck> {
  const file = `src/content/articles/${slug}/deck.txt`;
  const fs = await loadFs();
  let text: string;
  try {
    text = await fs.readFile(file, 'utf8');
  } catch {
    throw new Error(`${file}: file not found`);
  }
  return resolveDeck(parseDeckText(text), await loadCardIndex(), file);
}
