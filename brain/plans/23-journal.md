# 23 Journal model

## Goal

A pure function that turns an article's markdown and its `decks/*.txt` files into one model:
- every deck version, with its games and record
- every game, attributed to a version
- the deck and games fences in source order, for the remark plugin to render
- the updated date

It also adds a small helper that reads an article's deck files. Spec: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md` ("Content model").

## Files

- Create `src/lib/journal.ts`, `tests/journal.test.ts`
- Create `src/lib/deckFiles.ts`, `tests/deckFiles.test.ts`

## Depends on

20 deck-meta, 21 game-blocks.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/entries.ts
export function parseEntries(markdown: string, file: string): Entry[];   // validates "## YYYY-MM-DD[ | name]" headings; throws naming the file
export function lastUpdated(dates: string[]): string | null;
// src/lib/deck.ts
export function parseDeckText(text: string): { main: DeckLine[]; sideboard: DeckLine[] };
export function resolveDeck(lines: { main: DeckLine[]; sideboard: DeckLine[] }, cards: CardIndex, file: string): Deck;
export function fabraryUrl(text: string, file: string): string;
export function deckName(text: string): string | null;
// src/lib/games.ts
export interface BlockGame extends Game { deck?: string }
export function parseGameBlock(yamlText: string, context: string, cards: CardIndex, sectionDate: string): BlockGame[];
// src/lib/stats.ts
export function computeStats(games: Game[]): Stats;
```

Produces:

```ts
// src/lib/deckFiles.ts
export interface DirFs { existsSync(p: string): boolean; readdirSync(p: string): string[]; readFileSync(p: string, encoding: 'utf8'): string }
export function readDeckFiles(articleDir: string, fs: DirFs): Record<string, string>;
export function loadDeckFiles(slug: string): Promise<Record<string, string>>;

// src/lib/journal.ts
export interface JournalGame extends Game { deck: string }
export interface DeckVersion {
  id: string;          // file stem, e.g. 'v2'
  name: string;        // deckName(text) ?? id
  fabrary: string;     // fabraryUrl(text, file)
  file: string;        // `${articleDir}/decks/${id}.txt`
  deck: Deck;
  sectionId: string;   // id of the section that introduces it, e.g. 'entry-2026-12-09'
  games: JournalGame[];
  stats: Stats;        // computeStats(games)
}
export type JournalBlock =
  | { kind: 'deck'; sectionId: string; version: string }
  | { kind: 'games'; sectionId: string; sectionDate: string; games: JournalGame[] };
export interface Journal {
  versions: DeckVersion[];   // chronological introduction order
  games: JournalGame[];      // chronological: section order, then source order
  blocks: JournalBlock[];    // source order in article.md
  updated: string | null;    // lastUpdated over all section dates and game dates
}
export interface JournalInput { file: string; markdown: string; deckFiles: Record<string, string> }
export function buildJournal(input: JournalInput, cards: CardIndex): Journal;
```

### `readDeckFiles` / `loadDeckFiles`

- Return `{}` when `${articleDir}/decks` does not exist. Otherwise return `{ 'v1.txt': text, ... }` for every entry ending in `.txt`, keyed by file name. Ignore other files.
- `loadDeckFiles(slug)` uses `articleDir = src/content/articles/${slug}` and gets `node:fs` through a dynamic import typed locally, the same pattern as `loadFs` in `deck.ts`.

### `buildJournal` rules

- `articleDir` is `input.file` without the trailing `/article.md`.
- Call `parseEntries(markdown, file)` first so heading errors keep their current messages. Then scan the lines (split on `/\r?\n/`) in source order:
  - A line matching `/^##\s/` starts a section. Ids are computed as `parseEntries` does: `entry-<date>`, then `entry-<date>-2` and so on for repeats, counted in source order. Error context for a section is `${file}: section "<raw heading line>"`.
  - A line matching `/^```(deck|games)(?:[ \t]+(.*?))?\s*$/` opens a journal fence, which closes at the next line matching `/^```\s*$/`. An unclosed fence throws `${file}: section "...": unclosed ${kind} block`.
  - Any other line starting with ```` ``` ```` or `~~~` opens an ordinary code fence. Skip its contents until the matching closing fence, so a `` ```games `` line shown inside another code block is not treated as a fence.
  - A deck fence needs an id (the info text after `deck`) and an empty body. Otherwise:
    - no id: `deck block needs a version id, e.g. "```deck v2"`
    - non-empty body: `deck block "v2" must be empty; the list goes in decks/v2.txt`
  - A games fence body goes to `parseGameBlock(body, sectionContext, cards, sectionDate)`.
- Deck files:
  - Each key's stem must match `/^[a-z0-9-]+$/`. Otherwise throw `${articleDir}/decks/${name}: file name must use only a-z, 0-9 and -`.
  - A version is built with `resolveDeck(parseDeckText(text), cards, versionFile)` and `fabraryUrl(text, versionFile)`.
  - A deck fence naming a missing file throws `${file}: section "...": deck block "v3": ${articleDir}/decks/v3.txt not found`.
  - A version introduced twice throws `${file}: section "...": version "v2" is already introduced in section "..."`.
  - A deck file no fence introduces throws `${articleDir}/decks/v3.txt: no section introduces this version; add a "```deck v3" block`.
- Attribution:
  - Visit sections in chronological order: date ascending, same date in source order. Within a section, visit fences in source order.
  - A deck fence makes that version current.
  - A game with `deck` goes to that version. An unknown id throws `${sectionContext}: game N: unknown deck version "v9"`.
  - A game without `deck` goes to the current version. With no current version it throws `${sectionContext}: game N: no deck version introduced yet; add a deck block or a "deck:" key`.
  - Game numbers N count within their block, matching `parseGameBlock`.
- `blocks` keeps source order, regardless of the chronological visit.

## Steps

- [ ] Write `tests/deckFiles.test.ts` against an in-memory fake `DirFs`:
  - `returns {} when decks/ is missing`
  - `reads only .txt files keyed by file name`
- [ ] Write `tests/journal.test.ts`. Use `buildCardIndex` over `tests/fixtures/cards.json`. Deck texts use fixture cards (`1x Viserai, Rune Blood`, `1x Nebula Blade`, `3x Snatch (red)`, `2x Sink Below`) plus a `Fabrary: https://fabrary.net/decks/AAA` line. File `src/content/articles/viserai/article.md`. Tests:
  - `builds a version introduced in a section`: one section with ```` ```deck v1 ```` and a games block of two games. Expect `versions[0]` to have id `v1`, `sectionId` `entry-2026-12-02`, fabrary URL, `stats.overall` 1-1, and both games to have `deck: 'v1'`.
  - `name falls back to the id without a Name: line`
  - `games go to the latest version introduced before them`: v1 on 12-02, v2 on 12-09, games on 12-02 and 12-16, written in the file newest first. Expect deck ids `v1` and `v2`.
  - `same-date sections attribute in file order`: two `## 2026-12-09` sections, with games in the first and v2 introduced in the second (v1 introduced earlier). Expect the first section's games to be `v1`.
  - `a marker earlier in the same section counts`
  - `deck key overrides attribution`
  - `blocks are in source order` (kinds, sectionIds and version ids)
  - `updated is the newest section or game date`: a game `date: 2026-12-20` in a 12-19 section gives `'2026-12-20'`
  - `CRLF article parses the same as LF`
  - `code fences of other languages are skipped`: a ```` ```text ```` block containing a ```` ```games ```` line is ignored
  - Error tests, each asserting the message starts with the file path given above:
    - `game before any version fails`
    - `unknown deck key fails`
    - `deck block naming a missing file fails`
    - `version introduced twice fails`
    - `unused deck file fails naming the deck file`
    - `bad deck file name fails`
    - `non-empty deck block fails`
    - `deck block without id fails`
    - `unclosed block fails`
    - `deck file without FaBrary link fails naming the deck file`
- [ ] Run `npx vitest run tests/journal.test.ts tests/deckFiles.test.ts`. They fail.
- [ ] Implement `src/lib/deckFiles.ts` and `src/lib/journal.ts`.
- [ ] Run the same command. All tests pass.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: journal model for deck versions and games (23 journal)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
