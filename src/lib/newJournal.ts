import type { CardIndex } from './cards';
import { deckName, fabraryUrl, parseDeckText, resolveDeck, type Deck } from './deck';

export type JournalField = 'title' | 'summary' | 'deck' | 'fabraryUrl';

export class FieldError extends Error {
  field: JournalField;

  constructor(field: JournalField, message: string) {
    super(message);
    this.name = 'FieldError';
    this.field = field;
  }
}

export interface NewJournalInput {
  title: string;
  summary: string;
  deckText: string;
  fabraryUrl?: string;
  date: string;
}

export interface NewJournal {
  slug: string;
  files: { path: string; content: string }[];
}

export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface DeckReading {
  title?: string;
  hero?: string;
  cards: number;
  equipment: number;
  sideboard: number;
  hasLink: boolean;
  error?: string;
}

function readHero(deck: Deck): string {
  if (!deck.hero) throw new Error('The card list has no hero');
  return deck.hero.name;
}

export function readDeck(deckText: string, cards: CardIndex): DeckReading {
  const reading: DeckReading = { cards: 0, equipment: 0, sideboard: 0, hasLink: hasFabraryLink(deckText) };
  const title = deckName(deckText);
  if (title) reading.title = title;
  const lines = parseDeckText(deckText);
  if (lines.main.length === 0 && lines.sideboard.length === 0) return reading;
  try {
    const deck = resolveDeck(lines, cards, 'Deck');
    reading.cards = deck.main.count;
    reading.equipment = deck.equipment.reduce((sum, e) => sum + e.count, 0);
    reading.sideboard = deck.sideboard.count;
    reading.hero = readHero(deck);
  } catch (e) {
    reading.error = e instanceof Error ? e.message : String(e);
  }
  return reading;
}

function asField<T>(field: JournalField, fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    throw new FieldError(field, e instanceof Error ? e.message : String(e));
  }
}

export function buildNewJournal(input: NewJournalInput, cards: CardIndex, existingSlugs: string[]): NewJournal {
  const title = input.title.trim();
  if (!title) throw new FieldError('title', 'Title is required');
  const slug = slugify(title);
  if (!slug) throw new FieldError('title', 'Title needs at least one letter or number');
  if (existingSlugs.includes(slug)) {
    throw new FieldError('title', `A journal called "${slug}" already exists; pick another title`);
  }

  const summary = input.summary.trim();
  if (!summary) throw new FieldError('summary', 'Summary is required');

  let text = input.deckText.replace(/\r\n?/g, '\n').trim();
  if (!text) throw new FieldError('deck', 'Paste your FaBrary card list');
  if (!hasFabraryLink(text)) {
    const url = input.fabraryUrl?.trim();
    if (!url) throw new FieldError('fabraryUrl', "The card list has no FaBrary link; paste the deck's link");
    if (!hasFabraryLink(url)) throw new FieldError('fabraryUrl', "Use the deck's link, like https://fabrary.net/decks/...");
    text = `Fabrary: ${url}\n${text}`;
  }
  const lines = parseDeckText(text);
  if (lines.main.length === 0 && lines.sideboard.length === 0) {
    throw new FieldError('deck', 'No cards found in the card list');
  }
  const deck: Deck = asField('deck', () => resolveDeck(lines, cards, 'Deck'));
  const hero = asField('deck', () => readHero(deck));

  const dir = `src/content/articles/${slug}`;
  const article = [
    '---',
    `title: ${JSON.stringify(title)}`,
    `hero: ${JSON.stringify(hero)}`,
    `summary: ${JSON.stringify(summary)}`,
    '---',
    '',
    `## ${input.date} | Start`,
    '',
    '```deck v1',
    '```',
    '',
    'First notes on the deck go here.',
    '',
  ].join('\n');

  return {
    slug,
    files: [
      { path: `${dir}/article.md`, content: article },
      { path: `${dir}/decks/v1.txt`, content: `${text}\n` },
    ],
  };
}

function hasFabraryLink(text: string): boolean {
  try {
    fabraryUrl(text, '');
    return true;
  } catch {
    return false;
  }
}
