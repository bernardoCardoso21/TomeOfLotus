# 01 Card dataset loader

## Goal

Load the pinned `the-fab-cube/flesh-and-blood-cards` dataset at build time and answer card and hero lookups for every other task. See `docs/SPEC.md` (Constraints, Publishing, Left to the builder).

## Files

- Create `src/lib/cards.ts`
- Create `tests/cards.test.ts`
- Create `tests/fixtures/cards.json` (a handful of raw card objects in dataset shape)
- May edit `docs/SPEC.md` "Left to the builder" to record findings

## Depends on

None.

## Mode

parallel

## Interfaces

Consumes: nothing.

Produces:

```ts
export const DATASET_TAG = 'v8.2.0';
export type Pitch = 'red' | 'yellow' | 'blue';
export interface Card { name: string; pitch: Pitch | null; types: string[]; imageUrl: string | null }
export interface CardIndex {
  find(name: string, pitch: Pitch | undefined, context: string): Card;
  findAny(name: string, pitch: Pitch | undefined, context: string): Card;
  resolveHero(name: string, context: string): Card;
}
export function buildCardIndex(raw: unknown[]): CardIndex;
export function loadCardIndex(): Promise<CardIndex>;
export function heroShortName(card: Card): string;
```

- Source: `https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards/${DATASET_TAG}/json/english/card.json` (over 10 MB). Cache to `.cache/cards-${DATASET_TAG}.json` (already git-ignored); reuse if present. Memoize the index per process.
- Dataset fields: `name` (string), `pitch` (string: `"1"`, `"2"`, `"3"` or `""`), `types` (string[]), `printings[].image_url` (string | null). One object per name + pitch.
- `imageUrl`: first non-null `printings[].image_url`, else `null`. Which printing to prefer is your call; note it in SPEC.
- Name matching is case-insensitive and trims whitespace.
- `find`: unknown name throws `${context}: unknown card "X"`. No pitch given and the name exists in several pitches throws `${context}: "X" exists in several pitches, add (red), (yellow) or (blue)`.
- `findAny`: like `find`, but a missing pitch returns any one of the pitches.
- `resolveHero`, only among cards whose `types` includes `Hero`: (1) exact full-name match wins; (2) else cards whose name before the first comma equals the input; (3) if candidates include both `Young` and non-`Young` types, keep the non-`Young` ones; (4) exactly one left: return it; zero: `${context}: unknown hero "X"`; several: `${context}: hero "X" is ambiguous: A, B`.
- `heroShortName`: name before the first comma, e.g. `Aurora, Shooting Star` → `Aurora`.

## Tests (`tests/cards.test.ts`, using the fixture via `buildCardIndex`)

- `pitch "1"/"2"/"3"/"" maps to red/yellow/blue/null`
- `find returns the card for an exact pitch`
- `find throws naming context and card for an unknown name`
- `find throws when pitch is missing and the card has several pitches`
- `find without pitch works for a single-pitch card`
- `findAny without pitch returns a card for a multi-pitch name`
- `name lookup is case-insensitive`
- `resolveHero matches short name "Aurora" to "Aurora, Shooting Star"`
- `resolveHero prefers the adult hero when a young version also matches`
- `resolveHero throws on two non-young candidates`
- `resolveHero ignores non-hero cards with the same name`
- `imageUrl is null when no printing has an image`
- `heroShortName strips the subtitle`

## Acceptance

- All tests above pass; no test hits the network.
- Run `loadCardIndex()` once against the real dataset (a throwaway script is fine): confirm `image_url` is populated for the Viserai and Aurora hero cards, and how young/adult heroes appear (separate objects? `Young` in `types`?). Adjust rule (3) if the data differs, and record findings in `docs/SPEC.md` "Left to the builder".
- `npm run check` passes.
