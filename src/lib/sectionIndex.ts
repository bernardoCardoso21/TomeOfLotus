import { parseEntries } from './entries';

export interface IndexedSection {
  slug: string;
  articleTitle: string;
  id: string;
  date: string;
  name: string | null;
  tags: string[];
  text: string;
  excerpt: string;
  href: string;
}

const FENCE = /^\s*(`{3,}|~{3,})/;

function dropFences(markdown: string): string {
  const kept: string[] = [];
  let open: string | null = null;
  for (const line of markdown.split(/\r?\n/)) {
    const fence = FENCE.exec(line);
    if (open === null) {
      if (fence) open = fence[1];
      else kept.push(line);
    } else if (fence && fence[1][0] === open[0] && fence[1].length >= open.length && line.trim() === fence[1]) {
      open = null;
    }
  }
  return kept.join('\n');
}

export function plainText(markdown: string): string {
  return dropFences(markdown)
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .split('\n')
    .map((line) => line.replace(/^\s*(?:#+|>+|[-*+]|\d+\.)\s+/, '').replace(/^\s*#+$/, ''))
    .join('\n')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function excerpt(text: string, max = 200): string {
  if (text.length <= max) return text;
  const cut = text.lastIndexOf(' ', max);
  return `${(cut > 0 ? text.slice(0, cut) : text.slice(0, max)).trimEnd()}…`;
}

export function buildSectionIndex(
  articles: { slug: string; title: string; body: string }[],
  base: string,
): IndexedSection[] {
  const sections = articles
    .toSorted((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .flatMap((article) =>
      parseEntries(article.body, `src/content/articles/${article.slug}/article.md`).map((entry) => {
        const text = plainText(entry.body);
        return {
          slug: article.slug,
          articleTitle: article.title,
          id: entry.id,
          date: entry.date,
          name: entry.subtitle,
          tags: entry.tags,
          text,
          excerpt: excerpt(text),
          href: `${base}articles/${article.slug}/#${entry.id}`,
        };
      }),
    );
  return sections.sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
}
