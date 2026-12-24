import type { APIRoute } from 'astro';
import { compactDataset, loadDataset } from '../../lib/cards';

export const GET: APIRoute = async () =>
  new Response(JSON.stringify(compactDataset(await loadDataset())), {
    headers: { 'Content-Type': 'application/json' },
  });
