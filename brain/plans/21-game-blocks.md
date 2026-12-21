# 21 Game blocks

## Goal

Parse the YAML inside a ```` ```games ```` fence in an article section. Games may omit `date` (it defaults to the section date) and may name a deck version with `deck`. Spec: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md` ("Games in a section").

## Files

- Modify `src/lib/games.ts` (add exports; keep `parseGames` and `loadGames` working, because task 26 deletes them)
- Modify `tests/games.test.ts`

## Depends on

none

## Mode

parallel

## Interfaces

Consumes (existing):

```ts
// src/lib/stats.ts
export interface Game { date: string; opponent: string; order: 'first' | 'second'; result: 'W' | 'L'; event?: string; note?: string }
// src/lib/cards.ts
export interface CardIndex { resolveHero(name: string, context: string): Card; /* ... */ }
export function heroShortName(card: Card): string;
```

Produces:

```ts
// src/lib/games.ts
export interface BlockGame extends Game { deck?: string }
export function parseGameBlock(yamlText: string, context: string, cards: CardIndex, sectionDate: string): BlockGame[];
```

- Allowed keys: `date`, `opponent`, `order`, `result`, `event`, `note`, `deck`. Any other key fails.
- `date` is optional. If present, it must be a real `YYYY-MM-DD` date. If absent, it is `sectionDate`.
- `deck`, if present, must be a string matching `/^[a-z0-9-]+$/`. Otherwise it fails with `deck must be a version id like "v2"`. The parser does not check that the version exists; the journal (task 23) does.
- `opponent`, `order`, `result`, `event` and `note` follow exactly the rules of today's `parseGame`, including normalizing `opponent` through `heroShortName(cards.resolveHero(...))`.
- Error prefix: `${context}: game ${i + 1}: ...`. Invalid YAML: `${context}: invalid YAML: ...`. Not a list: `${context}: expected a list of games`. Empty or null YAML gives `[]`.
- Share the field validation with `parseGame` instead of copying it.
- The returned objects have no `deck` key when the YAML has none, so `toEqual` works without `undefined` keys.

## Steps

- [ ] Write tests in `tests/games.test.ts`, in a new `describe('parseGameBlock')`. Use context `'src/content/articles/viserai/article.md: section "## 2026-12-02 | First Armory"'` and sectionDate `'2026-12-02'`:
  - `date defaults to the section date`: `- { opponent: Kano, order: first, result: W }` gives `[{ date: '2026-12-02', opponent: 'Kano', order: 'first', result: 'W' }]`
  - `explicit date wins`: `date: 2026-12-03` gives `date: '2026-12-03'`
  - `deck key is kept`: `deck: v2` gives `deck: 'v2'`
  - `deck must be a version id`: `deck: "V 2"` throws `/game 1: deck must be a version id/`
  - `unknown key fails naming context and game number`: `foo: 1` throws matching `/^src\/content\/articles\/viserai\/article\.md: section .*: game 1: unknown key "foo"/`
  - `empty block returns []`
  - `bad result fails`: `result: D` throws `/game 1: result must be "W" or "L"/`
- [ ] Run `npx vitest run tests/games.test.ts`. The new tests fail.
- [ ] Implement `parseGameBlock`, refactoring `parseGame` so both share validation.
- [ ] Run `npx vitest run tests/games.test.ts`. All tests pass, old ones included.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: parse games blocks inside article sections (21 game-blocks)`

## Acceptance

- The tests above pass, and the existing `parseGames` tests still pass.
- `npm run check` passes.
