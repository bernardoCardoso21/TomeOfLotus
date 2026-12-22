# 35 Tag pages

## Goal

`/tags/` lists every tag with its section count, and `/tags/<tag>/` lists the matching sections across articles. The header gains a Tags link. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("Tag pages").

## Files

- Create `src/pages/tags/index.astro`, `src/pages/tags/[tag].astro`
- Modify `src/layouts/Base.astro` (header nav)
- Modify `src/styles/global.css`

## Depends on

34 section-index.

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

Produces: the pages and the nav markup that tasks 36 and 37 extend:

```astro
<header class="site-header">
  <a href={home}>Tome of Lotus</a>
  <nav class="site-nav"><a href={`${home}tags/`}>Tags</a></nav>
</header>
```

Pages (built with `Base`; both get sections from `buildSectionIndex(articles, import.meta.env.BASE_URL)`):
- `/tags/`: `<h1>Tags</h1>`, then a list of `<a href="{base}tags/{tag}/">#{tag}</a> ({count})`, sorted alphabetically. With no tags at all it reads `No tags yet.`.
- `/tags/[tag]/`: `getStaticPaths` covers every tag in the index. Shows `<h1>#{tag}</h1>`, then for each matching section, newest first:
  - `<a href={href}>{formatLongDate(date)}{name ? ` | ${name}` : ''}</a>`
  - the article title
  - `<p>{excerpt}</p>`
- Astro escapes expressions. Do not use `set:html`.

## Steps

- [ ] Create the two pages and the nav.
- [ ] Temporary check, reverted before commit:
  - Add `#test-tag` to one section heading in each article.
  - Run `npm run build`. `dist/tags/test-tag/index.html` links to both sections with `/TomeOfLotus/articles/…/#entry-…`.
  - `dist/tags/index.html` shows `#test-tag` (2).
  - Revert the content.
- [ ] Run `npm run check`. It passes, and `dist/tags/index.html` says `No tags yet.`.
- [ ] Commit: `feat: tag pages and header nav (35 tag-pages)`

## Acceptance

- The temporary check behaved as described.
- `npm run check` passes.
