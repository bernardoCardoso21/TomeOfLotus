import { describe, expect, it } from 'vitest';
import { rssXml } from '../src/lib/rss';
import type { IndexedSection } from '../src/lib/sectionIndex';

const SITE = new URL('https://bernardocardoso21.github.io');
const BASE = '/TomeOfLotus/';

function section(overrides: Partial<IndexedSection> = {}): IndexedSection {
  return {
    slug: 'viserai',
    articleTitle: 'Viserai',
    id: 'entry-2026-12-02',
    date: '2026-12-02',
    name: null,
    tags: [],
    text: 'Body',
    excerpt: 'Body',
    href: '/TomeOfLotus/articles/viserai/#entry-2026-12-02',
    ...overrides,
  };
}

function items(xml: string): string[] {
  return xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
}

describe('rssXml', () => {
  it('channel links to the site home', () => {
    const xml = rssXml([], SITE, BASE);
    expect(xml.startsWith('<?xml')).toBe(true);
    expect(xml).toContain('<link>https://bernardocardoso21.github.io/TomeOfLotus/</link>');
  });

  it('item title uses the name, else the long date', () => {
    const xml = rssXml([section({ name: 'Armory' }), section()], SITE, BASE);
    const [named, dated] = items(xml);
    expect(named).toContain('<title>Viserai: Armory</title>');
    expect(dated).toContain('<title>Viserai: Wednesday 2 December 2026</title>');
  });

  it('item link is absolute with the section anchor', () => {
    const [item] = items(rssXml([section()], SITE, BASE));
    const url = 'https://bernardocardoso21.github.io/TomeOfLotus/articles/viserai/#entry-2026-12-02';
    expect(item).toContain(`<link>${url}</link>`);
    expect(item).toContain(`<guid isPermaLink="true">${url}</guid>`);
  });

  it('pubDate is RFC 822 at midnight UTC', () => {
    const [item] = items(rssXml([section()], SITE, BASE));
    expect(item).toContain('<pubDate>Wed, 02 Dec 2026 00:00:00 GMT</pubDate>');
  });

  it('caps at 50 items', () => {
    const sections = Array.from({ length: 60 }, (_, i) => section({ excerpt: `n${i}` }));
    const result = items(rssXml(sections, SITE, BASE));
    expect(result).toHaveLength(50);
    expect(result[0]).toContain('<description>n0</description>');
    expect(result[49]).toContain('<description>n49</description>');
  });

  it('escapes titles and excerpts', () => {
    const [item] = items(rssXml([section({ articleTitle: 'A & B <x>', name: `"q" 'a'`, excerpt: 'A & B <x>' })], SITE, BASE));
    expect(item).toContain('<title>A &amp; B &lt;x&gt;: &quot;q&quot; &apos;a&apos;</title>');
    expect(item).toContain('<description>A &amp; B &lt;x&gt;</description>');
  });
});
