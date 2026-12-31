import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import { findHeroArt } from './hero-art';

async function folderWith(...files: string[]) {
  const folder = await mkdtemp(path.join(tmpdir(), 'hero-art-'));
  for (const file of files) await writeFile(path.join(folder, file), '');
  return folder;
}

test('finds the art of a character, whatever the version of the hero', async () => {
  const folder = await folderWith('dromai.jpg', 'data-doll-mkii.webp');
  expect(await findHeroArt('Dromai, Ash Artist', folder)).toBe(
    '/art/heroes/dromai.jpg',
  );
  expect(await findHeroArt('Dromai', folder)).toBe('/art/heroes/dromai.jpg');
  expect(await findHeroArt('Data Doll MKII', folder)).toBe(
    '/art/heroes/data-doll-mkii.webp',
  );
});

test('gives null for a hero without art, other files and no folder', async () => {
  const folder = await folderWith('dromai.txt', 'viserai-old.jpg');
  expect(await findHeroArt('Dromai', folder)).toBeNull();
  expect(await findHeroArt('Viserai, Rune Blood', folder)).toBeNull();
  expect(await findHeroArt('Dromai', path.join(folder, 'none'))).toBeNull();
});
