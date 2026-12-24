import type { Card, CardIndex } from './cards';
import { deckName, fabraryUrl, parseDeckText, resolveDeck, type Deck } from './deck';

export type JournalField = 'title' | 'hero' | 'summary' | 'deck';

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
  hero: string;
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

export function suggestFromDeck(deckText: string): { title?: string; hero?: string } {
  const out: { title?: string; hero?: string } = {};
  const title = deckName(deckText);
  if (title) out.title = title;
  const hero = /^hero:(.*)$/im.exec(deckText)?.[1].trim();
  if (hero) out.hero = hero;
  return out;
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

  const hero: Card = asField('hero', () => cards.resolveHero(input.hero, 'Hero'));

  let text = input.deckText.replace(/\r\n?/g, '\n').trim();
  if (!text) throw new FieldError('deck', 'Paste your FaBrary deck export');
  if (input.fabraryUrl && !hasFabraryLink(text)) text = `Fabrary: ${input.fabraryUrl}\n${text}`;
  asField('deck', () => fabraryUrl(text, 'Deck'));
  const lines = parseDeckText(text);
  if (lines.main.length === 0 && lines.sideboard.length === 0) {
    throw new FieldError('deck', 'No cards found in the export');
  }
  const deck: Deck = asField('deck', () => resolveDeck(lines, cards, 'Deck'));
  if (deck.hero && deck.hero.name !== hero.name) {
    throw new FieldError('deck', `The deck's hero is ${deck.hero.name}, but the journal's hero is ${hero.name}`);
  }

  const dir = `src/content/articles/${slug}`;
  const article = [
    '---',
    `title: ${JSON.stringify(title)}`,
    `hero: ${JSON.stringify(hero.name)}`,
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
