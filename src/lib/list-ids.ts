import type { Block } from '@/server/section-content';
import { isUuid } from './uuid';

/** The lists that decklist blocks name, in document order. */
export function listIdsIn(content: Block[]): string[] {
  return content.flatMap((block) => {
    const { listId } = (block.props ?? {}) as { listId?: unknown };
    const isList =
      block.type === 'decklist' && typeof listId === 'string' && isUuid(listId);
    const children = Array.isArray(block.children) ? block.children : [];
    return [...(isList ? [listId] : []), ...listIdsIn(children)];
  });
}
