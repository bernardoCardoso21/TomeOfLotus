# 34 Section index

## Goal

A pure module that turns all articles into one flat, newest-first list of sections with plain text, an excerpt and a link. The tag pages, search and RSS read it. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("Section index").

## Files

- Create `src/lib/sectionIndex.ts`, `tests/sectionIndex.test.ts`

## Depends on

33 section-tags.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/entries.ts
export interface Entry { id: string; date: string; subtitle: string | null; tags: string[]; heading: string; body: string }
export function parseEntries(markdown: string, file: string): Entry[]; // newest first within an article
```

Produces:

```ts
export interface IndexedSection {
  slug: string; articleTitle: string; id: string; date: string;
  name: string | null; tags: string[]; text: string; excerpt: string; href: string;
}
export function plainText(markdown: string): string;
export function excerpt(text: string, max?: number): string; // default 200
export function buildSectionIndex(articles: { slug: string; title: string; body: string }[], base: string): IndexedSection[];
```

Rules:
- The file for errors is `src/content/articles/${slug}/article.md`, passed to `parseEntries`.
- `name` = `entry.subtitle`. `href` = `${base}articles/${slug}/#${id}`.
- `plainText`, in this order:
  1. Drop fenced blocks (```` ``` ```` or `~~~`, any info string) with their contents.
  2. `[[X]]` becomes `X`. `[label](url)` becomes `label`.
  3. Drop leading `#`, `>`, and `-`/`*`/`+`/`1.` list markers. Remove the emphasis and code characters `*`, `_`, `` ` ``.
  4. Collapse whitespace to single spaces and trim.
- `excerpt`: if `text.length <= max`, return it unchanged. Otherwise cut at the last space at or before `max` and append `…`.
- Sort order: date descending. Ties by article slug, then by the order `parseEntries` returned.
- No import of `astro:content` here. Pages call `getCollection('articles')` and map `{ slug: a.id, title: a.data.title, body: a.body ?? '' }`.

## Steps

- [ ] Write `tests/sectionIndex.test.ts`:
  - `flattens two articles newest first`
  - `href uses base, slug and section id`: `/TomeOfLotus/articles/viserai/#entry-2026-12-02`
  - `same-date ids keep the -2 suffix`
  - `fenced blocks are removed from text`: `games`, `deck` and `sideboard` fences leave no YAML in `text`
  - `card mentions become plain names`: `[[Sink Below (red)]] & co` gives `Sink Below (red) & co` (unescaped; escaping is the consumers' job)
  - `markdown syntax is stripped`
  - `excerpt cuts at a word boundary with an ellipsis`
  - `short text is its own excerpt`
  - `tags and name come from the heading`
- [ ] Run `npx vitest run tests/sectionIndex.test.ts`. It fails.
- [ ] Implement `src/lib/sectionIndex.ts`.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: section index across articles (34 section-index)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
