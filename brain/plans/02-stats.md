# 02 Stats

## Goal

Compute every record shown on the site from the game log. Pure functions, no I/O. See `docs/SPEC.md` (Pages, "Stats").

## Files

- Create `src/lib/stats.ts`
- Create `tests/stats.test.ts`

## Depends on

None.

## Mode

parallel

## Interfaces

Consumes: nothing.

Produces:

```ts
export interface Game { date: string; opponent: string; order: 'first' | 'second'; result: 'W' | 'L'; event?: string; note?: string }
export interface WinLoss { wins: number; losses: number; games: number; winRate: number | null }
export interface OpponentRecord extends WinLoss { opponent: string }
export interface Stats { overall: WinLoss; first: WinLoss; second: WinLoss; byOpponent: OpponentRecord[] }
export function computeStats(games: Game[]): Stats;
```

- `date` is `YYYY-MM-DD`. `opponent` is already normalized by task 04; group by exact string.
- `winRate`: whole percent, `Math.round(wins / games * 100)` (half up). `null` when `games === 0`.
- `byOpponent` sorted by `games` descending, then `opponent` ascending.

## Tests (`tests/stats.test.ts`)

- `overall counts wins, losses and games`
- `splits records by going first and going second`
- `winRate rounds half up: 1 of 8 is 13`
- `winRate 2 of 3 is 67`
- `winRate is null with zero games, and all counts are 0`
- `byOpponent sorts by games desc, then name asc` (e.g. Fang 3 games, Aurora 2, Briar 2 → Fang, Aurora, Briar)
- `byOpponent is empty with zero games`

## Acceptance

- Tests above pass.
- `npm run check` passes.
