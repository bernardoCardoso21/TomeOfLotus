# 25 remarkJournal plugin

## Goal

A remark plugin that replaces each ```` ```deck <id> ```` fence with the version block and each ```` ```games ```` fence with its games table, using the journal model. Spec: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md` ("Rendering").

## Files

- Create `src/lib/remarkJournal.ts`, `tests/remarkJournal.test.ts`

Registering the plugin in `astro.config.mjs` is task 26. Do not edit `astro.config.mjs` or `package.json`.

## Depends on

23 journal, 24 journal-html.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/journal.ts
export function buildJournal(input: { file: string; markdown: string; deckFiles: Record<string, string> }, cards: CardIndex): Journal;
// Journal.blocks: ({ kind: 'deck'; sectionId; version } | { kind: 'games'; sectionId; sectionDate; games })[] in source order
// Journal.versions: DeckVersion[] (find by id)
// src/lib/deckFiles.ts
export interface DirFs { existsSync(p: string): boolean; readdirSync(p: string): string[]; readFileSync(p: string, encoding: 'utf8'): string }
export function readDeckFiles(articleDir: string, fs: DirFs): Record<string, string>;
// src/lib/journalHtml.ts
export function versionHtml(version: DeckVersion): string;
export function gamesTableHtml(games: JournalGame[], sectionDate: string): string;
```

Produces:

```ts
export interface RemarkJournalOptions { cards: CardIndex; fs: DirFs }
export function remarkJournal(options: RemarkJournalOptions): (tree: Root, file: VFile) => void;
```

- The plugin only acts on files under `src/content/articles/`, using the same `isArticle` path check as `remarkEntries.ts`. Other files pass through untouched.
- `articleDir` is the directory of `file.path` with `\` normalized to `/`. Build the journal with `buildJournal({ file: file.path, markdown: String(file.value), deckFiles: readDeckFiles(articleDir, options.fs) }, options.cards)`.
- Walk the whole tree in document order, at any depth, collecting `code` nodes with `lang` `deck` or `games`. Their count and kinds, in order, must match `journal.blocks`. Otherwise throw `${file.path}: deck and games blocks must start at the beginning of a line, not inside a list or quote`.
- Replace the i-th code node in place with `{ type: 'html', value: ... }`, using `versionHtml(version)` for deck and `gamesTableHtml(block.games, block.sectionDate)` for games.
- Plugin order in task 26 is `remarkCardMentions`, then `remarkJournal`, then `remarkEntries`. The plugin must not depend on headings having been rewritten.

## Steps

- [ ] Write `tests/remarkJournal.test.ts` with `createMarkdownProcessor({ remarkPlugins: [[remarkJournal, { cards, fs }]] })` from `@astrojs/markdown-remark`:
  - `cards` is `buildCardIndex` over `tests/fixtures/cards.json`.
  - `fs` is an in-memory `DirFs` holding `C:/site/src/content/articles/viserai/decks/v1.txt`, a fixture-card deck with a `Fabrary:` line.
  - `fileURL` is `file:///C:/site/src/content/articles/viserai/article.md`. Check how `file.path` looks for that URL on Windows and build the fake fs keys to match.

  Tests:
  - `deck fence becomes the version block`: the output contains `<section class="deck-version" id="deck-v1">` and no `<code class="language-deck"`
  - `games fence becomes a games table`
  - `blocks render where the fences sit`: the prose before and after keeps its order around the block
  - `indented fence fails naming the file`: a ```` ```games ```` fence indented inside a list item rejects with `/article\.md: deck and games blocks must start at the beginning of a line/`
  - `journal errors reject the render`: a deck block naming a missing `v3` rejects with `/v3\.txt not found/`
  - `files outside src/content/articles are untouched`: a ```` ```deck v1 ```` fence in `src/pages/about.md` stays a code block
- [ ] Run `npx vitest run tests/remarkJournal.test.ts`. It fails.
- [ ] Implement `src/lib/remarkJournal.ts`.
- [ ] Run the same command. All tests pass.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: remark plugin that renders deck and games blocks (25 remark-journal)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
