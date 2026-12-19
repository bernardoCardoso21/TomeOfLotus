# 11 Article page wiring

## Goal

Assemble the article page in the order `docs/SPEC.md` "Pages" shows, and register both remark plugins.

## Files

- Modify `astro.config.mjs`: add `markdown: { remarkPlugins: [remarkCardMentions, remarkEntries] }` (import from `./src/lib/...`)
- Modify `src/pages/articles/[slug]/index.astro`

## Depends on

06 card-mentions, 07 deck-list, 08 game-log, 09 stats-header, 10 journal-plugin.

## Mode

sequential (edits `astro.config.mjs`)

## Interfaces

Consumes:

```ts
// src/lib/cards.ts
export function loadCardIndex(): Promise<CardIndex>;   // resolveHero(name, context): Card
// src/lib/games.ts
export function loadGames(slug: string): Promise<Game[]>;
// src/lib/deck.ts
export function loadDeck(slug: string): Promise<Deck>;
// src/lib/stats.ts
export function computeStats(games: Game[]): Stats;
// src/lib/entries.ts
export function parseEntries(markdown: string, file: string): Entry[];
export function formatShortDate(iso: string): string;
export function lastUpdated(dates: string[]): string | null;
// src/lib/remarkCardMentions.ts, src/lib/remarkEntries.ts: the plugins
// components: StatsHeader {stats, cards, context, fabrary?}, GameLog {games}, DeckList {deck}, CardImage {card, count?}
```

Produces: the finished article page.

Page, top to bottom:

1. Hero portrait (`cards.resolveHero(article.data.hero, 'src/content/articles/<slug>/article.md').imageUrl`), title, `updated 17 Dec 2026` from `lastUpdated([...entries.map(e => e.date), ...games.map(g => g.date)])` (omit when null).
2. `<StatsHeader>` with `context` = `src/content/articles/<slug>/games.yaml`.
3. Contents: links to each entry (`#${entry.id}`, label = short date + subtitle), then `Game log` (`#game-log`) and `Decklist` (`#decklist`). Same-page anchors only; no base path needed.
4. `<Content />` (entries, already ordered by the plugin).
5. `<GameLog>`.
6. `<DeckList>`.

- `entries` come from `parseEntries(article.body, 'src/content/articles/<slug>/article.md')`.
- Any internal link to other pages uses `import.meta.env.BASE_URL`.

## Tests

No new unit tests. The build is the test: it renders the Viserai article end to end.

## Acceptance

- `npm run build` renders `/TomeOfLotus/articles/viserai/` with all six parts; open `dist/articles/viserai/index.html` and confirm order, ids and the `[[card]]` markup (add one `[[...]]` to the placeholder entry if none exists, with a card that exists).
- Temporarily put an unknown `[[Not A Card]]` in the placeholder entry: build fails naming `article.md`. Revert.
- `npm run check` passes.
