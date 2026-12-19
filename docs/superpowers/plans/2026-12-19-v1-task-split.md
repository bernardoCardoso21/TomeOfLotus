# v1 Task Split Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Write `brain/todos.md` and one plan file per v1 task in `brain/plans/`, so Noodle agents (step 4) can build v1 in parallel without colliding.

**Architecture:** Docs only, no product code. The shared interfaces below are the contract between tasks: each plan file copies the signatures it consumes and produces, because a Noodle agent reads only its own plan file plus `CLAUDE.md` and `docs/SPEC.md`.

**Tech Stack:** Markdown. Target code: Astro 6, TypeScript strict, Vitest, `yaml` npm package.

**Spec:** `docs/superpowers/specs/2026-12-18-task-split-design.md` (task table), `docs/SPEC.md` (product).

## Global Constraints

- Every plan file has the sections: Goal, Files, Depends on, Mode, Interfaces (Consumes / Produces), Tests, Acceptance.
- Acceptance for every task includes: `npm run check` passes.
- Mode `sequential` = task edits `package.json`, `astro.config.mjs` or `src/content.config.ts`; it runs alone.
- Bad content fails the build with a message starting with the file path (CLAUDE.md rule).
- Internal links use `import.meta.env.BASE_URL`.
- Format is provisional; step 4 may reshape it to Noodle's format.

## Changes to the approved design (my calls, flagged to author)

1. **Task 10 becomes "Journal remark plugin"**, not a component. Entries must render newest first with formatted headings, and `[[card]]` mentions must still work inside them. Reordering the markdown tree in a remark plugin keeps Astro's normal `render()` path, so both plugins compose. A component would need its own markdown renderer.
2. **Task 11 owns `astro.config.mjs`**: it registers the plugins from 06 and 10. That makes 06 and 10 parallel instead of both sequential. Task 11 becomes sequential.
3. **Task 04 adds the `yaml` package** (YAML 1.2 keeps `2026-12-17` a string, where js-yaml makes a Date). It is sequential.
4. **Hero resolution rule (task 01):** exact full-name match wins. Otherwise, match Hero cards whose name before the comma equals the given name (case-insensitive). If both a young and an adult version match, pick the adult one (types without `Young`). Two or more remaining candidates fail the build. The dataset docs don't say how young/adult heroes are stored, so task 01 verifies this against the real data.
5. **Missing files:** missing `deck.txt` or `games.yaml` fails the build naming the expected path. An empty `games.yaml` means zero games. An empty `deck.txt` means an empty deck.

## Shared interfaces (copied into plan files)

```ts
// src/lib/cards.ts (01)
export const DATASET_TAG = 'v8.2.0';
export type Pitch = 'red' | 'yellow' | 'blue';
export interface Card { name: string; pitch: Pitch | null; types: string[]; imageUrl: string | null }
export interface CardIndex {
  find(name: string, pitch: Pitch | undefined, context: string): Card;    // deck: unknown or ambiguous throws
  findAny(name: string, pitch: Pitch | undefined, context: string): Card; // mentions: missing pitch picks any
  resolveHero(name: string, context: string): Card;
}
export function buildCardIndex(raw: unknown[]): CardIndex;   // pure, tests use a fixture
export function loadCardIndex(): Promise<CardIndex>;         // fetch pinned JSON, cache .cache/cards-<tag>.json, memoized
export function heroShortName(card: Card): string;           // 'Aurora, Shooting Star' -> 'Aurora'
// errors: `${context}: unknown card "X"`, `${context}: "X" exists in several pitches, add (red|yellow|blue)`

// src/lib/stats.ts (02)
export interface Game { date: string; opponent: string; order: 'first' | 'second'; result: 'W' | 'L'; event?: string; note?: string }
export interface WinLoss { wins: number; losses: number; games: number; winRate: number | null } // whole %, null at 0 games
export interface OpponentRecord extends WinLoss { opponent: string }
export interface Stats { overall: WinLoss; first: WinLoss; second: WinLoss; byOpponent: OpponentRecord[] }
export function computeStats(games: Game[]): Stats;

// src/lib/entries.ts (03)
export interface Entry { id: string; date: string; subtitle: string | null; heading: string; body: string }
export function parseEntries(markdown: string, file: string): Entry[]; // newest first
export function formatLongDate(iso: string): string;   // 'Wednesday 17 December 2026'
export function formatShortDate(iso: string): string;  // '17 Dec 2026'
export function lastUpdated(dates: string[]): string | null;

// src/lib/games.ts (04)
export function parseGames(yamlText: string, file: string, cards: CardIndex): Game[];
export function loadGames(slug: string): Promise<Game[]>;

// src/lib/deck.ts (05)
export interface DeckLine { count: number; name: string; pitch?: Pitch }
export function parseDeckText(text: string): { main: DeckLine[]; sideboard: DeckLine[] };
export interface DeckEntry { count: number; card: Card }
export interface DeckSection { red: DeckEntry[]; yellow: DeckEntry[]; blue: DeckEntry[]; none: DeckEntry[]; count: number }
export interface Deck { hero: Card | null; equipment: DeckEntry[]; main: DeckSection; sideboard: DeckSection }
export function resolveDeck(lines: { main: DeckLine[]; sideboard: DeckLine[] }, cards: CardIndex, file: string): Deck;
export function loadDeck(slug: string): Promise<Deck>;

// src/lib/remarkCardMentions.ts (06)
export function remarkCardMentions(options?: { cards?: CardIndex }): (tree, file) => Promise<void>;

// src/lib/remarkEntries.ts (10)
export function remarkEntries(): (tree, file) => void;
```

Component props: `DeckList {deck: Deck}`, `GameLog {games: Game[]}`, `StatsHeader {stats: Stats; cards: CardIndex; context: string; fabrary?: string}`, `ArticleCard {href; title; summary; heroImage: string | null; overall: WinLoss; lastUpdated: string | null}`.

## Review Focus

1. Same opponent written with different case or full name (`aurora`, `Aurora, Shooting Star`) must count as one opponent: task 04 normalizes `opponent` to `heroShortName` of the resolved hero.
2. Card with `imageUrl: null`: components show the card name in a placeholder box, never a broken `<img>` (07, 09, 12, plus a 01 test that null passes through).
3. A `## ` heading that is not `YYYY-MM-DD[ | subtitle]`, an impossible date (`2026-02-30`), or text before the first entry fails the build naming the file (03 tests).
4. Two entries on the same date keep their file order and get distinct ids (`entry-2026-12-17`, `entry-2026-12-17-2`) (03 test).
5. WR% rounding half up: 1 win of 8 = 13%, 2 of 3 = 67% (02 tests).

---

### Task 1: Write `brain/todos.md`

**Files:** Create `brain/todos.md`

- [ ] **Step 1:** Write a `## v1` checklist with one line per task, in the form `- [ ] 01 card-loader · parallel · deps: none · [plan](plans/01-card-loader.md)`, for tasks 01–14 using the design doc's table, with modes updated per "Changes" above (sequential: 04, 11, 13; all others parallel).
- [ ] **Step 2:** Add `First Noodle run: 01, 02, 03.`
- [ ] **Step 3:** Add `## Backlog (v2)` with one line each: deck version history (in-since/out-since), charts, sideboard guides, search and tags, RSS.
- [ ] **Step 4:** Check: 14 v1 lines, every link path matches a file planned in Tasks 2–3.

### Task 2: Write plan files 01–06 (logic)

**Files:** Create `brain/plans/01-card-loader.md`, `02-stats.md`, `03-entries.md`, `04-games.md`, `05-deck-parser.md`, `06-card-mentions.md`

- [ ] **Step 1:** For each, fill Goal, Files, Depends on, Mode from the design table plus Changes above; Interfaces copied from Shared interfaces (Produces = own module, Consumes = signatures used from others).
- [ ] **Step 2:** Tests section lists named test cases with SPEC values: 01 pitch mapping `"1"/"2"/"3"/""` → red/yellow/blue/null, ambiguity, hero rule (point 4), null image; 02 totals, first/second, per-opponent order (games desc, then name), zero games, Review Focus 5; 03 Review Focus 3–4, newest-first, date formats; 04 bad order/result/date/hero each fail naming file and game index, empty file = `[]`, Review Focus 1; 05 counts with/without `x`, pitch suffix, ignored lines (`Name:`, `Hero:`, `Format:`, `Arena cards`, `Deck cards`, blank), case-insensitive `Sideboard`, unknown and ambiguous fail; 06 `[[Name]]` and `[[Name (red)]]` produce mention markup, unknown fails naming file.
- [ ] **Step 3:** 01 Acceptance adds: verify on the real dataset that `printings[].image_url` is populated for Viserai and Aurora heroes and how young/adult heroes appear; record findings in `docs/SPEC.md` "Left to the builder".
- [ ] **Step 4:** Check every signature in these files matches Shared interfaces exactly.

### Task 3: Write plan files 07–14 (components, pages, content)

**Files:** Create `brain/plans/07-deck-list.md`, `08-game-log.md`, `09-stats-header.md`, `10-journal-plugin.md`, `11-article-page.md`, `12-home-page.md`, `13-styling.md`, `14-launch-content.md`

- [ ] **Step 1:** Same sections as Task 2. Acceptance for components without unit tests: rendered output checked via `npm run build` on the Viserai placeholder plus the listed visible behavior from SPEC "Pages".
- [ ] **Step 2:** 10 (journal plugin): reorders entries newest first in the mdast, rewrites each heading to `formatLongDate` + subtitle with `id` from `Entry.id`, errors via `parseEntries`. Unit test on a small markdown string.
- [ ] **Step 3:** 11 (article page): registers `remarkCardMentions` and `remarkEntries` in `astro.config.mjs`, composes sections in SPEC order, contents links to `Entry.id`, `#game-log`, `#decklist`, "updated" from `lastUpdated`, frontmatter hero via `resolveHero(hero, 'src/content/articles/<slug>/article.md')`.
- [ ] **Step 4:** 12 (home page): sort by `lastUpdated` desc, articles with `null` last.
- [ ] **Step 5:** 13 (styling): dark, readable single prose column, wider card grid, mobile-friendly, mention hover preview and tap behavior styled; original look (SPEC anti-goal).
- [ ] **Step 6:** 14 (content): Viserai and Aurora folders with `article.md`, `games.yaml`, `deck.txt`; author's real data if supplied, else placeholders that pass validation.
- [ ] **Step 7:** Check dependencies in each file match `brain/todos.md`.

### Task 4: Update docs and commit (after author OKs commit)

**Files:** Modify `docs/DEVELOPMENT.md` (Step 3 section), `docs/superpowers/specs/2026-12-18-task-split-design.md`

- [ ] **Step 1:** Mark Step 3 done in DEVELOPMENT.md, pointing to `brain/todos.md`.
- [ ] **Step 2:** Apply "Changes to the approved design" 1–3 to the design doc's task table.
- [ ] **Step 3:** Run `npm run check`; expect pass (docs only, nothing should change).
- [ ] **Step 4:** Commit: `docs: split v1 into Noodle tasks` with design doc, plan, `brain/`.
