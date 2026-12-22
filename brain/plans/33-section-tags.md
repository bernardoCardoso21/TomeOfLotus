# 33 Section tags

## Goal

Sections can carry tags at the end of their heading. Tags render as links in the section summary. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("18 Tags and search", "Tags").

## Files

- Modify `src/lib/entries.ts`, `tests/entries.test.ts`
- Modify `src/lib/remarkEntries.ts`, `tests/remarkEntries.test.ts`
- Modify `astro.config.mjs`
- Modify `src/styles/global.css`

## Depends on

None.

## Mode

sequential (edits `astro.config.mjs`)

## Interfaces

Consumes:

```ts
// src/lib/entries.ts (existing)
export interface Entry { id: string; date: string; subtitle: string | null; heading: string; body: string }
export function parseEntries(markdown: string, file: string): Entry[];
```

Produces:

```ts
// src/lib/entries.ts
export interface Entry { id: string; date: string; subtitle: string | null; tags: string[]; heading: string; body: string }
// src/lib/remarkEntries.ts
export function remarkEntries(options: { base: string }): (tree: Root, file: VFile) => void; // base ends with '/'
```

Rules:
- In `parseEntries`, before matching `ENTRY_HEADING`, strip the trailing run of whitespace-separated tokens that start with `#` from the heading text (regex `/((?:\s+#\S*)+)\s*$/`).
  - Each stripped token must match `/^#[a-z0-9-]+$/`, otherwise the build fails with `${file}: line {n}: tag "{token}" must use only a-z, 0-9 and -`.
  - Duplicates are dropped and first-seen order is kept. `tags` holds the names without `#`.
- The remainder is matched as today. `## 2026-12-17 #ideas` gives `subtitle: null, tags: ['ideas']`.
- `remarkEntries` appends to the rewritten heading, after the subtitle span, when tags is non-empty: `<span class="entry-tags"><a class="tag" href="{base}tags/{tag}/">#{tag}</a> …</span>`.
- `src/lib/journal.ts` parses its own headings only for the date. Leave it unchanged.
- `astro.config.mjs`: `const base = '/TomeOfLotus/';`, `base,` in the config, and `[remarkEntries, { base }]` in `remarkPlugins`.

## Steps

- [ ] Add to `tests/entries.test.ts`:
  - `tags after the name`: `## 2026-12-17 | Armory report #tournament #armory` gives subtitle `Armory report`, tags `['tournament', 'armory']`
  - `tags without a name`: `## 2026-12-17 #ideas` gives subtitle null, tags `['ideas']`
  - `hash inside the name is not a tag`: `## 2026-12-17 | Game #3 notes` gives subtitle `Game #3 notes`, tags `[]`
  - `bad tag fails naming the file and line`: `#Foo` gives a message containing `article.md: line 1: tag "#Foo"`
  - `duplicate tags are dropped`
  - `no tags gives an empty list`
- [ ] Add to `tests/remarkEntries.test.ts`: `tags render as links under the base`, where `{ base: '/TomeOfLotus/' }` gives `href="/TomeOfLotus/tags/armory/"`. Update the existing calls to pass `{ base: '/' }`.
- [ ] Run `npx vitest run tests/entries.test.ts tests/remarkEntries.test.ts`. They fail.
- [ ] Implement, update `astro.config.mjs`, and add CSS (small muted pills; the links must not toggle the `<details>` styling oddly).
- [ ] Run `rm -rf node_modules/.astro .astro`, then `npm run check`. It passes.
- [ ] Commit: `feat: tags in section headings (33 section-tags)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
