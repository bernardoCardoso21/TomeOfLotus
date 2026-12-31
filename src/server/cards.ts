import { and, eq, isNotNull } from 'drizzle-orm';
import { db } from '@/db/client';
import { card } from '@/db/schema';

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
