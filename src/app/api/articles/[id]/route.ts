import {
  isCardSide,
  isVisibility,
  updateArticle,
  type ArticleSettings,
} from '@/server/articles';
import { getViewer } from '@/server/viewer';

const statusCodes = { saved: 200, 'not-found': 404, invalid: 400 };

function parsePatch(body: unknown): Partial<ArticleSettings> | null {
  if (typeof body !== 'object' || body === null) return null;
  const { title, visibility, heroSide } = body as Record<string, unknown>;
  if (title !== undefined && typeof title !== 'string') return null;
  if (visibility !== undefined && !isVisibility(visibility)) return null;
  if (heroSide !== undefined && !isCardSide(heroSide)) return null;
  return { title, visibility, heroSide };
}

export async function PUT(
  request: Request,
  { params }: RouteContext<'/api/articles/[id]'>,
) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: 'signed-out' }, { status: 401 });

  const patch = parsePatch(await request.json().catch(() => null));
  if (!patch) return Response.json({ error: 'invalid' }, { status: 400 });

  const result = await updateArticle(viewer, (await params).id, patch);
  return Response.json(result, { status: statusCodes[result.status] });
}
