# 36 RSS

## Goal

`/rss.xml`, an RSS 2.0 feed with one item per section across all articles, newest first. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("19 RSS").

## Files

- Create `src/lib/rss.ts`, `tests/rss.test.ts`, `src/pages/rss.xml.ts`
- Modify `src/layouts/Base.astro` (alternate link in `<head>`)

## Depends on

35 tag-pages (it edits `Base.astro` too).

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/sectionIndex.ts
export interface IndexedSection { slug: string; articleTitle: string; id: string; date: string; name: string | null; tags: string[]; text: string; excerpt: string; href: string }
export function buildSectionIndex(articles: { slug: string; title: string; body: string }[], base: string): IndexedSection[];
// src/lib/entries.ts
export function formatLongDate(iso: string): string;
```

Produces:

```ts
// src/lib/rss.ts
export function rssXml(sections: IndexedSection[], site: URL, base: string): string;
```

Output:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>Tome of Lotus</title>
  <link>{new URL(base, site).href}</link>
  <description>Flesh and Blood deck journals</description>
  <item>
    <title>{articleTitle}: {name ?? formatLongDate(date)}</title>
    <link>{new URL(href, site).href}</link>
    <guid isPermaLink="true">{same}</guid>
    <pubDate>{new Date(`${date}T00:00:00Z`).toUTCString()}</pubDate>
    <description>{excerpt}</description>
  </item>
</channel></rss>
```

- At most 50 items, taken from the input order (already newest first).
- Text is escaped as `&amp; &lt; &gt; &quot; &apos;`.
- `src/pages/rss.xml.ts`: `export const GET: APIRoute = async ({ site }) => new Response(rssXml(buildSectionIndex(…), site!, import.meta.env.BASE_URL), { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })`.
- `Base.astro` head: `<link rel="alternate" type="application/rss+xml" title="Tome of Lotus" href={`${home}rss.xml`} />`.

## Steps

- [ ] Write `tests/rss.test.ts`:
  - `channel links to the site home`: `https://bernardocardoso21.github.io/TomeOfLotus/`
  - `item title uses the name, else the long date`
  - `item link is absolute with the section anchor`
  - `pubDate is RFC 822 at midnight UTC`: `Wed, 02 Dec 2026 00:00:00 GMT`
  - `caps at 50 items`
  - `escapes titles and excerpts`: `A & B <x>` gives `A &amp; B &lt;x&gt;`
- [ ] Run `npx vitest run tests/rss.test.ts`. It fails.
- [ ] Implement `rss.ts`, the endpoint and the head link.
- [ ] Run `npm run check`. It passes. `dist/rss.xml` starts with `<?xml`, has one `<item>` per section (up to 50), and its links start with `https://bernardocardoso21.github.io/TomeOfLotus/articles/`.
- [ ] Commit: `feat: RSS feed of sections (36 rss)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
