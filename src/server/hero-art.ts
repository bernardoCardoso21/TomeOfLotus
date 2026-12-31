import { readdir } from 'node:fs/promises';
import path from 'node:path';

const heroArtFolder = path.join(process.cwd(), 'public', 'art', 'heroes');

/** Large art is added by hand, one file per character: `dromai.jpg`. */
export async function findHeroArt(
  hero: string,
  folder = heroArtFolder,
): Promise<string | null> {
  const [character] = hero.split(',');
  const name = character
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const files = await readdir(folder).catch(() => []);
  const found = files.find((file) => {
    const { name: base, ext } = path.parse(file.toLowerCase());
    return base === name && ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
  });
  return found ? `/art/heroes/${found}` : null;
}
