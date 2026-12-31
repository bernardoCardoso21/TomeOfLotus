import type { NextRequest } from 'next/server';
import { searchCards } from '@/server/cards';

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q') ?? '';
  return Response.json(await searchCards(query));
}
