# 37 Search

## Goal

`/search.json` holds every section. `/search/` has a text box whose small bundled script shows the sections that contain every word typed. It is the only client JavaScript on the site. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("Search").

## Files

- Create `src/lib/searchMatch.ts`, `tests/searchMatch.test.ts`
- Create `src/pages/search.json.ts`, `src/pages/search.astro`
- Modify `src/layouts/Base.astro` (add a Search link to `.site-nav`)
- Modify `src/styles/global.css`

## Depends on

36 rss (it edits `Base.astro` too).

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/sectionIndex.ts
export interface IndexedSection { slug: string; articleTitle: string; id: string; date: string; name: string | null; tags: string[]; text: string; excerpt: string; href: string }
export function buildSectionIndex(articles: { slug: string; title: string; body: string }[], base: string): IndexedSection[];
// Base.astro header: <nav class="site-nav"><a href={`${home}tags/`}>Tags</a></nav>
```

Produces:

```ts
// src/lib/searchMatch.ts
export function matchSections<T extends Pick<IndexedSection, 'name' | 'tags' | 'articleTitle' | 'text'>>(
  sections: T[], query: string, limit?: number, // default 50
): T[];
```

Rules:
- `matchSections`:
  - Split the query on whitespace into lowercase words. With no words, return `[]`.
  - The haystack is `[name ?? '', tags.join(' '), articleTitle, text].join(' ').toLowerCase()`.
  - Keep a section when its haystack includes every word, in input order, up to `limit`.
- `src/pages/search.json.ts`: `GET` returns `JSON.stringify(buildSectionIndex(…))` with `Content-Type: application/json`.
- `src/pages/search.astro`, using `Base` with title `Search`:
  - `<h1>Search</h1>`
  - `<input type="search" id="search-input" aria-label="Search sections" data-index={`${base}search.json`}>`
  - `<p id="search-status" aria-live="polite"></p>`
  - `<ol id="search-results"></ol>`
  - `<noscript><p>Search needs JavaScript. Browse by <a href={`${base}tags/`}>tag</a> instead.</p></noscript>`
  - A `<script>` (bundled, not `is:inline`) that imports `matchSections` from `../lib/searchMatch`, fetches the index once on first input, and re-renders on `input`.
- Each result is an `<li>` holding:
  - a link to `href` with text `{date} | {name}`, or just `{date}`
  - a `<span>` with the article title
  - a `<p>` with the excerpt
- Results are built with `document.createElement` and `textContent` only. The status reads `{n} results` (`1 result`), or `No sections match.`.
- Nav: `<a href={`${home}search/`}>Search</a>` after Tags.

## Steps

- [ ] Write `tests/searchMatch.test.ts`:
  - `empty query returns nothing`
  - `all words must match, in any field`: `armory kano` matches a section named `Armory report` with text mentioning Kano
  - `case-insensitive`
  - `matches tags and article title`
  - `keeps input order and caps at limit`
- [ ] Run `npx vitest run tests/searchMatch.test.ts`. It fails.
- [ ] Implement `searchMatch.ts`, the endpoint, the page and the nav link.
- [ ] Run `grep -n innerHTML src/pages/search.astro`. It finds nothing.
- [ ] Run `npm run check`. It passes, and `dist/search.json` parses with `node -e "JSON.parse(require('fs').readFileSync('dist/search.json','utf8'))"`.
- [ ] Run `npm run preview`, open `/TomeOfLotus/search/`, and type a card name used in an article. Results link to the right sections, and a query matching nothing shows `No sections match.`.
- [ ] Commit: `feat: section search page (37 search)`

## Acceptance

- The tests and checks above pass.
- `npm run check` passes.
