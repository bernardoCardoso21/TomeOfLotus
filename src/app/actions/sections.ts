'use server';

import { refresh } from 'next/cache';
import { addSection } from '@/server/sections';
import { getViewer } from '@/server/viewer';

export async function addSectionAction(articleId: string, title: string) {
  const added = await addSection(
    await getViewer(),
    articleId,
    title,
    new Date(),
  );
  if (added) refresh();
  return added !== null;
}
