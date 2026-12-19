# 09 Stats header component

## Goal

Render the record line and per-opponent cards at the top of an article. See `docs/SPEC.md` (Pages, "Stats").

## Files

- Create `src/components/StatsHeader.astro`

## Depends on

01 card-loader, 02 stats, 04 games.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/stats.ts
export interface WinLoss { wins: number; losses: number; games: number; winRate: number | null }
export interface OpponentRecord extends WinLoss { opponent: string }
export interface Stats { overall: WinLoss; first: WinLoss; second: WinLoss; byOpponent: OpponentRecord[] }
// src/lib/cards.ts
export interface CardIndex { resolveHero(name: string, context: string): Card; /* ... */ }
```

Produces:

- `StatsHeader.astro` props: `{ stats: Stats; cards: CardIndex; context: string; fabrary?: string }`. `context` is the article's `games.yaml` path, passed to `resolveHero` for error messages.
- Record line: `Record 14-6 (70%) · Going first 8-2 (80%) · Going second 6-4 (60%)`, then a `FaBrary` link when `fabrary` is set. A split with zero games shows `0-0` with no percentage.
- Per-opponent cards in `stats.byOpponent` order: opponent hero portrait (`resolveHero(opponent).imageUrl`; name placeholder when null), `vs Aurora`, `3-1`, `75%`.
- `stats.overall.games === 0`: show `No games logged yet` instead of the record line and cards; keep the FaBrary link.
- Reuse `src/components/CardImage.astro` from task 07 if it has merged; otherwise render the portrait inline (do not create a competing component).

## Tests

No unit tests (SPEC: no visual tests in v1). Formatting lives in the component; keep it trivial.

## Acceptance

- Not wired into the page yet (task 11); check markup against the above.
- `npm run check` passes.
