# 47 Card printing

## Goal

Cards show their plain English printing, earliest set first, instead of the first live image (which picks history packs, promos, alt arts). Spec: `docs/superpowers/specs/2026-12-24-journal-page-redesign-design.md` ("Card printing").

## Files

- Modify `src/lib/cards.ts` (`RawCard`, `toCard`, `buildCardIndex`, `loadCardIndex`; add `loadSetReleases`)
- Test `tests/cards.test.ts`

## Depends on

None.

## Mode

parallel

## Interfaces

Produces:

```ts
export type ReleaseDates = Record<string, string>; // '<set_id>|<edition>' -> ISO date
export function buildCardIndex(raw: unknown[], releases?: ReleaseDates): CardIndex; // releases defaults to {}
export function loadSetReleases(): Promise<ReleaseDates>;
```

`loadCardIndex()` keeps its signature and builds with both loads. `/new/` calls `buildCardIndex(compact)` with no printings; that stays valid (`imageUrl` null).

Dataset facts (pinned `DATASET_TAG`):
- Printing fields used: `set_id`, `edition` (`A`, `U`, `N`, …), `foiling` (`S` standard, `R`, `C`, `G`), `rarity` (`P` promo), `art_variations` (string array), `image_url`.
- `https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards/${DATASET_TAG}/json/english/set.json`: array of `{ id, printings: [{ edition, initial_release_date }] }`. Example: `WTR|A` → `2019-10-11T00:00:00.000Z`, `WTR|U` → `2020-11-06…`, `1HP|N` → `2022-05-06…`.
- Non-English image file names start with a language prefix: `ZH_`, `JA_`, `MI_` (e.g. `ZH_FAB331-RF.webp`).

## Steps

- [ ] Write failing tests in `tests/cards.test.ts`, each building an index from one raw card with several printings (`p(set, edition, extra)` helper) and asserting `find(...).imageUrl`:
  - `picks the earliest plain printing`: printings `1HP|N` (`1HP371.webp`), `WTR|A` (`WTR167.webp`), `WTR|U` (`U-WTR167.webp`) with releases `{ '1HP|N': '2022-05-06', 'WTR|A': '2019-10-11', 'WTR|U': '2020-11-06' }` → ends with `WTR167.webp`.
  - `skips foil, promo, alt-art and non-English printings`: earliest-dated printings are `foiling: 'R'`, `rarity: 'P'`, `art_variations: ['AA']`, and `ZH_X.webp`; a later plain one wins.
  - `falls back to the first live image when no printing is plain`: only a foil and a promo → the first live one.
  - `undated printings sort after dated ones`: a plain printing with no release entry listed first, a dated plain one second → the dated one.
  - The existing dead-CloudFront test still passes (dead hosts are never chosen, in either path).
- [ ] Run `npx vitest run tests/cards.test.ts`. The new tests fail.
- [ ] Implement in `toCard(raw, releases)`: live images only; among plain printings (Decision 2 in the overview: `foiling === 'S'`, `rarity !== 'P'`, empty `art_variations`, file name not `/^[A-Z]{2}_/`) pick the smallest release date, undated last, ties keep dataset order; none plain → first live image.
- [ ] Implement `loadSetReleases()` like `loadDataset()`: read `.cache/sets-${DATASET_TAG}.json`, else fetch the set URL, write the cache, and return the map built from every `printings[]` entry.
- [ ] `loadCardIndex()` builds with `Promise.all([loadDataset(), loadSetReleases()])`.
- [ ] Run `npx vitest run tests/cards.test.ts`. All pass.
- [ ] Run `npm run check`. It passes; spot-check in `dist/` that Viserai's page images are plain printings.
- [ ] Commit: `feat: show plain card printings (47 card-printing)`

## Acceptance

- The four tests above pass; `npm run check` passes.
- `.cache/sets-*.json` is not committed (`.cache/` is already ignored).
