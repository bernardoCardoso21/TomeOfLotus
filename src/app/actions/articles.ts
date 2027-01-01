'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { createArticle, deleteArticle, isVisibility } from '@/server/articles';
import { getDeckSource } from '@/server/deck-source';
import { getStorage } from '@/server/storage';
import { getViewer } from '@/server/viewer';

export type CreateArticleState = {
  error?: string;
  /** What was submitted, which the error is about. */
  format?: string;
  hero?: string;
};

export async function createArticleAction(
  _: CreateArticleState,
  form: FormData,
): Promise<CreateArticleState> {
  const viewer = await getViewer();
  if (!viewer) redirect('/');

  const text = (name: string) => String(form.get(name) ?? '');
  const submitted = { format: text('format'), hero: text('hero') };
  const visibility = text('visibility');
  if (!isVisibility(visibility)) {
    return { ...submitted, error: 'Choose who can see the article' };
  }

  const result = await createArticle(
    viewer.id,
    {
      heroId: submitted.hero,
      format: submitted.format,
      title: text('title'),
      url: text('url'),
      visibility,
    },
    getDeckSource(),
  );
  if (!result.ok) return { ...submitted, error: result.error };
  redirect(`/articles/${result.id}`);
}

export async function deleteArticleAction(id: string) {
  const viewer = await getViewer();
  if (!viewer) return false;
  // False means there is no such article any more, which is what was asked for.
  await deleteArticle(viewer, id, getStorage());
  refresh();
  return true;
}
