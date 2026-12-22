import type { IndexedSection } from './sectionIndex';

export function matchSections<T extends Pick<IndexedSection, 'name' | 'tags' | 'articleTitle' | 'text'>>(
  sections: T[],
  query: string,
  limit = 50,
): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const matches: T[] = [];
  for (const section of sections) {
    if (matches.length >= limit) break;
    const haystack = [section.name ?? '', section.tags.join(' '), section.articleTitle, section.text]
      .join(' ')
      .toLowerCase();
    if (words.every((word) => haystack.includes(word))) matches.push(section);
  }
  return matches;
}
