import { and, asc, eq, ne, or, type Column, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { friendship, user } from '@/db/schema';

export type FriendState = 'none' | 'sent' | 'received' | 'friends';
export type Person = { id: string; username: string };

function between(a: string, b: string | Column): SQL {
  return or(
    and(eq(friendship.requesterId, a), eq(friendship.addresseeId, b)),
    and(eq(friendship.addresseeId, a), eq(friendship.requesterId, b)),
  )!;
}

/** Matches the friendship row of the two, once it is accepted. */
export function friendshipWith(viewerId: string, other: string | Column): SQL {
  return and(eq(friendship.status, 'accepted'), between(viewerId, other))!;
}

function requestTo(viewerId: string, requesterId: string): SQL {
  return and(
    eq(friendship.status, 'pending'),
    eq(friendship.requesterId, requesterId),
    eq(friendship.addresseeId, viewerId),
  )!;
}

export async function requestFriend(
  viewerId: string,
  otherId: string,
): Promise<void> {
  const created = await db
    .insert(friendship)
    .values({ requesterId: viewerId, addresseeId: otherId })
    .onConflictDoNothing()
    .returning({ id: friendship.id });
  // The other one may have asked first; then both want it.
  if (created.length === 0) await acceptRequest(viewerId, otherId);
}

export async function acceptRequest(
  viewerId: string,
  requesterId: string,
): Promise<void> {
  await db
    .update(friendship)
    .set({ status: 'accepted' })
    .where(requestTo(viewerId, requesterId));
}

export async function declineRequest(
  viewerId: string,
  requesterId: string,
): Promise<void> {
  await db.delete(friendship).where(requestTo(viewerId, requesterId));
}

export async function removeFriend(
  viewerId: string,
  friendId: string,
): Promise<void> {
  await db.delete(friendship).where(friendshipWith(viewerId, friendId));
}

export async function getFriendState(
  viewerId: string,
  otherId: string,
): Promise<FriendState> {
  const [found] = await db
    .select({
      status: friendship.status,
      requesterId: friendship.requesterId,
    })
    .from(friendship)
    .where(between(viewerId, otherId));
  if (!found) return 'none';
  if (found.status === 'accepted') return 'friends';
  return found.requesterId === viewerId ? 'sent' : 'received';
}

export async function listFriends(
  viewerId: string,
): Promise<{ requests: Person[]; friends: Person[] }> {
  const rows = await db
    .select({
      id: user.id,
      username: user.username,
      status: friendship.status,
      requesterId: friendship.requesterId,
    })
    .from(friendship)
    .innerJoin(user, between(viewerId, user.id))
    .where(ne(user.id, viewerId))
    .orderBy(asc(user.username));
  const people = (kept: typeof rows) =>
    kept.map(({ id, username }) => ({ id, username: username ?? '' }));
  return {
    requests: people(
      rows.filter((r) => r.status === 'pending' && r.requesterId === r.id),
    ),
    friends: people(rows.filter((r) => r.status === 'accepted')),
  };
}
