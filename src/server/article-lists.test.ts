import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test } from 'vitest';
import { db } from '@/db/client';
import { article } from '@/db/schema';
import {
  makeArticle,
  makeFriends,
  makeList,
  makeUser,
  resetDb,
} from '@/test/db';
import { canRead } from './access';
import {
  listArticlesOf,
  listFriendsArticles,
  listPublicArticles,
} from './article-lists';
import { requestFriend } from './friends';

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
  test.each([
    'the owner',
    'a friend who asked',
    'a friend who was asked',
    'someone who asked',
    'someone who was asked',
    'a stranger',
    'a visitor',
  ])('gives %s what the access rule lets them read', async (who) => {
    const { owner } = await makeOwner();
    await makeOwner();
    const someone = await makeUser();
    if (who === 'a friend who asked') await makeFriends(someone, owner);
    if (who === 'a friend who was asked') await makeFriends(owner, someone);
    if (who === 'someone who asked') await requestFriend(someone.id, owner.id);
    if (who === 'someone who was asked')
      await requestFriend(owner.id, someone.id);
    const viewer =
      who === 'the owner' ? owner : who === 'a visitor' ? null : someone;
    const allowed = visibilities.filter((visibility) =>
      canRead(
        viewer,
        { ownerId: owner.id, visibility },
        who.startsWith('a friend'),
      ),
    );
    const listed = await listArticlesOf(viewer, owner.id);
    expect(listed.map((a) => a.visibility).sort()).toEqual(allowed.sort());
  });

  test('gives the newest update first', async () => {
    const { owner, articles } = await makeOwner();
    const [first, second, third] = articles.map(({ id }) => id);
    await setUpdated(first, new Date(2026, 11, 30, 12));
    await setUpdated(second, new Date(2026, 11, 29, 12));
    await setUpdated(third, new Date(2026, 11, 31, 12));
    expect((await listArticlesOf(owner, owner.id)).map((a) => a.id)).toEqual([
      third,
      first,
      second,
    ]);
  });
});

test("listFriendsArticles gives friends' friends articles only, newest update first", async () => {
  const me = await makeOwner();
  const [first, second, asking] = [
    await makeOwner(),
    await makeOwner(),
    await makeOwner(),
  ];
  await makeFriends(me.owner, first.owner);
  await makeFriends(second.owner, me.owner);
  await requestFriend(asking.owner.id, me.owner.id);
  await setUpdated(first.articles[1].id, new Date(2026, 11, 29, 12));
  await setUpdated(second.articles[1].id, new Date(2026, 11, 30, 12));

  expect((await listFriendsArticles(me.owner)).map((a) => a.id)).toEqual([
    second.articles[1].id,
    first.articles[1].id,
  ]);
  expect(await listFriendsArticles(asking.owner)).toEqual([]);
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
          cardId: articles[0].heroCardId,
          name: 'Viserai, Rune Blood',
          hasBack: false,
          side: 'front',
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
