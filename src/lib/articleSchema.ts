import { z } from 'astro/zod';

export const articleSchema = z.object({
  title: z.string().min(1),
  hero: z.string().min(1),
  summary: z.string().min(1),
  fabrary: z.url().optional(),
});
