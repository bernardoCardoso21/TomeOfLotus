# Sections and Deck Versions Implementation Plan

> **For agentic workers:** Executed through Noodle. Each task is one item in `brain/todos.md` (ids 20-28) with its full plan file in `brain/plans/`. An agent reads only its own plan file plus `CLAUDE.md`, so each plan file repeats the interfaces it consumes and produces. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Articles become one page of collapsible dated sections. Deck versions (`decks/<id>.txt`) and game tables are placed inside sections through fenced blocks, and records are computed per version.

**Architecture:** A pure `src/lib/journal.ts` turns an article's markdown and its deck files into a `Journal` model: versions, games, and blocks in source order. A new remark plugin, `remarkJournal`, builds the same model and replaces each ```` ```deck ```` / ```` ```games ```` fence with HTML from `src/lib/journalHtml.ts`. `remarkEntries` wraps sections in `<details>`. Pages use the model only for the updated date and the home-page record. The old `deck.txt` / `games.yaml` path and its components are deleted.

**Tech Stack:** Astro 6, TypeScript strict, Vitest, `yaml`, `@astrojs/markdown-remark` (tests).

**Spec:** `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md`

## Global Constraints

- Every task's acceptance includes `npm run check` passing.
- `sequential` mode means the task edits `package.json`, `astro.config.mjs` or `src/content.config.ts`. Only task 26 is sequential.
- Bad content fails the build with a message that starts with the file path. Nothing is skipped silently.
- Remark plugins must not do dynamic `import()` at render time. Async or fs dependencies are passed in as plugin options from `astro.config.mjs` (`brain/astro-markdown-pipeline.md`).
- `@types/node` is not installed. Any fs access is typed locally, as `cards.ts` does.
- Internal links use `import.meta.env.BASE_URL`.
- Version id is the deck file stem and must match `/^[a-z0-9-]+$/`.
- FaBrary link: the first match of `/https:\/\/(?:www\.)?fabrary\.net\/decks\/[A-Za-z0-9_-]+/` in the deck file. It is required.
- Deck and games fences must start at column 0, outside lists and quotes.
- No new npm dependencies.

## Decisions taken in this plan (the spec left them to the builder)

1. **Rendering path:** the remark pipeline emits HTML strings (spec option 1). `journalHtml.ts` reproduces today's `CardImage` / `DeckList` markup, so existing card CSS keeps working. The Astro components `CardImage`, `DeckList`, `GameLog` and `StatsHeader` are deleted.
2. **One parser for both sides.** `buildJournal` scans the markdown text. The plugin builds the same journal, then checks that the code nodes it finds in the tree line up one-to-one with `journal.blocks`. A mismatch (for example an indented fence) fails the build.
3. **Deck files are read through an injected `DirFs`.** `astro.config.mjs` passes `node:fs`. Pages use `loadDeckFiles(slug)`, which imports `node:fs` dynamically, as `loadDeck` does today.
4. **`games.yaml` / `deck.txt` loaders are deleted** in task 26 once nothing calls them. The content moves in task 27.
5. **Backlog item 15** (deck version history) is narrowed to "in/out change lists between versions". Version history itself ships here.

## Shared interfaces

```ts
// src/lib/deck.ts (20, additions)
export function fabraryUrl(text: string, file: string): string;
export function deckName(text: string): string | null;

// src/lib/games.ts (21, addition)
export interface BlockGame extends Game { deck?: string }
export function parseGameBlock(yamlText: string, context: string, cards: CardIndex, sectionDate: string): BlockGame[];

// src/lib/deckFiles.ts (23)
export interface DirFs { existsSync(p: string): boolean; readdirSync(p: string): string[]; readFileSync(p: string, encoding: 'utf8'): string }
export function readDeckFiles(articleDir: string, fs: DirFs): Record<string, string>;
export function loadDeckFiles(slug: string): Promise<Record<string, string>>;

// src/lib/journal.ts (23)
export interface JournalGame extends Game { deck: string }
export interface DeckVersion { id: string; name: string; fabrary: string; file: string; deck: Deck; sectionId: string; games: JournalGame[]; stats: Stats }
export type JournalBlock =
  | { kind: 'deck'; sectionId: string; version: string }
  | { kind: 'games'; sectionId: string; sectionDate: string; games: JournalGame[] };
export interface Journal { versions: DeckVersion[]; games: JournalGame[]; blocks: JournalBlock[]; updated: string | null }
export interface JournalInput { file: string; markdown: string; deckFiles: Record<string, string> }
export function buildJournal(input: JournalInput, cards: CardIndex): Journal;

// src/lib/journalHtml.ts (24)
export function versionHtml(version: DeckVersion): string;
export function gamesTableHtml(games: JournalGame[], sectionDate: string): string;

// src/lib/remarkJournal.ts (25)
export interface RemarkJournalOptions { cards: CardIndex; fs: DirFs }
export function remarkJournal(options: RemarkJournalOptions): (tree: Root, file: VFile) => void;
```

## Review Focus

1. **A deck or games fence indented inside a list item or blockquote.** The text scanner doesn't see it, but the tree does. Expect a build failure that tells the author to un-indent it, not a silently missing table. Test: task 25, `indented fence fails naming the file`.
2. **Two sections on the same date, with the version introduced in the second.** Games in the first must not count toward it: they go to the earlier version, or fail if there is none. Test: task 23, `same-date sections attribute in file order`.
3. **CRLF line endings** (the author is on Windows) in `article.md` and deck files. Fences, headings and the FaBrary URL must still be found. Tests: task 23, `CRLF article parses the same as LF`; task 20, `finds the URL in CRLF text`.
4. **Author text containing HTML** (`note: "<script>"`, a deck `Name:` with `&`). It must render escaped. Test: task 24, `escapes names, notes and events`.
5. **A game whose `date` differs from its section.** The table shows a date column, and `updated` takes the later date. Tests: task 23, `updated is the newest section or game date`; task 24, `date column appears only when a date differs from the section`.

## Tasks

| Id | Task | Mode | Deps | Plan |
|---|---|---|---|---|
| 20 | Deck metadata: `fabraryUrl`, `deckName` | parallel | none | `brain/plans/20-deck-meta.md` |
| 21 | Game blocks: `parseGameBlock` | parallel | none | `brain/plans/21-game-blocks.md` |
| 22 | Collapsible sections in `remarkEntries` | parallel | none | `brain/plans/22-collapsible-sections.md` |
| 23 | Journal model + deck file reading | parallel | 20, 21 | `brain/plans/23-journal.md` |
| 24 | Journal HTML: version block, games table | parallel | 23 | `brain/plans/24-journal-html.md` |
| 25 | `remarkJournal` plugin | parallel | 23, 24 | `brain/plans/25-remark-journal.md` |
| 26 | Wire pages and config, delete the legacy path | sequential | 22, 25 | `brain/plans/26-journal-page.md` |
| 27 | Migrate Viserai/Aurora content, update SPEC and CLAUDE.md | parallel | 26 | `brain/plans/27-journal-content.md` |
| 28 | Styling for sections, version blocks, games tables | parallel | 27 | `brain/plans/28-journal-styling.md` |

First Noodle run: 20, 21, 22.
