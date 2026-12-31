import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { image } from '@/db/schema';
import { uploadedImageId } from '@/lib/own-image-url';
import { isUuid } from '@/lib/uuid';
import { getEditableArticle, getReadableArticle, type Viewer } from './access';
import { imageType } from './image-type';
import type { Block } from './section-content';
import type { Storage } from './storage';

export const maxImageBytes = 10 * 1024 * 1024;

type SaveImageResult =
  | { ok: true; id: string }
  | { ok: false; reason: 'not-found' | 'type' | 'size' };

export async function saveImage(
  viewer: Viewer,
  articleId: string,
  bytes: Uint8Array,
  storage: Storage,
): Promise<SaveImageResult> {
  if (!(await getEditableArticle(viewer, articleId)))
    return { ok: false, reason: 'not-found' };
  if (bytes.length > maxImageBytes) return { ok: false, reason: 'size' };
  const mime = imageType(bytes);
  if (!mime) return { ok: false, reason: 'type' };

  const id = randomUUID();
  await storage.put(id, bytes);
  try {
    await db.insert(image).values({ id, articleId, mime, bytes: bytes.length });
  } catch (error) {
    await storage.delete(id);
    throw error;
  }
  return { ok: true, id };
}

export async function readImage(
  viewer: Viewer,
  id: string,
  storage: Storage,
): Promise<{ mime: string; bytes: Uint8Array } | null> {
  if (!isUuid(id)) return null;
  const [found] = await db
    .select({ articleId: image.articleId, mime: image.mime })
    .from(image)
    .where(eq(image.id, id));
  if (!found || !(await getReadableArticle(viewer, found.articleId)))
    return null;
  const bytes = await storage.get(id);
  return bytes && { mime: found.mime, bytes };
}

/** Never fails: what used the files is gone, and one left behind only takes space. */
export async function removeFiles(
  ids: string[],
  storage: Storage,
): Promise<void> {
  await Promise.all(
    ids.map((id) =>
      storage
        .delete(id)
        .catch((error) => console.error('Image not removed', error)),
    ),
  );
}

export function imageIdsIn(content: Block[]): string[] {
  return content.flatMap((block) => {
    const { url } = (block.props ?? {}) as { url?: unknown };
    const id = uploadedImageId(url);
    const children = Array.isArray(block.children) ? block.children : [];
    return [...(id ? [id] : []), ...imageIdsIn(children)];
  });
}
