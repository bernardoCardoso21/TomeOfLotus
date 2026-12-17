import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { articleSchema } from './lib/articleSchema';

const articles = defineCollection({
  loader: glob({
    pattern: '*/article.md',
    base: './src/content/articles',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: articleSchema,
});

export const collections = { articles };
