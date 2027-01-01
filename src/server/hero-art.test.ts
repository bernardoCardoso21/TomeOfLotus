import { mkdtemp, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import { artFile, findHeroArt, readHeroArt } from './hero-art';

// A picture of 2 by 3.
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMQVDIWVDJmQKEAGGMCZVKzic8AAAAASUVORK5CYII=',
  'base64',
);

async function folderWith(files: Record<string, string | Buffer>) {
  const folder = await mkdtemp(path.join(tmpdir(), 'hero-art-'));
  for (const [file, content] of Object.entries(files))
    await writeFile(path.join(folder, file), content);
  return folder;
}

test('finds the art named after the card, and no other version', async () => {
  const folder = await folderWith({
    'Dromai, Ash Artist.jpg': png,
    'dash io.webp': png,
  });
  expect(
    await findHeroArt('Dromai, Ash Artist', 'front', folder),
  ).toMatchObject({
    src: expect.stringMatching(
      /^\/hero-art\/Dromai%2C%20Ash%20Artist\.jpg\?v=\d+$/,
    ),
    artist: null,
    width: 2,
    height: 3,
  });
  expect(await findHeroArt('Dromai', 'front', folder)).toBeNull();
  expect((await findHeroArt('Dash I/O', 'front', folder))?.src).toContain(
    '/hero-art/dash%20io.webp?',
  );
});

test('the back has the art of its own name', async () => {
  const folder = await folderWith({
    'viserai, usurper.jpg': png,
    'Min, Genius.jpg': png,
  });
  const name = 'Viserai, the Forsaken';
  expect((await findHeroArt(name, 'back', folder))?.src).toContain(
    '/hero-art/viserai%2C%20usurper.jpg?',
  );
  expect(await findHeroArt(name, 'front', folder)).toBeNull();
  expect(await findHeroArt('Min, Genius', 'back', folder)).toBeNull();
});

test('names the artist when the sources do', async () => {
  const folder = await folderWith({
    'azalea, ace of spades.jpg': png,
    'Dromai.jpg': png,
    'sources.json': JSON.stringify({
      'Azalea, Ace of Spades': { artist: 'Jessada Sutthi' },
      Dromai: { artist: null },
    }),
  });
  const azalea = await findHeroArt('Azalea, Ace of Spades', 'front', folder);
  expect(azalea?.artist).toBe('Jessada Sutthi');
  expect((await findHeroArt('Dromai', 'front', folder))?.artist).toBeNull();
});

test('gives null for a hero without art, other files and no folder', async () => {
  const folder = await folderWith({ 'Dromai.txt': '', 'Viserai-old.jpg': '' });
  expect(await findHeroArt('Dromai', 'front', folder)).toBeNull();
  expect(await findHeroArt('Viserai', 'front', folder)).toBeNull();
  expect(
    await findHeroArt('Dromai', 'front', path.join(folder, 'none')),
  ).toBeNull();
});

test('a picture replaced under the same name has a new address', async () => {
  const folder = await folderWith({ 'Dromai.jpg': png });
  const before = await findHeroArt('Dromai', 'front', folder);
  const later = new Date(Date.now() + 5000);
  await utimes(path.join(folder, 'Dromai.jpg'), later, later);
  const after = await findHeroArt('Dromai', 'front', folder);
  expect(after?.src).not.toBe(before?.src);
});

test('a file that is no picture counts as no art', async () => {
  const folder = await folderWith({ 'Dromai.jpg': 'not a picture' });
  expect(await findHeroArt('Dromai', 'front', folder)).toBeNull();
});

test('reads a picture with its type', async () => {
  const folder = await folderWith({ 'dromai.png': png });
  const art = await readHeroArt('dromai.png', folder);
  expect(art?.mime).toBe('image/png');
  expect(art && Buffer.from(art.bytes).equals(png)).toBe(true);
});

test('reads nothing outside the folder and nothing but pictures', async () => {
  const folder = await folderWith({
    'sources.json': '{}',
    'page.png': '<script>',
    'dromai.png': png,
  });
  const inside = path.basename(folder);
  for (const file of [
    'sources.json',
    'page.png',
    'none.png',
    '../../.env.local',
    '..%2F..%2F.env.local',
    `../${inside}/dromai.png`,
    '',
  ])
    expect(await readHeroArt(file, folder)).toBeNull();
});

test('finds a file whatever the case of its name', () => {
  expect(artFile(['notes.txt', 'Dromai.JPG'], 'Dromai')).toBe('Dromai.JPG');
});
