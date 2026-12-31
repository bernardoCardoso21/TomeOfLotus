import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, image, section } from '@/db/schema';
import { localDate } from '@/lib/dates';
import { isUuid } from '@/lib/uuid';
import { getEditableArticle, type Viewer } from './access';
import { imageIdsIn } from './images';
import type { Block } from './section-content';
import type { Storage } from './storage';

export const maxTitleLength = 200;

const sectionColumns = {
  id: section.id,
  title: section.title,
  createdOn: section.createdOn,
  content: sql<Block[]>`${section.content}`,
  version: section.version,
};

export type SectionView = {
  id: string;
  title: string;
  createdOn: string;
  content: Block[];
  version: number;
};

export type SectionPatch = {
  title?: string;
  content?: Block[];
  version: number;
  /** Identifies the browser tab. */
  writer: string;
};

export type SaveResult =
  | { status: 'saved'; version: number }
  | { status: 'conflict' | 'not-found' | 'invalid' };

function parseTitle(title: string): string | null {
  const trimmed = title.trim();
  return trimmed && trimmed.length <= maxTitleLength ? trimmed : null;
}

export async function listSections(articleId: string): Promise<SectionView[]> {
  return db
    .select(sectionColumns)
    .from(section)
    .where(eq(section.articleId, articleId))
    .orderBy(asc(section.position), asc(section.id));
}

export async function addSection(
  viewer: Viewer,
  articleId: string,
  title: string,
  now: Date,
): Promise<SectionView | null> {
  const parsedTitle = parseTitle(title);
  if (!parsedTitle || !(await getEditableArticle(viewer, articleId)))
    return null;

  return db.transaction(async (tx) => {
    const [added] = await tx
      .insert(section)
      .values({
        articleId,
        title: parsedTitle,
        createdOn: localDate(now),
        position: sql`(select coalesce(max(position), 0) + 1 from section where article_id = ${articleId})`,
      })
      .returning(sectionColumns);
    await tx
      .update(article)
      .set({ updatedAt: now })
      .where(eq(article.id, articleId));
    return added;
  });
}

/** The section's article, when the viewer may change it. */
async function findEditableSection(viewer: Viewer, id: string) {
  if (!isUuid(id)) return null;
  const [found] = await db
    .select({ articleId: section.articleId })
    .from(section)
    .where(eq(section.id, id));
  return found && (await getEditableArticle(viewer, found.articleId))
    ? found
    : null;
}

export async function deleteSection(
  viewer: Viewer,
  id: string,
  storage: Storage,
): Promise<boolean> {
  const found = await findEditableSection(viewer, id);
  if (!found) return false;

  const result = await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(section)
      .where(eq(section.id, id))
      .returning({ content: sectionColumns.content });
    if (!deleted) return null;
    const others = await tx
      .select({ content: sectionColumns.content })
      .from(section)
      .innerJoin(article, eq(article.id, section.articleId))
      // Blocks can be copied between the owner's articles.
      .where(eq(article.ownerId, viewer!.id));
    const stillUsed = new Set(others.flatMap((s) => imageIdsIn(s.content)));
    const unused = await tx
      .delete(image)
      .where(
        and(
          eq(image.articleId, found.articleId),
          inArray(
            image.id,
            imageIdsIn(deleted.content).filter((i) => !stillUsed.has(i)),
          ),
        ),
      )
      .returning({ id: image.id });
    await tx
      .update(article)
      .set({ updatedAt: new Date() })
      .where(eq(article.id, found.articleId));
    return { unused };
  });
  if (!result) return false;
  // The section is gone either way; a file left behind only takes space.
  await Promise.all(
    result.unused.map((unused) =>
      storage
        .delete(unused.id)
        .catch((error) => console.error('Image not removed', error)),
    ),
  );
  return true;
}

export async function saveSection(
  viewer: Viewer,
  id: string,
  { title, content, version, writer }: SectionPatch,
): Promise<SaveResult> {
  const found = await findEditableSection(viewer, id);
  if (!found) return { status: 'not-found' };

  const parsedTitle = title === undefined ? undefined : parseTitle(title);
  if (parsedTitle === null) return { status: 'invalid' };

  return db.transaction(async (tx) => {
    const now = new Date();
    const [saved] = await tx
      .update(section)
      .set({
        title: parsedTitle,
        content,
        version: sql`${section.version} + 1`,
        lastWriter: writer,
        updatedAt: now,
      })
      .where(
        and(
          eq(section.id, id),
          // The same tab may be behind only because an answer never reached it.
          or(eq(section.version, version), eq(section.lastWriter, writer)),
        ),
      )
      .returning({ version: section.version });
    if (!saved) return { status: 'conflict' as const };
    await tx
      .update(article)
      .set({ updatedAt: now })
      .where(eq(article.id, found.articleId));
    return { status: 'saved' as const, version: saved.version };
  });
}
