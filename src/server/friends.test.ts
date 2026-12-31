import { beforeEach, describe, expect, test } from 'vitest';
import { db } from '@/db/client';
import { friendship } from '@/db/schema';
import { makeFriends, makeUser, resetDb } from '@/test/db';
import {
  acceptRequest,
  declineRequest,
  getFriendState,
  listFriends,
  removeFriend,
  requestFriend,
} from './friends';

type User = { id: string };
let me: User;
let other: User;

beforeEach(async () => {
  await resetDb();
  me = await makeUser();
  other = await makeUser();
});

async function states() {
  return [
    await getFriendState(me.id, other.id),
    await getFriendState(other.id, me.id),
  ];
}

describe('asking', () => {
  test('is seen from both sides, also when asked twice', async () => {
    expect(await states()).toEqual(['none', 'none']);
    await requestFriend(me.id, other.id);
    await requestFriend(me.id, other.id);
    expect(await states()).toEqual(['sent', 'received']);
    expect(await db.$count(friendship)).toBe(1);
  });

  test('back makes friends', async () => {
    await requestFriend(me.id, other.id);
    await requestFriend(other.id, me.id);
    expect(await states()).toEqual(['friends', 'friends']);
    expect(await db.$count(friendship)).toBe(1);
  });

  test('each other at the same moment makes friends', async () => {
    await Promise.all([
      requestFriend(me.id, other.id),
      requestFriend(other.id, me.id),
    ]);
    expect(await states()).toEqual(['friends', 'friends']);
  });

  test('a friend changes nothing', async () => {
    await makeFriends(me, other);
    await requestFriend(me.id, other.id);
    await requestFriend(other.id, me.id);
    expect(await states()).toEqual(['friends', 'friends']);
  });

  test('yourself is refused', async () => {
    await expect(requestFriend(me.id, me.id)).rejects.toThrow();
    expect(await db.$count(friendship)).toBe(0);
  });
});

describe('answering', () => {
  test('yes makes friends both ways', async () => {
    await requestFriend(other.id, me.id);
    await acceptRequest(me.id, other.id);
    expect(await states()).toEqual(['friends', 'friends']);
  });

  test('no leaves no trace, so they can ask again', async () => {
    await requestFriend(other.id, me.id);
    await declineRequest(me.id, other.id);
    expect(await states()).toEqual(['none', 'none']);
    await requestFriend(other.id, me.id);
    expect(await states()).toEqual(['received', 'sent']);
  });

  test('your own request does nothing', async () => {
    await requestFriend(me.id, other.id);
    await acceptRequest(me.id, other.id);
    await declineRequest(me.id, other.id);
    expect(await states()).toEqual(['sent', 'received']);
  });

  test('a request that is gone does not make friends', async () => {
    await acceptRequest(me.id, other.id);
    expect(await states()).toEqual(['none', 'none']);
  });

  test('no after yes does not end the friendship', async () => {
    await makeFriends(other, me);
    await declineRequest(me.id, other.id);
    expect(await states()).toEqual(['friends', 'friends']);
  });
});

describe('removing', () => {
  test.each(['the one who asked', 'the one who was asked'])(
    'works for %s, and only for that friend',
    async (who) => {
      const third = await makeUser();
      await makeFriends(me, other);
      await makeFriends(me, third);
      if (who === 'the one who asked') await removeFriend(me.id, other.id);
      else await removeFriend(other.id, me.id);
      expect(await states()).toEqual(['none', 'none']);
      expect(await getFriendState(me.id, third.id)).toBe('friends');
    },
  );

  test('does not touch a waiting request', async () => {
    await requestFriend(other.id, me.id);
    await removeFriend(me.id, other.id);
    expect(await states()).toEqual(['received', 'sent']);
  });
});

test('lists requests to me and friends either way, by username', async () => {
  const [asked, invited, stranger] = [
    await makeUser(),
    await makeUser(),
    await makeUser(),
  ];
  await makeFriends(me, other);
  await makeFriends(asked, me);
  await requestFriend(invited.id, me.id);
  await requestFriend(me.id, stranger.id);
  await makeFriends(stranger, other);

  const person = ({ id }: User) => ({ id, username: id });
  expect(await listFriends(me.id)).toEqual({
    requests: [person(invited)],
    friends: [person(other), person(asked)].sort((a, b) =>
      a.username < b.username ? -1 : 1,
    ),
  });
});
