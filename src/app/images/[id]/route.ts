import { readImage } from '@/server/images';
import { getStorage } from '@/server/storage';
import { getViewer } from '@/server/viewer';

export async function GET(
  _: Request,
  { params }: RouteContext<'/images/[id]'>,
) {
  const image = await readImage(
    await getViewer(),
    (await params).id,
    getStorage(),
  );
  if (!image) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      'content-type': image.mime,
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-cache',
    },
  });
}
