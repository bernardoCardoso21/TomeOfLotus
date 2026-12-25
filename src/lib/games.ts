import { parse } from 'yaml';
import { heroShortName, type CardIndex } from './cards';
import type { Game } from './stats';

const BLOCK_KEYS = new Set(['date', 'opponent', 'order', 'result', 'event', 'note', 'deck']);

export interface BlockGame extends Game {
  deck?: string;
  opponentImage: string | null;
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

function validateGame(fields: Record<string, unknown>, context: string, cards: CardIndex): BlockGame {
  const { date, opponent, order, result, event, note } = fields;
  if (!isRealDate(date)) throw new Error(`${context}: date must be a real date in YYYY-MM-DD form`);
  if (typeof opponent !== 'string') throw new Error(`${context}: opponent must be a hero name`);
  if (order !== 'first' && order !== 'second') throw new Error(`${context}: order must be "first" or "second"`);
  if (result !== 'W' && result !== 'L') throw new Error(`${context}: result must be "W" or "L"`);
  if (event !== undefined && typeof event !== 'string') throw new Error(`${context}: event must be text`);
  if (note !== undefined && typeof note !== 'string') throw new Error(`${context}: note must be text`);

  const hero = cards.resolveHero(opponent, context);
  const game: BlockGame = { date, opponent: heroShortName(hero), order, result, opponentImage: hero.imageUrl };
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
