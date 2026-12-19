# 10 Journal remark plugin

## Goal

A remark plugin that makes an article body render as dated entries, newest first, with formatted headings and anchor ids. Done as a plugin (not a component) so Astro's normal `render()` keeps working and `[[card]]` mentions (task 06) still apply. See `docs/SPEC.md` (`article.md`).

## Files

- Create `src/lib/remarkEntries.ts`
- Create `tests/remarkEntries.test.ts`

Registering the plugin in `astro.config.mjs` is task 11, not this one. Do not edit `package.json`.

## Depends on

03 entries.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/entries.ts
export interface Entry { id: string; date: string; subtitle: string | null; heading: string; body: string }
export function parseEntries(markdown: string, file: string): Entry[];
export function formatLongDate(iso: string): string;
```

Produces:

```ts
export function remarkEntries(): (tree: Root, file: VFile) => void;
```

- Only acts on files under `src/content/articles/` (check `file.path`); other markdown passes through untouched.
- Validate by calling `parseEntries(String(file.value), file.path)` (errors come from there, already naming the file). Use its ids and order.
- In the mdast: split the root children into sections at each depth-2 heading; reorder sections to match `parseEntries` order (newest first, same-date in file order).
- Rewrite each entry heading to text `formatLongDate(date)` plus, when there is a subtitle, a separate inline element for it (e.g. an HTML node `<span class="entry-subtitle">subtitle</span>`, escaped), and set the heading's id to `Entry.id` via `data.hProperties.id`.
- Wrap each entry in `<article class="entry">` if straightforward; optional.

## Tests (`tests/remarkEntries.test.ts`, run through `createMarkdownProcessor({ remarkPlugins: [remarkEntries] })` from `@astrojs/markdown-remark`, installed with Astro, rendering with a `fileURL` under `src/content/articles/`)

- `entries render newest first`
- `heading text is "Wednesday 17 December 2026"`
- `subtitle renders in an entry-subtitle span`
- `heading ids are entry-2026-12-17 and entry-2026-12-17-2 for same-date entries`
- `malformed heading fails naming the file`
- `files outside src/content/articles are untouched`

## Acceptance

- Tests above pass.
- `npm run check` passes.
