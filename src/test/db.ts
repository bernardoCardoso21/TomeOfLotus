import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, card, decklist, friendship, user } from '@/db/schema';

export async function resetDb() {
  await db.execute(sql`truncate "user", card cascade`);
}

export async function makeUser() {
  const id = randomUUID();
  await db
    .insert(user)
    .values({ id, name: id, email: `${id}@example.test`, username: id });
  return { id };
}

export async function makeFriends(
  requester: { id: string },
  addressee: { id: string },
) {
  await db.insert(friendship).values({
    requesterId: requester.id,
    addresseeId: addressee.id,
    status: 'accepted',
  });
}

export async function makeHero(
  name = 'Viserai, Rune Blood',
  legality: { legalFormats?: string[]; livingLegendFormats?: string[] } = {},
) {
  const row = {
    id: randomUUID(),
    name,
    types: ['Runeblade', 'Hero'],
    pitch: null,
    isHero: true,
    legalFormats: ['Classic Constructed'],
    livingLegendFormats: [],
    imageUrl: 'https://cards.test/hero.png',
    ...legality,
  };
  await db.insert(card).values(row);
  return row;
}

export async function makeArticle({
  visibility,
  hero: heroName,
}: {
  visibility: 'public' | 'private' | 'friends';
  hero?: string;
}) {
  const owner = await makeUser();
  const hero = await makeHero(heroName);
  const [created] = await db
    .insert(article)
    .values({
      ownerId: owner.id,
      title: 'Viserai journal',
      visibility,
      heroCardId: hero.id,
      format: 'Classic Constructed',
    })
    .returning();
  return { owner, hero, article: created };
}

export async function makeList(
  articleId: string,
  heroCardId: string,
  values: Partial<typeof decklist.$inferInsert> = {},
) {
  const [created] = await db
    .insert(decklist)
    .values({
      articleId,
      heroCardId,
      sourceUrl: 'https://fabrary.net/decks/A',
      sourceDeckId: 'A',
      name: 'Arcane Midrange',
      format: 'Classic Constructed',
      cards: [],
      isCreationList: true,
      ...values,
    })
    .returning();
  return created;
}

export function memoryStorage() {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    put: async (key: string, bytes: Uint8Array) => void files.set(key, bytes),
    get: async (key: string) => files.get(key) ?? null,
    delete: async (key: string) => void files.delete(key),
  };
}
