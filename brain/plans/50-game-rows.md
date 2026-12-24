# 50 Game rows

## Goal

A section's games render as rows with the opponent's portrait instead of a table. Spec: `docs/superpowers/specs/2026-12-24-journal-page-redesign-design.md`.

## Files

- Modify `src/lib/journalHtml.ts` (replace `gamesTableHtml` with `gamesListHtml`), `src/lib/remarkJournal.ts`, `src/styles/global.css`
- Test `tests/journalHtml.test.ts`

## Depends on

48 journal-sections (`opponentImage`), 49 deck-panel (same files; `.hero-avatar` class).

## Mode

parallel

## Interfaces

Consumes: `JournalGame { date, opponent, order: 'first' | 'second', result: 'W' | 'L', event?, note?, deck, opponentImage: string | null }` (48); `.hero-avatar` circle CSS (49).

Produces: `export function gamesListHtml(games: JournalGame[], sectionDate: string): string;` (replaces `gamesTableHtml`, same arguments).

Markup:

```html
<div class="games-block">
  <ol class="game-list">
    <li class="game game--win">
      <img class="hero-avatar hero-avatar--small" src="…" alt="">   <!-- omitted when opponentImage is null -->
      <span class="game__opponent">Dorinthea</span>
      <span class="game__order">going first</span>
      <span class="game__result">W</span>
      <span class="game__meta">Armory · Lost tempo turn 3 · v1</span>  <!-- event, note, deck; date first when it differs from the section date -->
    </li>
  </ol>
  <p class="games-subtotal">3-1 (75%)</p>
</div>
```

`game--loss` for L. Order text: `going first` / `going second`.

## Steps

- [ ] Replace the `gamesTableHtml` tests with `gamesListHtml` tests:
  - `one row per game with portrait, opponent, order and result`.
  - `rows are marked win or loss` (`game--win`, `game--loss`).
  - `meta shows event, note and deck, and the date only when it differs from the section date`.
  - `no portrait img when the opponent has no image`.
  - `event and note are escaped`: note `5 < 6 & "ok"` → `5 &lt; 6 &amp; &quot;ok&quot;`.
  - `subtotal stays`.
- [ ] Run `npx vitest run tests/journalHtml.test.ts`. New tests fail.
- [ ] Implement `gamesListHtml`, switch `remarkJournal` to it, delete `gamesTableHtml`.
- [ ] CSS: rows as a compact list (portrait 32px via `.hero-avatar--small`, opponent bold, W green / L red badge using existing variables); remove `.games-table` CSS.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: games as portrait rows (50 game-rows)`

## Acceptance

Tests above pass; `npm run check` passes; no `games-table` left in `src/`.
