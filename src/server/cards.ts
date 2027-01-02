import {
  and,
  arrayContains,
  arrayOverlaps,
  asc,
  eq,
  notInArray,
} from 'drizzle-orm';
import { db } from '@/db/client';
import { card, type heroSide } from '@/db/schema';
import { rankCards, type CardName } from '@/lib/card-search';
import { formatNames } from '@/lib/formats';
import { missingArt, notPlayable } from '@/lib/left-out-heroes';
import { findCardImage } from './card-vault';

const askAgainAfter = 7 * 24 * 60 * 60 * 1000;
const maxSearches = 4;
const pauseAfterFailure = 30 * 1000;

export async function findHero(name: string) {
  const [hero] = await db
    .select({ id: card.id, name: card.name })
    .from(card)
    .where(and(eq(card.name, name), eq(card.isHero, true)))
    .limit(1);
  return hero ?? null;
}

const isOffered = and(
  eq(card.isHero, true),
  notInArray(card.name, [...notPlayable, ...missingArt]),
);

export type HeroChoice = { id: string; name: string; formats: string[] };

/** The heroes that an article can be created for, in some format. */
export async function listHeroes(): Promise<HeroChoice[]> {
  const heroes = await db
    .select({ id: card.id, name: card.name, formats: card.legalFormats })
    .from(card)
    .where(and(isOffered, arrayOverlaps(card.legalFormats, [...formatNames])))
    .orderBy(asc(card.name));
  return heroes.map((hero) => ({
    ...hero,
    formats: formatNames.filter((name) => hero.formats.includes(name)),
  }));
}

export async function findLegalHero(id: string, format: string) {
  if (!formatNames.some((name) => name === format)) return null;
  const [hero] = await db
    .select({ id: card.id, name: card.name })
    .from(card)
    .where(
      and(
        eq(card.id, id),
        isOffered,
        arrayContains(card.legalFormats, [format]),
      ),
    );
  return hero ?? null;
}

export async function searchCards(query: string): Promise<CardName[]> {
  const names = await db
    .selectDistinctOn([card.name], { id: card.id, name: card.name })
    .from(card)
    .orderBy(asc(card.name), asc(card.pitch), asc(card.id));
  return rankCards(names, query);
}

let searching = 0;
const waiting: (() => void)[] = [];

async function withSearchSlot<T>(search: () => Promise<T>): Promise<T> {
  if (searching < maxSearches) searching++;
  else await new Promise<void>((resolve) => waiting.push(resolve));
  try {
    return await search();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else searching--;
  }
}

let pausedUntil = 0;

/** A hanging Card Vault would keep the browser's connections, and autosave, waiting. */
async function searchUnlessPaused(
  name: string,
  pitch: number | null,
  find: typeof findCardImage,
) {
  if (Date.now() < pausedUntil) return { ok: false as const };
  let failed = true;
  try {
    const answer = await find(name, pitch);
    failed = !answer.ok;
    return answer;
  } finally {
    if (failed) pausedUntil = Date.now() + pauseAfterFailure;
  }
}

export type CardSide = (typeof heroSide.enumValues)[number];

async function lookUpImages(id: string, find: typeof findCardImage) {
  const [found] = await db
    .select({
      name: card.name,
      pitch: card.pitch,
      front: card.imageUrl,
      back: card.backImageUrl,
      hasBack: card.hasBack,
      checkedAt: card.imageCheckedAt,
    })
    .from(card)
    .where(eq(card.id, id));
  if (!found) return null;
  const saved = { front: found.front, back: found.back };
  if (found.front && (found.back || !found.hasBack)) return saved;
  if (found.checkedAt && Date.now() - found.checkedAt.getTime() < askAgainAfter)
    return saved;

  // Asked inside the slot, so a search that waited sees a failure meanwhile.
  const answer = await withSearchSlot(() =>
    searchUnlessPaused(found.name, found.pitch, find),
  );
  if (!answer.ok) return saved;
  // A link once saved stays, whatever a later search finds.
  const front = answer.front ?? found.front;
  const back = answer.back ?? found.back;
  await db
    .update(card)
    .set({ imageUrl: front, backImageUrl: back, imageCheckedAt: new Date() })
    .where(eq(card.id, id));
  return { front, back };
}

const lookups = new Map<string, ReturnType<typeof lookUpImages>>();

export async function cardImageUrl(
  id: string,
  side: CardSide = 'front',
  find = findCardImage,
): Promise<string | null> {
  let lookup = lookups.get(id);
  if (!lookup) {
    lookup = lookUpImages(id, find).finally(() => lookups.delete(id));
    lookups.set(id, lookup);
  }
  return (await lookup)?.[side] ?? null;
}
