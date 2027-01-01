import { readHeroArt, readSmallHeroArt } from '@/server/hero-art';

export async function GET(
  request: Request,
  { params }: RouteContext<'/hero-art/[file]'>,
) {
  const { file } = await params;
  const isSmall = new URL(request.url).searchParams.get('size') === 'small';
  const art = await (isSmall ? readSmallHeroArt(file) : readHeroArt(file));
  if (!art) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(art.bytes), {
    headers: {
      'content-type': art.mime,
      'x-content-type-options': 'nosniff',
      'cache-control': 'public, max-age=3600',
    },
  });
}
