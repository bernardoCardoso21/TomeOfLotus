import type { Heading, Html, Root, RootContent } from 'mdast';
import type { VFile } from 'vfile';
import { formatLongDate, parseEntries, type Entry } from './entries';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const isArticle = (path: string) => path.replace(/\\/g, '/').includes('/src/content/articles/');

function plainText(node: RootContent): string {
  if ('value' in node && typeof node.value === 'string') return node.value;
  if ('children' in node) return (node.children as RootContent[]).map(plainText).join('');
  return '';
}

function rewriteHeading(heading: Heading, entry: Entry, base: string): void {
  heading.children = [{ type: 'text', value: formatLongDate(entry.date) }];
  if (entry.subtitle) {
    heading.children.push({
      type: 'html',
      value: `<span class="entry-subtitle">${escapeHtml(entry.subtitle)}</span>`,
    } satisfies Html);
  }
  if (entry.tags.length > 0) {
    const links = entry.tags.map((tag) => `<a class="tag" href="${base}tags/${tag}/">#${tag}</a>`).join(' ');
    heading.children.push({ type: 'html', value: `<span class="entry-tags">${links}</span>` } satisfies Html);
  }
  const data = (heading.data ?? {}) as { hProperties?: Record<string, unknown> };
  heading.data = { ...data, hProperties: { ...data.hProperties, id: entry.id } } as Heading['data'];
}

export function remarkEntries({ base }: { base: string }): (tree: Root, file: VFile) => void {
  return (tree, file) => {
    if (!file.path || !isArticle(file.path)) return;
    const entries = parseEntries(String(file.value), file.path);

    const preamble: RootContent[] = [];
    const sections: { heading: Heading; nodes: RootContent[] }[] = [];
    for (const node of tree.children) {
      if (node.type === 'heading' && node.depth === 2) {
        sections.push({ heading: node, nodes: [node] });
      } else {
        (sections.at(-1)?.nodes ?? preamble).push(node);
      }
    }
    if (sections.length !== entries.length) {
      throw new Error(
        `${file.path}: found ${sections.length} level-2 headings but ${entries.length} dated entries; use ### for headings inside an entry`,
      );
    }

    const seen = new Map<string, number>();
    const ordered = sections.map((section) => {
      const date = plainText(section.heading).trim().slice(0, 10);
      const n = (seen.get(date) ?? 0) + 1;
      seen.set(date, n);
      const id = n === 1 ? `entry-${date}` : `entry-${date}-${n}`;
      const index = entries.findIndex((e) => e.id === id);
      if (index === -1) throw new Error(`${file.path}: no dated entry matches heading "${plainText(section.heading)}"`);
      rewriteHeading(section.heading, entries[index], base);
      return { index, nodes: section.nodes };
    });
    ordered.sort((a, b) => a.index - b.index);

    tree.children = [
      ...preamble,
      ...ordered.flatMap(({ nodes: [heading, ...body] }, i) => [
        { type: 'html', value: i === 0 ? '<details class="entry" open>' : '<details class="entry">' } satisfies Html,
        { type: 'html', value: '<summary>' } satisfies Html,
        heading,
        { type: 'html', value: '</summary>' } satisfies Html,
        ...body,
        { type: 'html', value: '</details>' } satisfies Html,
      ]),
    ];
  };
}
