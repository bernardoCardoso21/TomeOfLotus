import type { Card, CardIndex, Pitch } from './cards';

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

export interface DeckLines {
  hero?: string;
  main: DeckLine[];
  sideboard: DeckLine[];
}

export function parseDeckText(text: string): DeckLines {
  const main: DeckLine[] = [];
  const sideboard: DeckLine[] = [];
  let hero: string | undefined;
  let target = main;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const heroLine = /^hero:(.*)$/i.exec(line);
    if (heroLine) {
      hero = heroLine[1].trim() || undefined;
      continue;
    }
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
  return hero ? { hero, main, sideboard } : { main, sideboard };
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

export function resolveDeck(lines: DeckLines, cards: CardIndex, file: string): Deck {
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
  if (!deck.hero && lines.hero) deck.hero = cards.resolveHero(lines.hero, file);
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
