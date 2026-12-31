import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test } from 'vitest';
import { db } from '@/db/client';
import { article } from '@/db/schema';
import { makeArticle, makeList, makeUser, resetDb } from '@/test/db';
import { canRead } from './access';
import { listArticlesOf, listPublicArticles } from './article-lists';

const visibilities = ['public', 'friends', 'private'] as const;

beforeEach(resetDb);

/** One user with an article of each visibility. */
async function makeOwner() {
  const {
    owner,
    article: first,
    hero,
  } = await makeArticle({
    visibility: 'public',
  });
  const others = await db
    .insert(article)
    .values(
      (['friends', 'private'] as const).map((visibility) => ({
        ...first,
        id: undefined,
        visibility,
      })),
    )
    .returning();
  const articles = [first, ...others];
  for (const { id } of articles) await makeList(id, hero.id);
  return { owner, articles };
}

async function setUpdated(id: string, updatedAt: Date) {
  await db.update(article).set({ updatedAt }).where(eq(article.id, id));
}

describe('listArticlesOf', () => {
  test.each(['the owner', 'a stranger', 'a visitor'])(
    'gives %s what the access rule lets them read',
    async (who) => {
      const { owner } = await makeOwner();
      await makeOwner();
      const viewer = {
        'the owner': owner,
        'a stranger': await makeUser(),
        'a visitor': null,
      }[who]!;
      const allowed = visibilities.filter((visibility) =>
        canRead(viewer, { ownerId: owner.id, visibility }, false),
      );
      const listed = await listArticlesOf(viewer, owner.id);
      expect(listed.map((a) => a.visibility).sort()).toEqual(allowed.sort());
    },
  );
});

describe('listPublicArticles', () => {
  test('lists the public articles of everyone, newest update first', async () => {
    const first = await makeOwner();
    const second = await makeOwner();
    await setUpdated(first.articles[0].id, new Date(2026, 11, 30, 12));
    await setUpdated(second.articles[0].id, new Date(2026, 11, 29, 12));
    expect((await listPublicArticles()).map((a) => a.id)).toEqual([
      first.articles[0].id,
      second.articles[0].id,
    ]);

    await setUpdated(second.articles[0].id, new Date(2026, 11, 31, 12));
    expect((await listPublicArticles()).map((a) => a.id)).toEqual([
      second.articles[0].id,
      first.articles[0].id,
    ]);
  });

  test('says what a card shows', async () => {
    const { owner, articles } = await makeOwner();
    await setUpdated(articles[0].id, new Date(2026, 11, 30, 12));
    expect(await listPublicArticles()).toEqual([
      {
        id: articles[0].id,
        title: 'Viserai journal',
        visibility: 'public',
        format: 'Classic Constructed',
        hero: {
          name: 'Viserai, Rune Blood',
          imageUrl: 'https://cards.test/hero.png',
        },
        author: owner.id,
        updatedOn: '2026-12-30',
        record: null,
      },
    ]);
  });

  test('is empty when there is nothing public', async () => {
    expect(await listPublicArticles()).toEqual([]);
  });
});
