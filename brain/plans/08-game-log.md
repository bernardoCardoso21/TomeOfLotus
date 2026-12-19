# 08 Game log component

## Goal

Render the game log as a table, newest first. See `docs/SPEC.md` (Pages, article layout).

## Files

- Create `src/components/GameLog.astro`

## Depends on

04 games.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/stats.ts
export interface Game { date: string; opponent: string; order: 'first' | 'second'; result: 'W' | 'L'; event?: string; note?: string }
// src/lib/entries.ts
export function formatShortDate(iso: string): string;
```

Produces:

- `GameLog.astro` props: `{ games: Game[] }`. Root element `<section id="game-log">` with heading `Game log`.
- Columns: date (`formatShortDate`), opponent, `1st` / `2nd`, `W` / `L`, event, note. Empty optional fields render as empty cells.
- Order: newest date first; games on the same date show later-in-file first. Do not mutate the input array.
- Zero games: `No games logged yet` instead of the table.
- Table must stay usable on phones (horizontal scroll wrapper is enough; task 13 styles it).

## Tests

No unit tests (SPEC: no visual tests in v1).

## Acceptance

- Not wired into the page yet (task 11); check markup against the above.
- `npm run check` passes.
