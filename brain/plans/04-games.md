# 04 Games log

## Goal

Load and validate each article's `games.yaml` into `Game[]`, failing the build on bad entries. See `docs/SPEC.md` (`games.yaml`).

## Files

- Modify `package.json`, `package-lock.json`: add the `yaml` package (`npm install yaml`)
- Create `src/lib/games.ts`
- Create `tests/games.test.ts`

## Depends on

01 card-loader.

## Mode

sequential (edits `package.json`)

## Interfaces

Consumes:

```ts
// src/lib/cards.ts
export interface Card { name: string; pitch: Pitch | null; types: string[]; imageUrl: string | null }
export interface CardIndex { resolveHero(name: string, context: string): Card; /* ... */ }
export function loadCardIndex(): Promise<CardIndex>;
export function heroShortName(card: Card): string;
// src/lib/stats.ts
export interface Game { date: string; opponent: string; order: 'first' | 'second'; result: 'W' | 'L'; event?: string; note?: string }
```

Produces:

```ts
export function parseGames(yamlText: string, file: string, cards: CardIndex): Game[];
export function loadGames(slug: string): Promise<Game[]>;
```

- Use the `yaml` package (YAML 1.2 core schema keeps `2026-12-17` a string; js-yaml would make a Date).
- Empty file or a document that parses to `null` returns `[]`. Anything other than a list fails.
- Per game, fail with `${file}: game ${n}: ...` (n is 1-based) for: missing or impossible `date` (must be `YYYY-MM-DD` and a real calendar date); `order` not `first` or `second`; `result` not `W` or `L`; unknown or ambiguous `opponent` (from `cards.resolveHero(opponent, `${file}: game ${n}`)`); `event` or `note` present but not a string; unknown keys.
- Normalize `opponent` to `heroShortName(resolvedHero)`, so `aurora` and `Aurora, Shooting Star` both become `Aurora`.
- Keep file order in the returned array.
- `loadGames(slug)` reads `src/content/articles/${slug}/games.yaml` relative to the project root. A missing file fails with `src/content/articles/${slug}/games.yaml: file not found` (adding an article means adding all three files). Uses `loadCardIndex()`.

## Tests (`tests/games.test.ts`, with a small `CardIndex` built from the 01 fixture or a stub)

- `parses a valid game with all fields`
- `event and note are optional`
- `empty text returns []`
- `opponent "aurora" and "Aurora, Shooting Star" both normalize to "Aurora"`
- `bad order fails naming file and game number`
- `bad result fails naming file and game number`
- `impossible date 2026-02-30 fails`
- `unknown opponent fails naming file and game number`
- `a non-list document fails naming the file`

## Acceptance

- Tests above pass.
- `npm run check` passes.
