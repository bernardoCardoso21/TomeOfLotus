import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { db } from '@/db/client';
import { article as articleTable, image, section } from '@/db/schema';
import { makeArticle, makeUser, memoryStorage, resetDb } from '@/test/db';
import { saveImage } from './images';
import {
  addSection,
  deleteSection,
  listSections,
  saveSection,
} from './sections';

const now = new Date(2026, 11, 30, 12);
const content = [{ id: 'b1', type: 'paragraph', content: [], children: [] }];

beforeEach(resetDb);

async function articleWithSection() {
  const made = await makeArticle({ visibility: 'public' });
  const added = await addSection(made.owner, made.article.id, 'Week 1', now);
  return { ...made, section: added! };
}

describe('addSection', () => {
  test('adds sections at the bottom with the date of creation', async () => {
    const { owner, article } = await articleWithSection();
    await addSection(owner, article.id, ' Week 2 ', now);
    expect(await listSections(article.id)).toMatchObject([
      { title: 'Week 1', createdOn: '2026-12-30', content: [], version: 1 },
      { title: 'Week 2', createdOn: '2026-12-30', content: [], version: 1 },
    ]);
  });

  test('refuses anyone but the owner, and a blank title', async () => {
    const { owner, article } = await makeArticle({ visibility: 'public' });
    const reader = await makeUser();
    expect(await addSection(reader, article.id, 'Mine', now)).toBeNull();
    expect(await addSection(null, article.id, 'Mine', now)).toBeNull();
    expect(await addSection(owner, article.id, '  ', now)).toBeNull();
    expect(await db.$count(section)).toBe(0);
  });
});

describe('saveSection', () => {
  test('saves the content and moves to the next version', async () => {
    const { owner, article, section } = await articleWithSection();
    expect(
      await saveSection(owner, section.id, {
        content,
        version: 1,
        writer: 'tab-1',
      }),
    ).toEqual({ status: 'saved', version: 2 });
    expect(await listSections(article.id)).toMatchObject([
      { title: 'Week 1', content, version: 2 },
    ]);
  });

  test('a rename keeps the content and the date of creation', async () => {
    const { owner, article, section } = await articleWithSection();
    await saveSection(owner, section.id, {
      content,
      version: 1,
      writer: 'tab-1',
    });
    await saveSection(owner, section.id, {
      title: 'Armory',
      version: 2,
      writer: 'tab-1',
    });
    expect(await listSections(article.id)).toMatchObject([
      { title: 'Armory', content, createdOn: '2026-12-30' },
    ]);
  });

  test('marks the article as updated', async () => {
    const { owner, article: saved, section } = await articleWithSection();
    await db
      .update(articleTable)
      .set({ updatedAt: new Date(0) })
      .where(eq(articleTable.id, saved.id));
    await saveSection(owner, section.id, {
      content,
      version: 1,
      writer: 'tab-1',
    });
    const [after] = await db.select().from(articleTable);
    expect(after.updatedAt.getTime()).toBeGreaterThan(0);
  });

  test('a save from an older version changes nothing', async () => {
    const { owner, article, section } = await articleWithSection();
    await saveSection(owner, section.id, {
      title: 'Newer',
      version: 1,
      writer: 'tab-1',
    });
    expect(
      await saveSection(owner, section.id, {
        title: 'Stale',
        version: 1,
        writer: 'tab-2',
      }),
    ).toEqual({ status: 'conflict' });
    expect(await listSections(article.id)).toMatchObject([{ title: 'Newer' }]);
  });

  test('of two simultaneous saves only one wins', async () => {
    const { owner, section } = await articleWithSection();
    const results = await Promise.all([
      saveSection(owner, section.id, {
        title: 'A',
        version: 1,
        writer: 'tab-1',
      }),
      saveSection(owner, section.id, {
        title: 'B',
        version: 1,
        writer: 'tab-2',
      }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['conflict', 'saved']);
  });

  test('refuses anyone but the owner, without saying why', async () => {
    const { article, section } = await articleWithSection();
    const patch = { title: 'Hacked', version: 1, writer: 'tab-1' };
    const refused = { status: 'not-found' };
    expect(await saveSection(await makeUser(), section.id, patch)).toEqual(
      refused,
    );
    expect(await saveSection(null, section.id, patch)).toEqual(refused);
    expect(await saveSection(null, 'not-a-uuid', patch)).toEqual(refused);
    expect(await listSections(article.id)).toMatchObject([{ title: 'Week 1' }]);
  });

  test('refuses a blank title', async () => {
    const { owner, section } = await articleWithSection();
    expect(
      await saveSection(owner, section.id, {
        title: ' ',
        version: 1,
        writer: 'tab-1',
      }),
    ).toEqual({ status: 'invalid' });
  });

  test('a tab may repeat a save whose answer it never got', async () => {
    const { owner, article, section } = await articleWithSection();
    await saveSection(owner, section.id, {
      title: 'Sent',
      version: 1,
      writer: 'tab-1',
    });
    expect(
      await saveSection(owner, section.id, {
        title: 'Sent, and more',
        version: 1,
        writer: 'tab-1',
      }),
    ).toEqual({ status: 'saved', version: 3 });
    expect(await listSections(article.id)).toMatchObject([
      { title: 'Sent, and more' },
    ]);
  });
});

describe('deleteSection', () => {
  test('the owner deletes one section and keeps the others', async () => {
    const { owner, article, section } = await articleWithSection();
    await addSection(owner, article.id, 'Week 2', now);
    expect(await deleteSection(owner, section.id, memoryStorage())).toBe(true);
    expect(await listSections(article.id)).toMatchObject([{ title: 'Week 2' }]);
  });

  test('refuses anyone but the owner, and an unknown section', async () => {
    const { owner, section: kept } = await articleWithSection();
    const storage = memoryStorage();
    expect(await deleteSection(await makeUser(), kept.id, storage)).toBe(false);
    expect(await deleteSection(null, kept.id, storage)).toBe(false);
    expect(await deleteSection(owner, randomUUID(), storage)).toBe(false);
    expect(await deleteSection(owner, 'not-a-uuid', storage)).toBe(false);
    expect(await db.$count(section)).toBe(1);
  });

  test('deletes the images only that section uses', async () => {
    const { owner, article, section: doomed } = await articleWithSection();
    const other = await addSection(owner, article.id, 'Week 2', now);
    const storage = memoryStorage();
    const upload = async (to: { id: string }) => {
      const png = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');
      const saved = await saveImage(owner, to.id, png, storage);
      if (!saved.ok) throw new Error(saved.reason);
      return saved.id;
    };
    const imageBlock = (id: string) => ({
      type: 'image',
      props: { url: `/images/${id}` },
    });
    const own = await upload(article);
    const shared = await upload(article);
    const [elsewhere] = await db
      .insert(articleTable)
      .values({ ...article, id: undefined })
      .returning();
    const fromElsewhere = await upload(elsewhere);

    const save = { version: 1, writer: 'tab-1' };
    await saveSection(owner, doomed.id, {
      ...save,
      content: [own, shared, fromElsewhere].map(imageBlock),
    });
    await saveSection(owner, other!.id, {
      ...save,
      content: [imageBlock(shared)],
    });

    expect(await deleteSection(owner, doomed.id, storage)).toBe(true);
    const kept = [shared, fromElsewhere].sort();
    expect([...storage.files.keys()].sort()).toEqual(kept);
    const rows = await db.select({ id: image.id }).from(image);
    expect(rows.map((row) => row.id).sort()).toEqual(kept);
  });

  test('keeps an image that another article of the owner uses', async () => {
    const { owner, article, section: doomed } = await articleWithSection();
    const storage = memoryStorage();
    const png = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');
    const saved = await saveImage(owner, article.id, png, storage);
    if (!saved.ok) throw new Error(saved.reason);
    const [other] = await db
      .insert(articleTable)
      .values({ ...article, id: undefined })
      .returning();
    const copy = await addSection(owner, other.id, 'Copy', now);
    for (const id of [doomed.id, copy!.id]) {
      await saveSection(owner, id, {
        content: [{ type: 'image', props: { url: `/images/${saved.id}` } }],
        version: 1,
        writer: 'tab-1',
      });
    }
    await deleteSection(owner, doomed.id, storage);
    expect(storage.files.has(saved.id)).toBe(true);
    expect(await db.$count(image)).toBe(1);
  });

  test('a file that cannot be removed does not fail the deletion', async () => {
    const { owner, article, section: doomed } = await articleWithSection();
    const storage = {
      ...memoryStorage(),
      delete: () => Promise.reject(new Error('locked')),
    };
    const png = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');
    const saved = await saveImage(owner, article.id, png, storage);
    if (!saved.ok) throw new Error(saved.reason);
    await saveSection(owner, doomed.id, {
      content: [{ type: 'image', props: { url: `/images/${saved.id}` } }],
      version: 1,
      writer: 'tab-1',
    });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await deleteSection(owner, doomed.id, storage)).toBe(true);
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });
});
