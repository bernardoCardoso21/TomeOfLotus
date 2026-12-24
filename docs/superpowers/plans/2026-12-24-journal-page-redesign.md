# Journal Page Redesign Implementation Plan

> **For agentic workers:** Executed through Noodle. Each task is one item in `brain/todos.md` (ids 47-51) with its full plan file in `brain/plans/`. An agent reads only its own plan file plus `CLAUDE.md`, so each plan file repeats the interfaces it consumes and produces. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Journal pages read like Fablazing's journals: record and matchups at the top, the current deck as a compact panel, a table of contents, Fablazing-style deck panels in sections, games as portrait rows, and plain card printings.

**Architecture:** All markup stays string HTML in `src/lib/journalHtml.ts`, fed by the journal model (`src/lib/journal.ts`), so the coming in-browser editor reuses it. The model gains a section list and opponent portraits; `cards.ts` picks the printing. `src/pages/articles/[slug]/index.astro` only places the top-of-page HTML; `remarkJournal` places section blocks as today.

**Tech Stack:** Astro 6, TypeScript strict, Vitest. No new npm dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-journal-page-redesign-design.md`

## Global Constraints

- Every task's acceptance includes `npm run check` passing. Tests never touch the network.
- No new npm dependencies; `package.json` is not edited.
- All text from content or the dataset goes through `esc()` before it reaches HTML.
- Each task adds the CSS for its own markup to `src/styles/global.css`, using the existing variables, dark style kept. Structure follows Fablazing; styling, text and images are our own.
- Deck panel copy: `View on FaBrary`, `Arena`, `Deck, N cards`, `Sideboard, N cards`, `Current deck, shown above`.
- Internal links from `import.meta.env.BASE_URL`; in-page links are `#<id>`.

## Review Focus

1. A card whose only live printings are promo, foil or alt art must still show an image (fallback to the first live one). Test in 47.
2. A printing whose `set_id|edition` has no release date must sort after dated ones, not throw. Test in 47.
3. A journal with no games: record reads "No games yet"; no matchups, no charts. Test in 51.
4. A journal whose sections introduce no deck version yet: no current-deck panel; the table of contents groups those sections under "No deck yet". Tests in 48 and 51.
5. Deck names, event names and notes containing `<`, `&` or `"` render escaped in panels and game rows. Tests in 49 and 50.

## Decisions taken in this plan (the spec left them to the builder)

1. Release dates come from `json/english/set.json` at `DATASET_TAG`, keyed `<set_id>|<edition>` by each set printing's `initial_release_date`; cached as `.cache/sets-<DATASET_TAG>.json`.
2. A "plain" printing: `foiling === 'S'`, `rarity !== 'P'`, empty `art_variations`, image file name not matching `/^[A-Z]{2}_/`.
3. The current version is the last entry of `journal.versions` (versions are in chronological order of introduction).
4. A section's table-of-contents group is the version current at the end of that section, in chronological order.
5. Table-of-contents groups are labelled with the version's deck name; newest group first, sections newest first, matching the page.
6. The charts use all of the journal's games and leave the per-version box.
7. `gamesTableHtml` is replaced by `gamesListHtml` (same signature).

## Shared interfaces

```ts
// src/lib/cards.ts (47)
export type ReleaseDates = Record<string, string>; // '<set_id>|<edition>' -> ISO date
export function buildCardIndex(raw: unknown[], releases?: ReleaseDates): CardIndex;
export function loadSetReleases(): Promise<ReleaseDates>;

// src/lib/games.ts, src/lib/journal.ts (48)
export interface BlockGame extends Game { deck?: string; opponentImage: string | null }
export interface JournalGame extends Game { deck: string; opponentImage: string | null }
export interface JournalSection { id: string; date: string; subtitle: string | null; version: string | null }
export interface Journal { versions; games; blocks; updated; sections: JournalSection[] } // sections in page order, newest first

// src/lib/journalHtml.ts (49, 50, 51)
export function deckPanelHtml(version: DeckVersion, id?: string): string;
export function versionHtml(version: DeckVersion, previous: DeckVersion | null, isCurrent: boolean): string;
export function gamesListHtml(games: JournalGame[], sectionDate: string): string;
export function journalTopHtml(journal: Journal): string;
```

## Tasks

| Id | Task | Deps |
|---|---|---|
| 47 | card-printing: plain printing, release dates | none |
| 48 | journal-sections: section list and opponent portraits in the model | none |
| 49 | deck-panel: Fablazing-style panel, changes in sections | 48 |
| 50 | game-rows: games as portrait rows | 48, 49 |
| 51 | journal-top: record, matchups, charts, current deck, table of contents | 48, 50 |

48 to 51 all edit `tests/journalHtml.test.ts` (49 to 51 also `journalHtml.ts` and `global.css`), so they run in sequence. First run: 47, 48.
