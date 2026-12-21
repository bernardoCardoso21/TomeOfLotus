import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export const DATASET_TAG = 'v8.2.0';

const DATASET_URL = `https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards/${DATASET_TAG}/json/english/card.json`;
const CACHE_PATH = `.cache/cards-${DATASET_TAG}.json`;

export type Pitch = 'red' | 'yellow' | 'blue';

export interface Card {
  name: string;
  pitch: Pitch | null;
  types: string[];
  imageUrl: string | null;
}

export interface CardIndex {
  find(name: string, pitch: Pitch | undefined, context: string): Card;
  findAny(name: string, pitch: Pitch | undefined, context: string): Card;
  resolveHero(name: string, context: string): Card;
}

interface RawCard {
  name: string;
  pitch: string;
  types: string[];
  printings?: { image_url?: string | null }[];
}

const PITCHES: Record<string, Pitch | null> = { '1': 'red', '2': 'yellow', '3': 'blue', '': null };

const key = (name: string) => name.trim().toLowerCase();

function toCard(raw: RawCard): Card {
  const pitch = PITCHES[raw.pitch] ?? null;
  const imageUrl = raw.printings?.find((p) => p.image_url)?.image_url ?? null;
  return { name: raw.name, pitch, types: raw.types, imageUrl };
}

export function heroShortName(card: Card): string {
  return card.name.split(',')[0].trim();
}

export function buildCardIndex(raw: unknown[]): CardIndex {
  const byName = new Map<string, Card[]>();
  const heroes: Card[] = [];
  for (const item of raw as RawCard[]) {
    const card = toCard(item);
    const k = key(card.name);
    byName.set(k, [...(byName.get(k) ?? []), card]);
    if (card.types.includes('Hero')) heroes.push(card);
  }

  function lookup(name: string, pitch: Pitch | undefined, context: string, strict: boolean): Card {
    const cards = byName.get(key(name));
    if (!cards) throw new Error(`${context}: unknown card "${name}"`);
    if (pitch) {
      const match = cards.find((c) => c.pitch === pitch);
      if (!match) throw new Error(`${context}: unknown card "${name} (${pitch})"`);
      return match;
    }
    if (strict && cards.length > 1) {
      throw new Error(`${context}: "${name}" exists in several pitches, add (red), (yellow) or (blue)`);
    }
    return cards[0];
  }

  return {
    find: (name, pitch, context) => lookup(name, pitch, context, true),
    findAny: (name, pitch, context) => lookup(name, pitch, context, false),
    resolveHero(name, context) {
      const k = key(name);
      // Young heroes carry the bare name ("Viserai"), so a bare exact match must not beat the adult hero.
      const exact = heroes.find((h) => key(h.name) === k && !h.types.includes('Young'));
      if (exact) return exact;
      let candidates = heroes.filter((h) => key(heroShortName(h)) === k);
      const adults = candidates.filter((h) => !h.types.includes('Young'));
      if (adults.length > 0 && adults.length < candidates.length) candidates = adults;
      if (candidates.length === 1) return candidates[0];
      if (candidates.length === 0) throw new Error(`${context}: unknown hero "${name}"`);
      throw new Error(`${context}: hero "${name}" is ambiguous: ${candidates.map((c) => c.name).join(', ')}`);
    },
  };
}

async function readDataset(): Promise<unknown[]> {
  try {
    return JSON.parse(await readFile(CACHE_PATH, 'utf8'));
  } catch {
    const res = await fetch(DATASET_URL);
    if (!res.ok) throw new Error(`card dataset: ${res.status} fetching ${DATASET_URL}`);
    const text = await res.text();
    await mkdir(dirname(CACHE_PATH), { recursive: true });
    await writeFile(CACHE_PATH, text);
    return JSON.parse(text);
  }
}

let indexPromise: Promise<CardIndex> | undefined;

export function loadCardIndex(): Promise<CardIndex> {
  indexPromise ??= readDataset().then(buildCardIndex);
  return indexPromise;
}
