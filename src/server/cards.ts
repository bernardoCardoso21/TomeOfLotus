import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { db } from '@/db/client';
import { card } from '@/db/schema';
import { rankCards, type CardName } from '@/lib/card-search';

export async function findHero(name: string) {
  const [hero] = await db
    .select({ id: card.id, name: card.name })
    .from(card)
    .where(
      and(eq(card.name, name), eq(card.isHero, true), isNotNull(card.imageUrl)),
    )
    .limit(1);
  return hero ?? null;
}

export async function searchCards(query: string): Promise<CardName[]> {
  const names = await db
    .selectDistinctOn([card.name], { id: card.id, name: card.name })
    .from(card)
    .orderBy(asc(card.name), asc(card.pitch), asc(card.id));
  return rankCards(names, query);
}

export async function cardImageUrl(id: string): Promise<string | null> {
  const [found] = await db
    .select({ imageUrl: card.imageUrl })
    .from(card)
    .where(eq(card.id, id));
  return found?.imageUrl ?? null;
}
