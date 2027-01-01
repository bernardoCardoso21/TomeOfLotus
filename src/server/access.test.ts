import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, test } from 'vitest';
import { makeArticle, makeFriends, makeUser, resetDb } from '@/test/db';
import {
  canEdit,
  canRead,
  getEditableArticle,
  getReadableArticle,
} from './access';
import { requestFriend } from './friends';

const owner = { id: 'owner' };
const other = { id: 'other' };

describe('access rules', () => {
  test.each([
    { who: 'the owner', viewer: owner, isFriend: false, reads: 'all' },
    { who: 'a friend', viewer: other, isFriend: true, reads: 'not private' },
    { who: 'a stranger', viewer: other, isFriend: false, reads: 'public' },
    { who: 'a visitor', viewer: null, isFriend: false, reads: 'public' },
  ])('$who reads: $reads', ({ viewer, isFriend, reads }) => {
    const readable = (['public', 'friends', 'private'] as const).filter(
      (visibility) =>
        canRead(viewer, { ownerId: owner.id, visibility }, isFriend),
    );
    expect(readable).toEqual(
      {
        all: ['public', 'friends', 'private'],
        'not private': ['public', 'friends'],
        public: ['public'],
      }[reads],
    );
  });

  test.each(['public', 'friends', 'private'] as const)(
    'only the owner edits a %s article',
    (visibility) => {
      const article = { ownerId: owner.id, visibility };
      expect(canEdit(owner, article)).toBe(true);
      expect(canEdit(other, article)).toBe(false);
      expect(canEdit(null, article)).toBe(false);
    },
  );
});

describe('loading an article', () => {
  beforeEach(resetDb);

  test('a reader gets a public article with its hero, but not for editing', async () => {
    const { article, hero } = await makeArticle({ visibility: 'public' });
    const reader = await makeUser();
    expect(await getReadableArticle(reader, article.id)).toMatchObject({
      id: article.id,
      title: article.title,
      format: 'Classic Constructed',
      hero: { cardId: hero.id, name: 'Viserai, Rune Blood' },
    });
    expect(await getEditableArticle(reader, article.id)).toBeNull();
  });

  test('the owner gets a private article for editing', async () => {
    const { owner, article } = await makeArticle({ visibility: 'private' });
    expect(await getEditableArticle(owner, article.id)).toMatchObject({
      id: article.id,
    });
  });

  test('a stranger and a visitor do not get a private article', async () => {
    const { article } = await makeArticle({ visibility: 'private' });
    expect(await getReadableArticle(await makeUser(), article.id)).toBeNull();
    expect(await getReadableArticle(null, article.id)).toBeNull();
  });

  test('friends get a friends article, whoever asked, but not for editing', async () => {
    const { owner, article } = await makeArticle({ visibility: 'friends' });
    const [invited, asked] = [await makeUser(), await makeUser()];
    await makeFriends(owner, invited);
    await makeFriends(asked, owner);
    for (const friend of [invited, asked]) {
      expect(await getReadableArticle(friend, article.id)).not.toBeNull();
      expect(await getEditableArticle(friend, article.id)).toBeNull();
    }
  });

  test('a waiting request, a stranger and a visitor do not', async () => {
    const { owner, article } = await makeArticle({ visibility: 'friends' });
    const [invited, asked] = [await makeUser(), await makeUser()];
    await requestFriend(owner.id, invited.id);
    await requestFriend(asked.id, owner.id);
    const stranger = await makeUser();
    await makeFriends(stranger, invited);
    for (const viewer of [invited, asked, stranger, null])
      expect(await getReadableArticle(viewer, article.id)).toBeNull();
  });

  test('a friend does not get a private article', async () => {
    const { owner, article } = await makeArticle({ visibility: 'private' });
    const friend = await makeUser();
    await makeFriends(owner, friend);
    expect(await getReadableArticle(friend, article.id)).toBeNull();
  });

  test.each([randomUUID(), 'not-a-uuid', ''])(
    'an unknown id "%s" gives nothing',
    async (id) => {
      expect(await getReadableArticle(owner, id)).toBeNull();
    },
  );
});
