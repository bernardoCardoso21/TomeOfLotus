import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { article, image, section, visibility } from '@/db/schema';
import { maxTitleLength, parseTitle } from '@/lib/title';
import { unreadableDeck } from '@/lib/unreadable-deck';
import { getEditableArticle, type Viewer } from './access';
import { insertList, readDeck } from './decklists';
import type { DeckSource } from './deck-source';
import { imageIdsIn, removeFiles } from './images';
import type { Block } from './section-content';
import type { Storage } from './storage';

export type Visibility = (typeof visibility.enumValues)[number];

export type ArticleSettings = { title: string; visibility: Visibility };
type NewArticle = ArticleSettings & { url: string };
type CreateResult = { ok: true; id: string } | { ok: false; error: string };

export function isVisibility(value: unknown): value is Visibility {
  return (visibility.enumValues as readonly unknown[]).includes(value);
}

export async function createArticle(
  ownerId: string,
  input: NewArticle,
  source: DeckSource,
): Promise<CreateResult> {
  if (!input.title.trim()) return { ok: false, error: 'Enter a title' };
  const title = parseTitle(input.title);
  if (!title) {
    return {
      ok: false,
      error: `Enter a title of at most ${maxTitleLength} characters`,
    };
  }

  const read = await readDeck(input.url, source);
  if (!read) {
    return {
      ok: false,
      error: unreadableDeck,
    };
  }

  const id = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(article)
      .values({
        ownerId,
        title,
        visibility: input.visibility,
        heroCardId: read.heroId,
        format: read.deck.format,
      })
      .returning({ id: article.id });
    await insertList(tx, created.id, read, true);
    return created.id;
  });
  return { ok: true, id };
}

export async function listMyArticles(ownerId: string) {
  return db
    .select({
      id: article.id,
      title: article.title,
      visibility: article.visibility,
    })
    .from(article)
    .where(eq(article.ownerId, ownerId))
    .orderBy(desc(article.updatedAt));
}

export async function updateArticle(
  viewer: Viewer,
  id: string,
  { title, visibility }: Partial<ArticleSettings>,
): Promise<
  | { status: 'saved'; settingsUpdatedAt: Date }
  | { status: 'not-found' }
  | { status: 'invalid' }
> {
  if (!(await getEditableArticle(viewer, id))) return { status: 'not-found' };
  const parsedTitle = title === undefined ? undefined : parseTitle(title);
  if (parsedTitle === null) return { status: 'invalid' };
  const now = new Date();
  await db
    .update(article)
    .set({
      title: parsedTitle,
      visibility,
      updatedAt: now,
      settingsUpdatedAt: now,
    })
    .where(eq(article.id, id));
  return { status: 'saved', settingsUpdatedAt: now };
}

export async function deleteArticle(
  viewer: Viewer,
  id: string,
  storage: Storage,
): Promise<boolean> {
  const found = await getEditableArticle(viewer, id);
  if (!found) return false;

  const unused = await db.transaction(async (tx) => {
    // Blocks can be copied between the owner's articles; their images must stay.
    const others = await tx
      .select({
        articleId: section.articleId,
        content: sql<Block[]>`${section.content}`,
      })
      .from(section)
      .innerJoin(article, eq(article.id, section.articleId))
      .where(and(eq(article.ownerId, found.ownerId), ne(article.id, id)))
      // The last one gets the image, so that every reader who saw it still does.
      .orderBy(
        eq(article.visibility, 'public'),
        eq(article.visibility, 'friends'),
      );
    const usedIn = new Map(
      others.flatMap((other) =>
        imageIdsIn(other.content).map((i) => [i, other.articleId] as const),
      ),
    );
    const images = await tx
      .select({ id: image.id })
      .from(image)
      .where(eq(image.articleId, id));
    for (const { id: imageId } of images) {
      const articleId = usedIn.get(imageId);
      if (articleId)
        await tx.update(image).set({ articleId }).where(eq(image.id, imageId));
    }
    await tx.delete(article).where(eq(article.id, id));
    return images.map((i) => i.id).filter((i) => !usedIn.has(i));
  });
  await removeFiles(unused, storage);
  return true;
}
