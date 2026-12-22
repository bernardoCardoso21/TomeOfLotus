import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { buildSectionIndex } from '../lib/sectionIndex';

export const GET: APIRoute = async () => {
  const articles = await getCollection('articles');
  const sections = buildSectionIndex(
    articles.map((a) => ({ slug: a.id, title: a.data.title, body: a.body ?? '' })),
    import.meta.env.BASE_URL,
  );
  return new Response(JSON.stringify(sections), {
    headers: { 'Content-Type': 'application/json' },
  });
};
