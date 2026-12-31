import { cardImageUrl } from '@/server/cards';

export async function GET(
  _: Request,
  { params }: RouteContext<'/api/cards/[id]/image'>,
) {
  const url = await cardImageUrl((await params).id);
  return url
    ? Response.redirect(url)
    : new Response('Not found', { status: 404 });
}
