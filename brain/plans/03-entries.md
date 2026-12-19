# 03 Journal entries

## Goal

Parse an article body into dated entries, newest first, and provide the date formatting and last-updated helpers the pages use. Pure functions, no I/O. See `docs/SPEC.md` (`article.md`, Pages).

## Files

- Create `src/lib/entries.ts`
- Create `tests/entries.test.ts`

## Depends on

None.

## Mode

parallel

## Interfaces

Consumes: nothing.

Produces:

```ts
export interface Entry { id: string; date: string; subtitle: string | null; heading: string; body: string }
export function parseEntries(markdown: string, file: string): Entry[];
export function formatLongDate(iso: string): string;
export function formatShortDate(iso: string): string;
export function lastUpdated(dates: string[]): string | null;
```

- Entry heading: a level-2 heading `## YYYY-MM-DD` or `## YYYY-MM-DD | subtitle` (spaces around `|` optional). Level-3+ headings belong to the entry body.
- `heading` = `formatLongDate(date)`, e.g. `Wednesday 17 December 2026`. English names, no ordinal suffix. Use UTC so the build machine's timezone cannot shift the day.
- `formatShortDate('2026-12-17')` = `17 Dec 2026`.
- `id` = `entry-YYYY-MM-DD`; a second entry on the same date gets `-2`, the third `-3`, and so on, counted in file order.
- Returned order: newest date first; entries on the same date keep their file order.
- `body`: the markdown between this heading and the next entry heading, trimmed.
- Errors, each starting with `${file}: `: a `## ` heading that doesn't match the format; an impossible date (`2026-02-30`); non-blank text before the first entry heading.
- An empty body (no entries) returns `[]`.
- `lastUpdated`: the maximum ISO date, or `null` for an empty list.

## Tests (`tests/entries.test.ts`)

- `parses date and subtitle from "## 2026-12-17 | Testing the blue build"`
- `subtitle is null without "|"`
- `returns entries newest first regardless of file order`
- `same-date entries keep file order and get ids entry-2026-12-17 and entry-2026-12-17-2`
- `### subheadings stay inside the entry body`
- `throws naming the file for "## Notes"`
- `throws naming the file for 2026-02-30`
- `throws naming the file when text precedes the first entry`
- `empty markdown returns []`
- `formatLongDate("2026-12-17") is "Wednesday 17 December 2026"`
- `formatShortDate("2026-12-17") is "17 Dec 2026"`
- `lastUpdated returns the max date, or null for []`

## Acceptance

- Tests above pass.
- `npm run check` passes.
