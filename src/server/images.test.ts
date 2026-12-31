import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, test } from 'vitest';
import { db } from '@/db/client';
import { image } from '@/db/schema';
import {
  makeArticle,
  makeFriends,
  makeUser,
  memoryStorage,
  resetDb,
} from '@/test/db';
import { imageIdsIn, maxImageBytes, readImage, saveImage } from './images';

const png = Buffer.from('\x89PNG\r\n\x1a\nboard', 'latin1');

beforeEach(resetDb);

describe('saveImage', () => {
  test('the owner stores the bytes and a row', async () => {
    const { owner, article } = await makeArticle({ visibility: 'public' });
    const storage = memoryStorage();
    const saved = await saveImage(owner, article.id, png, storage);
    expect(saved).toEqual({ ok: true, id: expect.any(String) });
    const [row] = await db.select().from(image);
    expect(row).toMatchObject({
      articleId: article.id,
      mime: 'image/png',
      bytes: png.length,
    });
    expect(storage.files.get(row.id)).toEqual(png);
  });

  test('refuses others, other types and large files, and stores nothing', async () => {
    const { owner, article } = await makeArticle({ visibility: 'public' });
    const storage = memoryStorage();
    const save = async (
      viewer: { id: string } | null,
      bytes: Buffer,
      id = article.id,
    ) => saveImage(viewer, id, bytes, storage);
    const refused = (reason: string) => ({ ok: false, reason });

    expect(await save(await makeUser(), png)).toEqual(refused('not-found'));
    expect(await save(null, png)).toEqual(refused('not-found'));
    expect(await save(owner, png, 'not-a-uuid')).toEqual(refused('not-found'));
    expect(await save(owner, Buffer.from('<svg/>'))).toEqual(refused('type'));
    const large = Buffer.concat([png, Buffer.alloc(maxImageBytes)]);
    expect(await save(owner, large.subarray(0, maxImageBytes + 1))).toEqual(
      refused('size'),
    );
    expect(storage.files.size).toBe(0);
    expect(await db.$count(image)).toBe(0);
  });

  test('accepts a file of exactly 10 MB', async () => {
    const { owner, article } = await makeArticle({ visibility: 'public' });
    const largest = Buffer.concat([png, Buffer.alloc(maxImageBytes)]);
    expect(
      await saveImage(
        owner,
        article.id,
        largest.subarray(0, maxImageBytes),
        memoryStorage(),
      ),
    ).toMatchObject({ ok: true });
  });
});

describe('readImage', () => {
  async function savedImage(visibility: 'public' | 'private' | 'friends') {
    const { owner, article } = await makeArticle({ visibility });
    const storage = memoryStorage();
    const saved = await saveImage(owner, article.id, png, storage);
    if (!saved.ok) throw new Error(saved.reason);
    return { owner, storage, id: saved.id };
  }

  test('anyone reads an image of a public article', async () => {
    const { storage, id } = await savedImage('public');
    const expected = { mime: 'image/png', bytes: png };
    expect(await readImage(null, id, storage)).toEqual(expected);
    expect(await readImage(await makeUser(), id, storage)).toEqual(expected);
  });

  test('only the owner reads an image of a private article', async () => {
    const { owner, storage, id } = await savedImage('private');
    expect(await readImage(owner, id, storage)).not.toBeNull();
    expect(await readImage(null, id, storage)).toBeNull();
    expect(await readImage(await makeUser(), id, storage)).toBeNull();
  });

  test('friends read an image of a friends article, and nobody else', async () => {
    const { owner, storage, id } = await savedImage('friends');
    const friend = await makeUser();
    await makeFriends(friend, owner);
    expect(await readImage(friend, id, storage)).not.toBeNull();
    expect(await readImage(null, id, storage)).toBeNull();
    expect(await readImage(await makeUser(), id, storage)).toBeNull();
  });

  test('gives null for an image that does not exist', async () => {
    const storage = memoryStorage();
    expect(await readImage(null, randomUUID(), storage)).toBeNull();
    expect(await readImage(null, 'not-a-uuid', storage)).toBeNull();
  });
});

test('imageIdsIn finds uploaded images at any depth, and nothing else', () => {
  const [a, b] = [randomUUID(), randomUUID()];
  const block = (url: string, children: unknown[] = []) => ({
    type: 'image',
    props: { url },
    children,
  });
  expect(
    imageIdsIn([
      block(`/images/${a}`),
      { type: 'paragraph', children: [block(`/images/${b}`)] },
      block(`https://elsewhere.test/images/${randomUUID()}`),
      block(''),
    ]),
  ).toEqual([a, b]);
});
