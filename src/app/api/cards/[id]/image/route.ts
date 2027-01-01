import { cardImageUrl } from '@/server/cards';

export async function GET(
  request: Request,
  { params }: RouteContext<'/api/cards/[id]/image'>,
) {
  const side = new URL(request.url).searchParams.get('side');
  const url = await cardImageUrl(
    (await params).id,
    side === 'back' ? 'back' : 'front',
  );
  return url
    ? new Response(null, {
        status: 302,
        headers: { Location: url, 'Cache-Control': 'public, max-age=86400' },
      })
    : new Response('Not found', {
        status: 404,
        headers: { 'Cache-Control': 'no-store' },
      });
}
