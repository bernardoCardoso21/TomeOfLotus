import { mkdtemp, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { expect, test } from 'vitest';
import {
  artFile,
  findHeroArt,
  findHeroArts,
  readHeroArt,
  readSmallHeroArt,
} from './hero-art';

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

test('finds the art of many heroes, in their order', async () => {
  const folder = await folderWith({
    'Dromai.jpg': png,
    'viserai, usurper.jpg': png,
    'sources.json': JSON.stringify({ Dromai: { artist: 'Test Artist' } }),
  });
  const arts = await findHeroArts(
    [
      { name: 'Viserai, the Forsaken', side: 'back' },
      { name: 'Kano', side: 'front' },
      { name: 'Dromai', side: 'front' },
      { name: 'Viserai, the Forsaken', side: 'front' },
      { name: 'Dromai', side: 'front' },
    ],
    folder,
  );
  expect(arts.map((art) => art?.src.split('?')[0] ?? null)).toEqual([
    '/hero-art/viserai%2C%20usurper.jpg',
    null,
    '/hero-art/Dromai.jpg',
    null,
    '/hero-art/Dromai.jpg',
  ]);
  expect(arts[2]?.artist).toBe('Test Artist');
  expect(await findHeroArts([], folder)).toEqual([]);
});

test('a small picture is 600 wide in its own proportions, and never enlarged', async () => {
  const large = await sharp({
    create: { width: 1800, height: 2700, channels: 3, background: '#804020' },
  })
    .jpeg()
    .toBuffer();
  const folder = await folderWith({ 'large.jpg': large, 'tiny.png': png });
  const sizeOf = async (file: string) => {
    const art = await readSmallHeroArt(file, folder);
    const { width, height, format } = await sharp(art!.bytes).metadata();
    expect(art!.mime).toBe(`image/${format}`);
    return [width, height];
  };
  expect(await sizeOf('large.jpg')).toEqual([600, 900]);
  expect(await sizeOf('tiny.png')).toEqual([2, 3]);
});

test('a replaced picture has a new size, and a new small picture', async () => {
  const picture = (width: number, height: number) =>
    sharp({ create: { width, height, channels: 3, background: '#804020' } })
      .jpeg()
      .toBuffer();
  const folder = await folderWith({ 'Dromai.jpg': await picture(20, 30) });
  const file = path.join(folder, 'Dromai.jpg');
  const sizes = async () => {
    const art = await findHeroArt('Dromai', 'front', folder);
    const small = await readSmallHeroArt('Dromai.jpg', folder);
    return [art?.width, (await sharp(small!.bytes).metadata()).width];
  };
  expect(await sizes()).toEqual([20, 20]);
  expect(await sizes()).toEqual([20, 20]);
  await writeFile(file, await picture(40, 60));
  const later = new Date(Date.now() + 5000);
  await utimes(file, later, later);
  expect(await sizes()).toEqual([40, 40]);
});

test('a picture that could not be read once is tried again', async () => {
  const folder = await folderWith({ 'Dromai.jpg': png.subarray(0, 30) });
  const file = path.join(folder, 'Dromai.jpg');
  const time = new Date(2027, 0, 1);
  await utimes(file, time, time);
  expect(await findHeroArt('Dromai', 'front', folder)).toBeNull();
  expect(await readSmallHeroArt('Dromai.jpg', folder)).toBeNull();
  await writeFile(file, png);
  await utimes(file, time, time);
  expect((await findHeroArt('Dromai', 'front', folder))?.width).toBe(2);
  expect(await readSmallHeroArt('Dromai.jpg', folder)).not.toBeNull();
});

test('makes small pictures of nothing but pictures in the folder', async () => {
  const folder = await folderWith({
    'sources.json': '{}',
    'page.png': '<script>',
    'broken.png': png.subarray(0, 30),
  });
  for (const file of ['sources.json', 'page.png', 'broken.png', '../a.png'])
    expect(await readSmallHeroArt(file, folder)).toBeNull();
});
