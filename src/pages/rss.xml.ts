import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { rssXml } from '../lib/rss';
import { buildSectionIndex } from '../lib/sectionIndex';

export const GET: APIRoute = async ({ site }) => {
  const articles = await getCollection('articles');
  const base = import.meta.env.BASE_URL;
  const sections = buildSectionIndex(
    articles.map((a) => ({ slug: a.id, title: a.data.title, body: a.body ?? '' })),
    base,
  );
  return new Response(rssXml(sections, site!, base), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
