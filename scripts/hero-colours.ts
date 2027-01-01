import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { and, eq, sql } from 'drizzle-orm';
import { format } from 'prettier';
import sharp from 'sharp';
import { coloursFrom, type HeroColours } from '../src/lib/colour';
import { nameKey, shownName, type Side } from '../src/lib/hero-name';
import { artFile } from '../src/server/hero-art';
import type { HeroThemes } from '../src/server/hero-theme';

const coloursFile = path.resolve('src/lib/hero-colours.json');
const artFolder = path.resolve(process.env.HERO_ART_DIR ?? 'public/art/heroes');

export function mergeColours(
  saved: HeroThemes,
  found: Record<string, HeroColours>,
): HeroThemes {
  const merged: HeroThemes = { ...saved };
  for (const [name, colours] of Object.entries(found))
    if (!saved[name]?.fixed) merged[name] = { ...saved[name], ...colours };
  return Object.fromEntries(
    Object.entries(merged).sort(([a], [b]) => (a < b ? -1 : 1)),
  );
}

type Hero = { id: string; name: string; hasBack: boolean };
type Pick = { name: string; cardId: string; side: Side };

/** Every hero, and every back once: two heroes may share one. */
export function pickCards(heroes: Hero[]): Pick[] {
  const picks = new Map<string, Pick>();
  for (const { id, name, hasBack } of heroes)
    for (const side of ['front', 'back'] as const) {
      const shown = shownName(name, side);
      if ((side === 'front' || hasBack) && !picks.has(shown))
        picks.set(shown, { name: shown, cardId: id, side });
    }
  return [...picks.values()];
}

/** Four at a time. A picture that fails is left out, for a later run. */
export async function collectColours(
  picks: Pick[],
  read: (pick: Pick) => Promise<HeroColours | null>,
) {
  const found: Record<string, HeroColours> = {};
  const missing: string[] = [];
  const waiting = [...picks];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let pick = waiting.shift(); pick; pick = waiting.shift()) {
        const colours = await read(pick).catch((error) => {
          console.error(`${pick.name}: ${error.message}`);
          return null;
        });
        if (colours) found[pick.name] = colours;
        else missing.push(pick.name);
      }
    }),
  );
  return { found, missing: missing.sort() };
}

/** The picture of a card, without its frame and text. */
async function cardPicture(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const image = sharp(Buffer.from(await response.arrayBuffer()));
  const { width, height } = await image.metadata();
  return image.extract({
    left: Math.round(width * 0.12),
    top: Math.round(height * 0.16),
    width: Math.round(width * 0.76),
    height: Math.round(height * 0.34),
  });
}

async function main() {
  // Imported here, so that the tests of this file need no database.
  const { db } = await import('../src/db/client');
  const { card } = await import('../src/db/schema');
  const { cardImageUrl } = await import('../src/server/cards');
  const heroes = await db
    .select({
      id: card.id,
      name: card.name,
      hasBack: card.hasBack,
    })
    .from(card)
    .where(
      and(eq(card.isHero, true), sql`cardinality(${card.legalFormats}) > 0`),
    )
    .orderBy(card.name);
  const wanted = process.argv.slice(2).map(nameKey);
  const picks = pickCards(heroes).filter(
    ({ name }) => wanted.length === 0 || wanted.includes(nameKey(name)),
  );
  const art = await readdir(artFolder).catch((): string[] => []);

  async function read({ name, cardId, side }: Pick) {
    const file = artFile(art, name);
    const url = file ? null : await cardImageUrl(cardId, side);
    if (!file && !url) return null;
    const picture = file
      ? sharp(path.join(artFolder, file))
      : await cardPicture(url!);
    const pixels = await picture
      .resize(64, 64, { fit: 'fill' })
      .removeAlpha()
      .toColourspace('srgb')
      .raw()
      .toBuffer();
    console.log(`${name}: ${file ?? 'card'}`);
    return coloursFrom(pixels);
  }

  const { found, missing } = await collectColours(picks, read);
  const saved = JSON.parse(await readFile(coloursFile, 'utf8'));
  await writeFile(
    coloursFile,
    await format(JSON.stringify(mergeColours(saved, found)), {
      parser: 'json',
    }),
  );
  if (missing.length > 0)
    console.error(
      `No picture for: ${missing.join(' | ')}. Card Vault may have failed; run again with these names.`,
    );
  process.exit(missing.length > 0 ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
