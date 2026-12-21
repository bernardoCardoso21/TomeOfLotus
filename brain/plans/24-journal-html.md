# 24 Journal HTML

## Goal

Pure functions that render a deck version block and a games table as HTML strings, for the remark plugin (task 25) to place where the fences sit. Spec: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md` ("Version block", "Games table").

## Files

- Create `src/lib/journalHtml.ts`, `tests/journalHtml.test.ts`

## Depends on

23 journal.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/journal.ts
export interface JournalGame extends Game { deck: string }
export interface DeckVersion { id: string; name: string; fabrary: string; file: string; deck: Deck; sectionId: string; games: JournalGame[]; stats: Stats }
// src/lib/deck.ts
export interface Deck { hero: Card | null; equipment: DeckEntry[]; main: DeckSection; sideboard: DeckSection }
export interface DeckSection { red: DeckEntry[]; yellow: DeckEntry[]; blue: DeckEntry[]; none: DeckEntry[]; count: number }
// src/lib/stats.ts
export interface WinLoss { wins: number; losses: number; games: number; winRate: number | null }
export interface Stats { overall: WinLoss; first: WinLoss; second: WinLoss; byOpponent: OpponentRecord[] }
// src/lib/entries.ts
export function formatShortDate(iso: string): string;
```

Produces:

```ts
export function versionHtml(version: DeckVersion): string;
export function gamesTableHtml(games: JournalGame[], sectionDate: string): string;
```

Record format everywhere: `fmt(r)` = `${wins}-${losses}`, plus ` (${winRate}%)` when `winRate` is not null.

`versionHtml` markup. Whitespace between tags is free.

```html
<section class="deck-version" id="deck-{id}">
  <h3 class="deck-version__name">{name}</h3>
  <p class="deck-version__record">Record {fmt(overall)} · Going first {fmt(first)} · Going second {fmt(second)}</p>
  <!-- at 0 games instead: <p class="deck-version__record">No games yet</p> -->
  <p class="deck-version__fabrary"><a href="{fabrary}">View on FaBrary</a></p>
  <details class="deck-version__list">
    <summary>Decklist and matchups</summary>
    <ul class="deck-version__opponents"><li>vs {opponent} {fmt(record)}</li>...</ul>  <!-- omitted at 0 games; order = stats.byOpponent -->
    <!-- deck blocks, same structure as today's DeckList.astro, headings as h4: -->
    <div class="deck-block"><h4>Hero</h4><div class="card-grid">{card}</div></div>                  <!-- if hero -->
    <div class="deck-block"><h4>Equipment &amp; weapons</h4><div class="card-grid">{cards}</div></div>  <!-- if any -->
    <div class="deck-block"><h4>Deck, {main.count} cards</h4>{one .card-grid per non-empty group: red, yellow, blue, none}</div>
    <div class="deck-block"><h4>Sideboard, {sideboard.count} cards</h4>...</div>          <!-- if sideboard.count > 0 -->
  </details>
</section>
```

`{card}` is exactly today's `CardImage.astro` markup:
- `<figure class="card"><img src="{imageUrl}" alt="{name}" loading="lazy"><figcaption class="card-count">×{count}</figcaption></figure>`
- When `imageUrl` is null, `<div class="card-placeholder">{name}</div>` replaces the img.
- The figcaption is omitted for the hero.

`gamesTableHtml` markup:

```html
<div class="games-block">
  <div class="table-scroll"><table class="games-table">
    <thead><tr>[<th scope="col">Date</th>]<th scope="col">Opponent</th><th scope="col">Order</th><th scope="col">Result</th><th scope="col">Event</th><th scope="col">Note</th><th scope="col">Deck</th></tr></thead>
    <tbody><tr>[<td>{formatShortDate(date)}</td>]<td>{opponent}</td><td>1st|2nd</td><td>W|L</td><td>{event ?? ''}</td><td>{note ?? ''}</td><td>{deck}</td></tr>...</tbody>
  </table></div>
  <p class="games-subtotal">{fmt(computeStats(games).overall)}</p>
</div>
```

- The Date column (header and cells) appears only when some game's `date !== sectionDate`.
- Rows keep input order.
- All author text and URLs are HTML-escaped (`&`, `<`, `>`, `"`): names, notes, events, opponent, deck id, fabrary href, image src and alt.

## Steps

- [ ] Write `tests/journalHtml.test.ts` with hand-built `DeckVersion` and `JournalGame` values (no card index needed):
  - `version block shows name, record line and FaBrary link`: 3 games (2 W first, 1 L second) gives `Record 2-1 (67%) · Going first 2-0 (100%) · Going second 0-1 (0%)` and `href="https://fabrary.net/decks/AAA"`
  - `version with no games says No games yet and has no opponents list`
  - `decklist is inside a closed details`: `<details class="deck-version__list">` with no `open`, and the card grid comes after `<summary>Decklist and matchups</summary>`
  - `cards render like CardImage`: an image card with count 3, and a null-image card gives the placeholder
  - `pitch groups render in red, yellow, blue order`
  - `games table has no date column when all dates match the section`
  - `date column appears only when a date differs from the section`
  - `games table shows 1st/2nd, deck id and subtotal`
  - `escapes names, notes and events`: `note: '<script>'` and `name: 'A & B'` appear as `&lt;script&gt;` and `A &amp; B`
- [ ] Run `npx vitest run tests/journalHtml.test.ts`. It fails.
- [ ] Implement `src/lib/journalHtml.ts`.
- [ ] Run the same command. All tests pass.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: HTML for deck version blocks and games tables (24 journal-html)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
