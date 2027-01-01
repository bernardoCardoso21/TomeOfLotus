import { readHeroArt } from '@/server/hero-art';

export async function GET(
  _: Request,
  { params }: RouteContext<'/hero-art/[file]'>,
) {
  const art = await readHeroArt((await params).file);
  if (!art) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(art.bytes), {
    headers: {
      'content-type': art.mime,
      'x-content-type-options': 'nosniff',
      'cache-control': 'public, max-age=3600',
    },
  });
}
