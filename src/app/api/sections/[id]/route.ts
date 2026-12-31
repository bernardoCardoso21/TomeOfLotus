import { parseContent } from '@/server/section-content';
import { saveSection, type SectionPatch } from '@/server/sections';
import { getViewer } from '@/server/viewer';

const statusCodes = { conflict: 409, 'not-found': 404, invalid: 400 };

function parsePatch(body: unknown): SectionPatch | null {
  if (typeof body !== 'object' || body === null) return null;
  const { title, content, version, writer } = body as Record<string, unknown>;
  if (!Number.isInteger(version)) return null;
  if (typeof writer !== 'string' || !writer) return null;
  if (title !== undefined && typeof title !== 'string') return null;
  const blocks = content === undefined ? undefined : parseContent(content);
  if (blocks === null) return null;
  return { title, content: blocks, version: version as number, writer };
}

export async function PUT(
  request: Request,
  { params }: RouteContext<'/api/sections/[id]'>,
) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: 'signed-out' }, { status: 401 });

  const patch = parsePatch(await request.json().catch(() => null));
  if (!patch) return Response.json({ error: 'invalid' }, { status: 400 });

  const result = await saveSection(viewer, (await params).id, patch);
  if (result.status !== 'saved') {
    return Response.json(
      { error: result.status },
      { status: statusCodes[result.status] },
    );
  }
  return Response.json({ version: result.version });
}
