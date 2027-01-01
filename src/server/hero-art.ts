import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { nameKey, shownName, type Side } from '@/lib/hero-name';
import { imageType } from './image-type';

const heroArtFolder = path.resolve(
  /* turbopackIgnore: true */ process.env.HERO_ART_DIR ?? 'public/art/heroes',
);

export type HeroArt = {
  src: string;
  artist: string | null;
  width: number;
  height: number;
};

async function artistOf(name: string, folder: string): Promise<string | null> {
  const sources: Record<string, { artist?: string | null }> = await readFile(
    path.join(folder, 'sources.json'),
    'utf8',
  )
    .then((text) => JSON.parse(text))
    .catch(() => ({}));
  const listed = Object.keys(sources).find(
    (source) => nameKey(source) === nameKey(name),
  );
  return (listed && sources[listed].artist) || null;
}

export function artFile(files: string[], cardName: string) {
  return files.find((file) => {
    const { name, ext } = path.parse(file);
    return (
      nameKey(name) === nameKey(cardName) &&
      ['.jpg', '.jpeg', '.png', '.webp'].includes(ext.toLowerCase())
    );
  });
}

/** Full art is added by hand, named after the card: `Dromai, Ash Artist.jpg`. */
export async function findHeroArt(
  hero: string,
  side: Side,
  folder = heroArtFolder,
): Promise<HeroArt | null> {
  const files = await readdir(folder).catch((): string[] => []);
  const name = shownName(hero, side);
  const found = artFile(files, name);
  if (!found) return null;
  const file = path.join(folder, found);
  const [size, { mtimeMs }, artist] = await Promise.all([
    sharp(file)
      .metadata()
      .catch(() => null),
    stat(file),
    artistOf(name, folder),
  ]);
  if (!size) return null;
  return {
    // Browsers keep a picture for an hour; a replaced one has another address.
    src: `/hero-art/${encodeURIComponent(found)}?v=${Math.round(mtimeMs)}`,
    artist,
    width: size.width,
    height: size.height,
  };
}

/** Only a name from the folder's own list is read, so no path leads out of it. */
export async function readHeroArt(file: string, folder = heroArtFolder) {
  const files = await readdir(folder).catch((): string[] => []);
  if (!files.includes(file)) return null;
  const bytes = await readFile(path.join(folder, file));
  const mime = imageType(bytes);
  return mime && { bytes, mime };
}
