import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { card } from '../src/db/schema';

const release = 'v8.2.0';
const sourceUrl = `https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards/${release}/json/english/card.json`;
const cacheFile = path.resolve('.cache', `cards-${release}.json`);

const formats = [
  ['cc', 'Classic Constructed'],
  ['blitz', 'Blitz'],
  ['commoner', 'Commoner'],
  ['ll', 'Living Legend'],
  ['silver_age', 'Silver Age'],
] as const;

type FormatKey = (typeof formats)[number][0];
type FormatFlag = 'legal' | 'banned' | 'suspended' | 'living_legend';

export type RawCard = {
  unique_id: string;
  name: string;
  pitch: string;
  types: string[];
  printings: { image_url: string | null }[];
} & Partial<Record<`${FormatKey}_${FormatFlag}`, boolean>>;

export type CardRow = typeof card.$inferInsert;

export function toCardRow(raw: RawCard): CardRow {
  const playable = formats.filter(
    ([key]) =>
      raw[`${key}_legal`] && !raw[`${key}_banned`] && !raw[`${key}_suspended`],
  );
  const isRetired = (key: FormatKey) => !!raw[`${key}_living_legend`];

  return {
    id: raw.unique_id,
    name: raw.name,
    types: raw.types,
    pitch: raw.pitch ? Number(raw.pitch) : null,
    isHero: raw.types.includes('Hero'),
    legalFormats: playable
      .filter(([key]) => !isRetired(key))
      .map(([, name]) => name),
    livingLegendFormats: playable
      .filter(([key]) => isRetired(key))
      .map(([, name]) => name),
    imageUrl: raw.printings.find((p) => p.image_url)?.image_url ?? null,
  };
}

async function loadRawCards(): Promise<RawCard[]> {
  if (!existsSync(cacheFile)) {
    const response = await fetch(sourceUrl);
    if (!response.ok)
      throw new Error(`Card data download failed: ${response.status}`);
    await mkdir(path.dirname(cacheFile), { recursive: true });
    // Renamed into place so an interrupted download is never used as the cache.
    await writeFile(`${cacheFile}.part`, await response.text());
    await rename(`${cacheFile}.part`, cacheFile);
  }
  return JSON.parse(await readFile(cacheFile, 'utf8'));
}

export async function importCards(db: NodePgDatabase) {
  const rows = (await loadRawCards()).map(toCardRow);
  const batchSize = 1000;
  await db.transaction(async (tx) => {
    for (let i = 0; i < rows.length; i += batchSize) {
      await tx
        .insert(card)
        .values(rows.slice(i, i + batchSize))
        .onConflictDoUpdate({
          target: card.id,
          set: {
            name: sql`excluded.name`,
            types: sql`excluded.types`,
            pitch: sql`excluded.pitch`,
            isHero: sql`excluded.is_hero`,
            legalFormats: sql`excluded.legal_formats`,
            livingLegendFormats: sql`excluded.living_legend_formats`,
            imageUrl: sql`excluded.image_url`,
          },
        });
    }
  });
  return rows.length;
}
