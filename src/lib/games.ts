import { parse } from 'yaml';
import { heroShortName, loadCardIndex, type CardIndex } from './cards';
import type { Game } from './stats';

const KEYS = new Set(['date', 'opponent', 'order', 'result', 'event', 'note']);
const BLOCK_KEYS = new Set([...KEYS, 'deck']);

export interface BlockGame extends Game {
  deck?: string;
}

function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [y, m, d] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function toFields(item: unknown, context: string, keys: Set<string>): Record<string, unknown> {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    throw new Error(`${context}: expected a mapping with date, opponent, order and result`);
  }
  const fields = item as Record<string, unknown>;
  for (const k of Object.keys(fields)) {
    if (!keys.has(k)) throw new Error(`${context}: unknown key "${k}"`);
  }
  return fields;
}

function validateGame(fields: Record<string, unknown>, context: string, cards: CardIndex): Game {
  const { date, opponent, order, result, event, note } = fields;
  if (!isRealDate(date)) throw new Error(`${context}: date must be a real date in YYYY-MM-DD form`);
  if (typeof opponent !== 'string') throw new Error(`${context}: opponent must be a hero name`);
  if (order !== 'first' && order !== 'second') throw new Error(`${context}: order must be "first" or "second"`);
  if (result !== 'W' && result !== 'L') throw new Error(`${context}: result must be "W" or "L"`);
  if (event !== undefined && typeof event !== 'string') throw new Error(`${context}: event must be text`);
  if (note !== undefined && typeof note !== 'string') throw new Error(`${context}: note must be text`);

  const game: Game = { date, opponent: heroShortName(cards.resolveHero(opponent, context)), order, result };
  if (event !== undefined) game.event = event;
  if (note !== undefined) game.note = note;
  return game;
}

function parseGameList(yamlText: string, context: string): unknown[] {
  let doc: unknown;
  try {
    doc = parse(yamlText);
  } catch (e) {
    throw new Error(`${context}: invalid YAML: ${(e as Error).message}`);
  }
  if (doc === null || doc === undefined) return [];
  if (!Array.isArray(doc)) throw new Error(`${context}: expected a list of games`);
  return doc;
}

export function parseGames(yamlText: string, file: string, cards: CardIndex): Game[] {
  return parseGameList(yamlText, file).map((item, i) => {
    const context = `${file}: game ${i + 1}`;
    return validateGame(toFields(item, context, KEYS), context, cards);
  });
}

export function parseGameBlock(yamlText: string, context: string, cards: CardIndex, sectionDate: string): BlockGame[] {
  return parseGameList(yamlText, context).map((item, i) => {
    const gameContext = `${context}: game ${i + 1}`;
    const { deck, ...fields } = toFields(item, gameContext, BLOCK_KEYS);
    if (deck !== undefined && (typeof deck !== 'string' || !/^[a-z0-9-]+$/.test(deck))) {
      throw new Error(`${gameContext}: deck must be a version id like "v2"`);
    }
    const game: BlockGame = validateGame({ date: sectionDate, ...fields }, gameContext, cards);
    if (deck !== undefined) game.deck = deck;
    return game;
  });
}

interface Fs {
  readFile(path: string, encoding: 'utf8'): Promise<string>;
}

// @types/node is not installed, so fs is typed locally (same as cards.ts).
const loadFs = (): Promise<Fs> => import(/* @vite-ignore */ 'node:fs/promises' as string);

export async function loadGames(slug: string): Promise<Game[]> {
  const file = `src/content/articles/${slug}/games.yaml`;
  const fs = await loadFs();
  let text: string;
  try {
    text = await fs.readFile(file, 'utf8');
  } catch {
    throw new Error(`${file}: file not found`);
  }
  return parseGames(text, file, await loadCardIndex());
}
