import { saveImage } from '@/server/images';
import { getStorage } from '@/server/storage';
import { getViewer } from '@/server/viewer';

// Above the image limit, because the form around the file takes some bytes too.
const maxBodyBytes = 11 * 1024 * 1024;

const statusCodes = { 'not-found': 404, size: 413, type: 415 };

export async function POST(
  request: Request,
  { params }: RouteContext<'/api/articles/[id]/images'>,
) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: 'signed-out' }, { status: 401 });
  if (Number(request.headers.get('content-length')) > maxBodyBytes)
    return Response.json({ error: 'size' }, { status: 413 });

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File))
    return Response.json({ error: 'type' }, { status: 415 });

  const result = await saveImage(
    viewer,
    (await params).id,
    new Uint8Array(await file.arrayBuffer()),
    getStorage(),
  );
  if (!result.ok) {
    return Response.json(
      { error: result.reason },
      { status: statusCodes[result.reason] },
    );
  }
  return Response.json({ url: `/images/${result.id}` }, { status: 201 });
}
