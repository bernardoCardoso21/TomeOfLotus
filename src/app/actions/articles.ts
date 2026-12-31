'use server';

import { redirect } from 'next/navigation';
import { createArticle, isVisibility } from '@/server/articles';
import { getDeckSource } from '@/server/deck-source';
import { getViewer } from '@/server/viewer';

export type CreateArticleState = {
  url: string;
  title: string;
  visibility: string;
  error?: string;
};

export async function createArticleAction(
  _: CreateArticleState,
  form: FormData,
): Promise<CreateArticleState> {
  const viewer = await getViewer();
  if (!viewer) redirect('/');

  const url = String(form.get('url'));
  const title = String(form.get('title'));
  const visibility = String(form.get('visibility'));
  const values = { url, title, visibility };
  if (!isVisibility(visibility)) {
    return { ...values, error: 'Choose who can see the article' };
  }

  const result = await createArticle(
    viewer.id,
    { url, title, visibility },
    getDeckSource(),
  );
  if (!result.ok) return { ...values, error: result.error };
  redirect(`/articles/${result.id}`);
}
