'use server';

import { addDecklist } from '@/server/decklists';
import { getDeckSource } from '@/server/deck-source';
import { getViewer } from '@/server/viewer';

export async function addDecklistAction(articleId: string, url: string) {
  return addDecklist(await getViewer(), articleId, url, getDeckSource());
}
