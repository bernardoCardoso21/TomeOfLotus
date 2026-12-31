import { and, asc, eq, or, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, section } from '@/db/schema';
import { localDate } from '@/lib/dates';
import { isUuid } from '@/lib/uuid';
import { getEditableArticle, type Viewer } from './access';
import type { Block } from './section-content';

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

export async function saveSection(
  viewer: Viewer,
  id: string,
  { title, content, version, writer }: SectionPatch,
): Promise<SaveResult> {
  if (!isUuid(id)) return { status: 'not-found' };
  const [found] = await db
    .select({ articleId: section.articleId })
    .from(section)
    .where(eq(section.id, id));
  if (!found || !(await getEditableArticle(viewer, found.articleId)))
    return { status: 'not-found' };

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
