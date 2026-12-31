'use server';

import { refresh } from 'next/cache';
import {
  acceptRequest,
  declineRequest,
  removeFriend,
  requestFriend,
} from '@/server/friends';
import { getViewer } from '@/server/viewer';

async function asViewer(change: (viewerId: string) => Promise<void>) {
  const viewer = await getViewer();
  if (!viewer) return false;
  await change(viewer.id);
  refresh();
  return true;
}

export async function requestFriendAction(userId: string) {
  return asViewer((viewerId) => requestFriend(viewerId, userId));
}

export async function acceptRequestAction(userId: string) {
  return asViewer((viewerId) => acceptRequest(viewerId, userId));
}

export async function declineRequestAction(userId: string) {
  return asViewer((viewerId) => declineRequest(viewerId, userId));
}

export async function removeFriendAction(userId: string) {
  return asViewer((viewerId) => removeFriend(viewerId, userId));
}
