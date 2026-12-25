# 48 Journal sections

## Goal

The journal model exposes its sections (for the table of contents and date range) and each game's opponent portrait (for game rows and matchups). Spec: `docs/superpowers/specs/2026-12-24-journal-page-redesign-design.md`.

## Files

- Modify `src/lib/games.ts`, `src/lib/journal.ts`
- Test `tests/games.test.ts`, `tests/journal.test.ts`

## Depends on

None.

## Mode

parallel

## Interfaces

Produces:

```ts
// games.ts
export interface BlockGame extends Game { deck?: string; opponentImage: string | null }
// journal.ts
export interface JournalGame extends Game { deck: string; opponentImage: string | null }
export interface JournalSection {
  id: string;            // same ids as today: entry-<date>, entry-<date>-<n>
  date: string;
  subtitle: string | null;
  version: string | null; // deck version current at the end of this section, chronologically; null before any
}
export interface Journal { versions: DeckVersion[]; games: JournalGame[]; blocks: JournalBlock[]; updated: string | null; sections: JournalSection[] }
```

`sections` is in page order (newest first, same-date sections in file order), the order `parseEntries` returns. `opponentImage` is the resolved hero card's `imageUrl`. `Game` in `stats.ts` does not change.

## Steps

- [x] Failing test in `tests/games.test.ts`: `parseGameBlock` sets `opponentImage` to the resolved hero's image URL from `tests/fixtures/cards.json`.
- [x] Failing tests in `tests/journal.test.ts`:
  - `sections lists every section newest first with id, date and subtitle`: three sections `2026-12-01 | Start`, `2026-12-03`, `2026-12-03 | Evening` → ids `entry-2026-12-03`, `entry-2026-12-03-2`, `entry-2026-12-01` (newest date first, same date in file order); subtitles `null`, `Evening`, `Start`.
  - `section version is the deck current at its end`: v1 introduced 12-01, v2 introduced in 12-05; sections 12-01, 12-03, 12-05, 12-07 → `v1`, `v1`, `v2`, `v2`.
  - `sections before any deck version have version null`: a first section with no deck block → `null`.
  - Journal games carry `opponentImage`.
- [x] Run `npx vitest run tests/games.test.ts tests/journal.test.ts`. New tests fail.
- [x] Implement: `validateGame` keeps the resolved hero card and sets `opponentImage`; `buildJournal` keeps `parseEntries` output for id/date/subtitle and records each section's current version while walking `chronological`, then returns `sections` in `parseEntries` order.
- [x] Fix any other compile errors from the new required field (`tests/journalHtml.test.ts` `game()` helper gets `opponentImage: null`).
- [x] Run `npm run check`. It passes.
- [x] Commit: `feat: journal sections and opponent portraits (48 journal-sections)`

## Acceptance

Tests above pass; `npm run check` passes; page output unchanged.
