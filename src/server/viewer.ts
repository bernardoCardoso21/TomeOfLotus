import { headers } from 'next/headers';
import { cache } from 'react';
import { auth } from './auth';

export const getViewer = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  return { id: session.user.id, username: session.user.username ?? '' };
});
