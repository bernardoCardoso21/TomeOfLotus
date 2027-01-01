import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { card } from '../src/db/schema';
import { formatNames, type FormatName } from '../src/lib/formats';

// The `outbreak` branch, for heroes that no release has yet. Pinned to a commit
// so that the data changes only when we choose.
const release = 'f30ed316a87721f16cdbf6c4dda539290d362f2d';
const sourceUrl = `https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards/${release}/json/english/card.json`;
const cacheFile = path.resolve('.cache', `cards-${release}.json`);

const formatKeys = {
  'Classic Constructed': 'cc',
  Blitz: 'blitz',
  Commoner: 'commoner',
  'Living Legend': 'll',
  'Silver Age': 'silver_age',
} as const satisfies Record<FormatName, string>;
type FormatKey = (typeof formatKeys)[FormatName];
type FormatFlag = 'legal' | 'banned' | 'suspended' | 'living_legend';

export type RawCard = {
  unique_id: string;
  name: string;
  pitch: string;
  types: string[];
  printings?: {
    double_sided_card_info?: { is_front: boolean; is_DFC: boolean }[] | null;
  }[];
} & Partial<Record<`${FormatKey}_${FormatFlag}`, boolean>>;

export type CardRow = typeof card.$inferInsert;

/**
 * Which sides of a double-faced card this one is. A flip side, such as
 * "Viserai, Usurper", is a back only.
 */
function doubleFacedSides(raw: RawCard) {
  const sides = (raw.printings ?? [])
    .flatMap((printing) => printing.double_sided_card_info ?? [])
    .filter((side) => side.is_DFC);
  return {
    isFront: sides.some((side) => side.is_front),
    isBack: sides.some((side) => !side.is_front),
  };
}

export function toCardRow(raw: RawCard): CardRow {
  const isHero = raw.types.includes('Hero');
  const { isFront, isBack } = doubleFacedSides(raw);
  const playable =
    isHero && isBack && !isFront
      ? []
      : formatNames.filter((name) => {
          const key = formatKeys[name];
          return (
            raw[`${key}_legal`] &&
            !raw[`${key}_banned`] &&
            !raw[`${key}_suspended`]
          );
        });
  const isRetired = (key: FormatKey) => !!raw[`${key}_living_legend`];

  return {
    id: raw.unique_id,
    name: raw.name,
    types: raw.types,
    pitch: raw.pitch ? Number(raw.pitch) : null,
    isHero,
    hasBack: isHero && isFront && !isBack,
    legalFormats: playable.filter((name) => !isRetired(formatKeys[name])),
    livingLegendFormats: playable.filter((name) => isRetired(formatKeys[name])),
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

export async function saveCards(db: NodePgDatabase, rows: CardRow[]) {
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
            hasBack: sql`excluded.has_back`,
            legalFormats: sql`excluded.legal_formats`,
            livingLegendFormats: sql`excluded.living_legend_formats`,
          },
        });
    }
  });
}

export async function importCards(db: NodePgDatabase) {
  const rows = (await loadRawCards()).map(toCardRow);
  await saveCards(db, rows);
  return rows.length;
}
