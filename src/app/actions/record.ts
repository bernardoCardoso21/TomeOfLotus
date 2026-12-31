'use server';

import { refresh } from 'next/cache';
import { getDeckSource } from '@/server/deck-source';
import { refreshResults } from '@/server/record';
import { getViewer } from '@/server/viewer';

export async function refreshResultsAction(listId: string) {
  const refreshed = await refreshResults(
    await getViewer(),
    listId,
    getDeckSource(),
  );
  if (refreshed) refresh();
  return refreshed;
}
