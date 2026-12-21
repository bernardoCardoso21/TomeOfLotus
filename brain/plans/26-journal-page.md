# 26 Journal page wiring

## Goal

Register `remarkJournal`, and switch the article page and the home page to the journal model:
- The article page loses the record header, the contents nav, and the bottom game log and decklist.
- The home page record sums all games across all versions.

Then delete the old `deck.txt` / `games.yaml` code path. Spec: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md` ("Rendering").

## Files

- Modify `astro.config.mjs`
- Modify `src/pages/articles/[slug]/index.astro`, `src/pages/index.astro`
- Modify `src/lib/articleSchema.ts`, `tests/articleSchema.test.ts` (drop `fabrary`)
- Modify `src/lib/games.ts`, `tests/games.test.ts` (delete `parseGames`, `loadGames` and their tests; keep `parseGameBlock`)
- Modify `src/lib/deck.ts` (delete `loadDeck`)
- Delete `src/components/StatsHeader.astro`, `GameLog.astro`, `DeckList.astro`, `CardImage.astro`

Do not touch the content folders (task 27) or `global.css` (task 28).

## Depends on

22 collapsible-sections, 25 remark-journal.

## Mode

sequential (edits `astro.config.mjs`)

## Interfaces

Consumes:

```ts
// src/lib/remarkJournal.ts
export function remarkJournal(options: { cards: CardIndex; fs: DirFs }): (tree: Root, file: VFile) => void;
// src/lib/journal.ts
export function buildJournal(input: { file: string; markdown: string; deckFiles: Record<string, string> }, cards: CardIndex): Journal; // Journal.games, Journal.updated
// src/lib/deckFiles.ts
export function loadDeckFiles(slug: string): Promise<Record<string, string>>;
// src/lib/stats.ts
export function computeStats(games: Game[]): Stats;
```

Produces: the finished pages.

- `astro.config.mjs`: `import * as fs from 'node:fs';` and `remarkPlugins: [[remarkCardMentions, { cards }], [remarkJournal, { cards, fs }], remarkEntries]`.
- Article page, top to bottom: hero portrait, title, `updated <formatShortDate(journal.updated)>` (omitted when null), then `<Content />`. The journal is built from `{ file: \`${dir}/article.md\`, markdown: article.body ?? '', deckFiles: await loadDeckFiles(slug) }`. Keep the `article.rendered` guard.
- Home page: `overall = computeStats(journal.games).overall`, `lastUpdated = journal.updated`. `ArticleCard` is unchanged.
- `articleSchema`: remove `fabrary`. Zod strips unknown keys, so the current frontmatter still parses until task 27 removes the field.
- Delete anything left unused. `grep` for `loadGames|parseGames|loadDeck|StatsHeader|GameLog|DeckList|CardImage` must find nothing in `src/` or `tests/`.

## Steps

- [ ] Make the edits and deletions above.
- [ ] Run `rm -rf node_modules/.astro .astro` (the cached render goes stale when plugins change).
- [ ] Run `npm run check`. It passes. The current content has no deck or games blocks, so articles render sections only.
- [ ] Temporary end-to-end check, reverted before commit:
  - Copy `src/content/articles/viserai/deck.txt` to `src/content/articles/viserai/decks/v1.txt` and add `Fabrary: https://fabrary.net/decks/TEST`.
  - Add ```` ```deck v1 ```` (with its closing fence) and a two-game ```` ```games ```` block to the 2026-12-02 section.
  - Run `npm run build`. `dist/articles/viserai/index.html` contains `id="deck-v1"`, `View on FaBrary`, `games-table`, and `<details class="entry" open>` exactly once. It has no `id="stats"`, `id="game-log"`, `id="decklist"` or `class="contents"`.
  - Delete `decks/v1.txt`: the build fails naming `v1.txt not found`.
  - Revert the content changes.
- [ ] Run `npm run check` again. It passes.
- [ ] Commit: `feat: wire journal into pages, drop stats header and bottom log (26 journal-page)`

## Acceptance

- The end-to-end check above behaved as described.
- `npm run check` passes.
