# 30 Charts

## Goal

Two inline SVG charts inside each version's collapsed details: cumulative win rate over the version's games, and wins/losses per opponent. They are built at build time with no client JavaScript. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("16 Charts").

## Files

- Create `src/lib/charts.ts`, `tests/charts.test.ts`
- Modify `src/lib/journalHtml.ts`, `tests/journalHtml.test.ts`
- Modify `src/styles/global.css`

## Depends on

29 deck-diff (it edits `versionHtml` too).

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/stats.ts
export interface Game { date: string; opponent: string; order: 'first' | 'second'; result: 'W' | 'L'; event?: string; note?: string }
export interface WinLoss { wins: number; losses: number; games: number; winRate: number | null }
export interface OpponentRecord extends WinLoss { opponent: string }
export interface Stats { overall: WinLoss; first: WinLoss; second: WinLoss; byOpponent: OpponentRecord[] }
// src/lib/journalHtml.ts
export function versionHtml(version: DeckVersion, previous?: DeckVersion | null): string;
// version.games is in chronological order.
```

Produces:

```ts
// src/lib/charts.ts
export function winRateChart(games: Game[]): string;  // '' when games.length < 3
export function opponentChart(stats: Stats): string;  // '' when stats.overall.games === 0
```

Markup:
- Win rate: `<svg class="chart chart--winrate" role="img" aria-label="Win rate over {n} games, ending at {pct}%" viewBox="…">`.
  - x is the game number 1..n; y is the cumulative win rate after game k, from 0 to 100%.
  - One `<polyline class="chart__line">`, and a dashed `<line class="chart__ref">` at 50%.
  - Axis labels: `0%`, `50%`, `100%` on y, and `1` and `{n}` on x.
- Opponents: `<svg class="chart chart--opponents" role="img" aria-label="Record by opponent: vs Kano 2-0, vs Briar 0-1" viewBox="…">`.
  - One row per `stats.byOpponent` entry, in that order. Each row has a `<text>` label `vs {opponent} {W}-{L}`, a `<rect class="chart__win">` and a `<rect class="chart__loss">`.
  - Bar widths are proportional to the largest opponent game count. A zero-width rect is omitted.
- Both are wrapped in `<div class="deck-version__charts">…</div>`, placed inside `<details class="deck-version__list">` right after the `<summary>` and before the opponent list. The wrapper is omitted when both strings are empty.
- Colours come from CSS only: `.chart__win { fill: var(--win) }`, `.chart__loss { fill: var(--loss) }`, `.chart__line { stroke: var(--accent); fill: none }`, `.chart__ref { stroke: var(--muted); stroke-dasharray: 4 4 }`, and text in `--muted`. Charts scale to the column width (`width: 100%; height: auto`). Read the `dataviz` skill for mark specs before writing them.
- Opponent names in `<text>` and `aria-label` are escaped.
- Coordinates are rounded to 2 decimals.

## Steps

- [ ] Write `tests/charts.test.ts`:
  - `win rate chart is empty below 3 games`: 2 games gives `''`.
  - `win rate points follow the cumulative rate`: W, L, W gives y values for 100%, 50% and 67%. Assert by parsing the `points` attribute against the chart's y scale.
  - `aria label states games and final rate`: `Win rate over 3 games, ending at 67%`.
  - `opponent chart is empty at 0 games`.
  - `one row per opponent in byOpponent order`: labels `vs Kano 2-0` before `vs Briar 0-1`.
  - `all wins has no NaN and a full-width win bar`: a single opponent at 3-0 gives one `chart__win` rect, no `chart__loss`, and no `NaN` anywhere.
  - `escapes opponent names`: `A & B` appears as `A &amp; B`.
- [ ] Run `npx vitest run tests/charts.test.ts`. It fails.
- [ ] Implement `src/lib/charts.ts`.
- [ ] Run the same command. It passes.
- [ ] Add to `tests/journalHtml.test.ts`: `charts sit inside the details before the opponents list` (3 games), and `no charts wrapper at 0 games`.
- [ ] Wire into `versionHtml` and add the CSS.
- [ ] Run `npm run check`. It passes. Open `dist/articles/viserai/index.html` in a browser (`npm run preview`), expand a version, and check that both charts are legible on the dark theme at a phone width.
- [ ] Commit: `feat: win-rate and per-opponent charts in version blocks (30 charts)`

## Acceptance

- The tests above pass.
- The built Viserai page contains `chart--opponents` for every version with games.
- `npm run check` passes.
