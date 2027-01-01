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

// It goes by file name, so a replaced picture would stay the old one.
sharp.cache(false);

/** Null for a file that has just been deleted. */
async function modifiedAt(file: string) {
  return stat(file).then(
    ({ mtimeMs }) => mtimeMs,
    () => null,
  );
}

/** Keeps what was made of a file until the file changes. A failure is not kept. */
function keepPerFile<T>(make: (file: string) => Promise<T | null>) {
  const kept = new Map<string, { mtimeMs: number; made: Promise<T | null> }>();
  return async (file: string) => {
    const mtimeMs = await modifiedAt(file);
    if (mtimeMs === null) return null;
    const known = kept.get(file);
    if (known?.mtimeMs === mtimeMs) return known.made;
    const made = make(file);
    kept.set(file, { mtimeMs, made });
    const result = await made;
    if (result === null && kept.get(file)?.made === made) kept.delete(file);
    return result;
  };
}

const sizeOf = keepPerFile((file) =>
  sharp(file)
    .metadata()
    .catch(() => null),
);

const shrink = keepPerFile((file) =>
  sharp(file)
    .resize({ width: 600, withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer()
    .catch(() => null),
);

type Sources = Record<string, { artist?: string | null }>;

async function readSources(folder: string): Promise<Sources> {
  return readFile(path.join(folder, 'sources.json'), 'utf8')
    .then((text) => JSON.parse(text))
    .catch(() => ({}));
}

function artistOf(name: string, sources: Sources): string | null {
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
  return (await findHeroArts([{ name: hero, side }], folder))[0];
}

/** Reads the folder once, and each hero's picture once, however many ask for it. */
export async function findHeroArts(
  heroes: { name: string; side: Side }[],
  folder = heroArtFolder,
): Promise<(HeroArt | null)[]> {
  const [files, sources] = await Promise.all([
    readdir(folder).catch((): string[] => []),
    readSources(folder),
  ]);
  const found = new Map<string, Promise<HeroArt | null>>();
  return Promise.all(
    heroes.map((hero) => {
      const name = shownName(hero.name, hero.side);
      const art = found.get(name) ?? describeArt(name, files, sources, folder);
      found.set(name, art);
      return art;
    }),
  );
}

async function describeArt(
  name: string,
  files: string[],
  sources: Sources,
  folder: string,
): Promise<HeroArt | null> {
  const found = artFile(files, name);
  if (!found) return null;
  const file = path.join(folder, found);
  const [size, mtimeMs] = await Promise.all([sizeOf(file), modifiedAt(file)]);
  if (!size || mtimeMs === null) return null;
  return {
    // Browsers keep a picture for an hour; a replaced one has another address.
    src: `/hero-art/${encodeURIComponent(found)}?v=${Math.round(mtimeMs)}`,
    artist: artistOf(name, sources),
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

/** For lists: the whole picture weighs up to 1 MB. */
export async function readSmallHeroArt(file: string, folder = heroArtFolder) {
  const files = await readdir(folder).catch((): string[] => []);
  if (!files.includes(file)) return null;
  const bytes = await shrink(path.join(folder, file));
  return bytes && { bytes, mime: 'image/jpeg' };
}
