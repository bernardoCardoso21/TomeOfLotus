import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test } from 'vitest';
import { db } from '@/db/client';
import { article, section } from '@/db/schema';
import { makeArticle, makeUser, resetDb } from '@/test/db';
import { addSection, listSections, saveSection } from './sections';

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
      .update(article)
      .set({ updatedAt: new Date(0) })
      .where(eq(article.id, saved.id));
    await saveSection(owner, section.id, {
      content,
      version: 1,
      writer: 'tab-1',
    });
    const [after] = await db.select().from(article);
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
