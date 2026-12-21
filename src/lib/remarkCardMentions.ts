import type { Html, Parent, Root, RootContent, Text } from 'mdast';
import type { VFile } from 'vfile';
import { loadCardIndex, type CardIndex, type Pitch } from './cards';

const MENTION = /\[\[([^\[\]]+?)(?:\s+\((red|yellow|blue)\))?\]\]/gi;

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function mentionHtml(cards: CardIndex, name: string, pitch: Pitch | undefined, context: string): string {
  const card = cards.findAny(name, pitch, context);
  const classes = pitch ? `card-mention card-mention--${pitch}` : 'card-mention';
  const label = escapeHtml(name);
  const img = card.imageUrl
    ? `<img class="card-mention__preview" src="${escapeHtml(card.imageUrl)}" alt="${label}" loading="lazy">`
    : '';
  return `<span class="${classes}" tabindex="0">${label}${img}</span>`;
}

function splitText(node: Text, cards: CardIndex, context: string): RootContent[] | null {
  const out: RootContent[] = [];
  let last = 0;
  for (const m of node.value.matchAll(MENTION)) {
    const start = m.index ?? 0;
    if (start > last) out.push({ type: 'text', value: node.value.slice(last, start) });
    const pitch = m[2]?.toLowerCase() as Pitch | undefined;
    out.push({ type: 'html', value: mentionHtml(cards, m[1].trim(), pitch, context) } satisfies Html);
    last = start + m[0].length;
  }
  if (out.length === 0) return null;
  if (last < node.value.length) out.push({ type: 'text', value: node.value.slice(last) });
  return out;
}

function walk(parent: Parent, cards: CardIndex, context: string): void {
  const children: RootContent[] = [];
  for (const child of parent.children as RootContent[]) {
    if (child.type === 'text') {
      children.push(...(splitText(child, cards, context) ?? [child]));
      continue;
    }
    if ('children' in child) walk(child, cards, context);
    children.push(child);
  }
  parent.children = children as Parent['children'];
}

export function remarkCardMentions(options?: { cards?: CardIndex }): (tree: Root, file: VFile) => Promise<void> {
  return async (tree, file) => {
    const cards = options?.cards ?? (await loadCardIndex());
    walk(tree, cards, file.path);
  };
}
