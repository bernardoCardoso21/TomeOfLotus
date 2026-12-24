# 51 Journal top

## Goal

The top of a journal page shows the header with summary and date range, the overall record, matchups with portraits, the charts, the current deck panel and a table of contents. Spec: `docs/superpowers/specs/2026-12-24-journal-page-redesign-design.md` ("Page order").

## Files

- Modify `src/lib/journalHtml.ts` (add `journalTopHtml`), `src/pages/articles/[slug]/index.astro`, `src/styles/global.css`, `docs/SPEC.md` (article page description)
- Test `tests/journalHtml.test.ts`

## Depends on

48 journal-sections, 50 game-rows (same files; `deckPanelHtml` from 49).

## Mode

parallel

## Interfaces

Consumes:
- `Journal { versions: DeckVersion[]; games: JournalGame[]; sections: JournalSection[]; updated }` and `JournalSection { id, date, subtitle: string | null, version: string | null }`, `JournalGame.opponentImage` (48).
- `deckPanelHtml(version: DeckVersion, id?: string): string` (49). Sections link to `#current-deck`, so the top panel uses id `current-deck`.
- `winRateChart(games: Game[]): string`, `opponentChart(stats: Stats): string` from `charts.ts`; `computeStats(games)` from `stats.ts`; `formatShortDate`, `formatLongDate` from `entries.ts`.

Produces: `export function journalTopHtml(journal: Journal): string;`, in this order:

1. `<section class="journal-record">`: `Record W-L (N%) · N games`, `Going first …`, `Going second …`; or `No games yet` with nothing else from 2-3.
2. `<ul class="matchups">`: one `<li>` per `stats.byOpponent` entry (already most games first): portrait (image from the first game against that opponent), name, `W-L`, `N%`.
3. `<div class="journal-charts">` with both charts, when either is non-empty.
4. `deckPanelHtml(<last version>, 'current-deck')` under `<h2>Current deck</h2>`, when there is a version.
5. `<nav class="toc">`: groups in page order; a group per consecutive run of sections with the same `version`, labelled with that version's `name`, or `No deck yet` for `null`; each item `<a href="#<section id>">`, text `formatShortDate(date)` plus ` · subtitle` when present.

Page header in `[slug]/index.astro`: keep hero portrait, title, updated; add the summary and the date range `formatShortDate(oldest section) – formatShortDate(newest section)` (one date when equal). Then `<Fragment set:html={journalTopHtml(journal)} />`, then `<Content />`.

## Steps

- [ ] Failing tests for `journalTopHtml` in `tests/journalHtml.test.ts`:
  - `record shows overall, going first and going second`.
  - `no games: says No games yet, no matchups, no charts`.
  - `matchups list each opponent with portrait, record and win rate, most games first`.
  - `current deck panel uses the newest version with id current-deck`.
  - `no deck version: no current deck panel`.
  - `table of contents groups sections by version, newest first, linking to section ids`.
  - `sections before any deck are grouped under No deck yet`.
  - `subtitles and deck names are escaped in the table of contents`.
- [ ] Run `npx vitest run tests/journalHtml.test.ts`. New tests fail.
- [ ] Implement `journalTopHtml` and the page header change.
- [ ] CSS: record as a short block of stat lines; matchups as rows (32px portrait, name, record, win rate); charts side by side on wide screens; table of contents as plain grouped link lists.
- [ ] `docs/SPEC.md`: describe the new article page order (header, record, matchups, charts, current deck, table of contents, sections) and the deck panel; link the redesign design.
- [ ] Run `npm run check`. It passes. Check the Viserai page in `npm run preview`.
- [ ] Commit: `feat: journal record, matchups and contents at the top (51 journal-top)`

## Acceptance

Tests above pass; `npm run check` passes; on the Viserai page the "Current deck, shown above" link jumps to the top panel.
