import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, card, user } from '@/db/schema';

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

export async function makeHero(name = 'Viserai, Rune Blood') {
  const row = {
    id: randomUUID(),
    name,
    types: ['Runeblade', 'Hero'],
    pitch: null,
    isHero: true,
    legalFormats: ['Classic Constructed'],
    livingLegendFormats: [],
    imageUrl: 'https://cards.test/hero.png',
  };
  await db.insert(card).values(row);
  return row;
}

export async function makeArticle({
  visibility,
}: {
  visibility: 'public' | 'private' | 'friends';
}) {
  const owner = await makeUser();
  const hero = await makeHero();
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

export function memoryStorage() {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    put: async (key: string, bytes: Uint8Array) => void files.set(key, bytes),
    get: async (key: string) => files.get(key) ?? null,
    delete: async (key: string) => void files.delete(key),
  };
}
