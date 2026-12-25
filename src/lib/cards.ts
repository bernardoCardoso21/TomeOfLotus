export const DATASET_TAG = '3568a0c3d694c78b27672e9692923d29e3fb5f7e';

const DATASET_URL = `https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards/${DATASET_TAG}/json/english/card.json`;
const CACHE_DIR = '.cache';
const CACHE_PATH = `${CACHE_DIR}/cards-${DATASET_TAG}.json`;
const SETS_URL = `https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards/${DATASET_TAG}/json/english/set.json`;
const SETS_CACHE_PATH = `${CACHE_DIR}/sets-${DATASET_TAG}.json`;

interface Fs {
  readFile(path: string, encoding: 'utf8'): Promise<string>;
  writeFile(path: string, data: string): Promise<void>;
  mkdir(path: string, options: { recursive: true }): Promise<unknown>;
}

// @types/node is not installed and adding it would edit package.json, so fs is typed locally.
const loadFs = (): Promise<Fs> => import(/* @vite-ignore */ 'node:fs/promises' as string);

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
  printings?: RawPrinting[];
}

interface RawPrinting {
  set_id?: string;
  edition?: string;
  foiling?: string;
  rarity?: string;
  art_variations?: string[];
  image_url?: string | null;
}

export type ReleaseDates = Record<string, string>;

const PITCHES: Record<string, Pitch | null> = { '1': 'red', '2': 'yellow', '3': 'blue', '': null };

const key = (name: string) => name.trim().toLowerCase();

// The dataset still links these CloudFront distributions, but they no longer resolve in DNS.
const DEAD_IMAGE_HOSTS = ['d2wlb52bya4y8z.cloudfront.net', 'dhhim4ltzu1pj.cloudfront.net'];

const isLiveImage = (url: string | null | undefined): url is string =>
  !!url && !DEAD_IMAGE_HOSTS.includes(new URL(url).host);

const isPlain = (p: RawPrinting, url: string) =>
  p.foiling === 'S' &&
  p.rarity !== 'P' &&
  !p.art_variations?.length &&
  !/^[A-Z]{2}_/.test(new URL(url).pathname.split('/').pop() ?? '');

function chooseImage(printings: RawPrinting[], releases: ReleaseDates): string | null {
  const live = printings.filter((p): p is RawPrinting & { image_url: string } => isLiveImage(p.image_url));
  let best: { url: string; date: string | undefined } | undefined;
  for (const p of live) {
    if (!isPlain(p, p.image_url)) continue;
    const date = releases[`${p.set_id}|${p.edition}`];
    if (!best || (date !== undefined && (best.date === undefined || date < best.date))) {
      best = { url: p.image_url, date };
    }
  }
  return best?.url ?? live[0]?.image_url ?? null;
}

function toCard(raw: RawCard, releases: ReleaseDates): Card {
  const pitch = PITCHES[raw.pitch] ?? null;
  const imageUrl = chooseImage(raw.printings ?? [], releases);
  return { name: raw.name, pitch, types: raw.types, imageUrl };
}

export function heroShortName(card: Card): string {
  return card.name.split(',')[0].trim();
}

export function buildCardIndex(raw: unknown[], releases: ReleaseDates = {}): CardIndex {
  const byName = new Map<string, Card[]>();
  const heroes: Card[] = [];
  for (const item of raw as RawCard[]) {
    const card = toCard(item, releases);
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

export interface CompactCard {
  name: string;
  pitch: string;
  types: string[];
}

const COMPACT_TYPES = ['Hero', 'Young', 'Equipment', 'Weapon'];

export function compactDataset(raw: unknown[]): CompactCard[] {
  const seen = new Set<string>();
  const out: CompactCard[] = [];
  for (const item of raw as RawCard[]) {
    const id = `${item.name}|${item.pitch}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ name: item.name, pitch: item.pitch, types: item.types.filter((t) => COMPACT_TYPES.includes(t)) });
  }
  return out;
}

export async function loadDataset(): Promise<unknown[]> {
  const fs = await loadFs();
  try {
    return JSON.parse(await fs.readFile(CACHE_PATH, 'utf8'));
  } catch {
    const res = await fetch(DATASET_URL);
    if (!res.ok) throw new Error(`card dataset: ${res.status} fetching ${DATASET_URL}`);
    const text = await res.text();
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(CACHE_PATH, text);
    return JSON.parse(text);
  }
}

export async function loadSetReleases(): Promise<ReleaseDates> {
  const fs = await loadFs();
  let text: string;
  try {
    text = await fs.readFile(SETS_CACHE_PATH, 'utf8');
  } catch {
    const res = await fetch(SETS_URL);
    if (!res.ok) throw new Error(`set dataset: ${res.status} fetching ${SETS_URL}`);
    text = await res.text();
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(SETS_CACHE_PATH, text);
  }
  const sets = JSON.parse(text) as { id: string; printings?: { edition: string; initial_release_date?: string | null }[] }[];
  const releases: ReleaseDates = {};
  for (const set of sets) {
    for (const p of set.printings ?? []) {
      if (p.initial_release_date) releases[`${set.id}|${p.edition}`] = p.initial_release_date;
    }
  }
  return releases;
}

let indexPromise: Promise<CardIndex> | undefined;

export function loadCardIndex(): Promise<CardIndex> {
  indexPromise ??= Promise.all([loadDataset(), loadSetReleases()]).then(([raw, releases]) => buildCardIndex(raw, releases));
  return indexPromise;
}
