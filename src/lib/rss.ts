import { formatLongDate } from './entries';
import type { IndexedSection } from './sectionIndex';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

export function rssXml(sections: IndexedSection[], site: URL, base: string): string {
  const items = sections.slice(0, 50).map((section) => {
    const link = escapeXml(new URL(section.href, site).href);
    const title = escapeXml(`${section.articleTitle}: ${section.name ?? formatLongDate(section.date)}`);
    return [
      '  <item>',
      `    <title>${title}</title>`,
      `    <link>${link}</link>`,
      `    <guid isPermaLink="true">${link}</guid>`,
      `    <pubDate>${new Date(`${section.date}T00:00:00Z`).toUTCString()}</pubDate>`,
      `    <description>${escapeXml(section.excerpt)}</description>`,
      '  </item>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0"><channel>',
    '  <title>Tome of Lotus</title>',
    `  <link>${escapeXml(new URL(base, site).href)}</link>`,
    '  <description>Flesh and Blood deck journals</description>',
    ...items,
    '</channel></rss>',
    '',
  ].join('\n');
}
