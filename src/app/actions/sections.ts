'use server';

import { refresh } from 'next/cache';
import { addSection, deleteSection } from '@/server/sections';
import { getStorage } from '@/server/storage';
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

export async function deleteSectionAction(id: string) {
  const viewer = await getViewer();
  if (!viewer) return false;
  // False means there is no such section any more, which is what was asked for.
  await deleteSection(viewer, id, getStorage());
  refresh();
  return true;
}
