# 12 Home page

## Goal

List all articles as cards, newest updated first. See `docs/SPEC.md` (Pages, Home).

## Files

- Modify `src/pages/index.astro`
- Create `src/components/ArticleCard.astro`

## Depends on

01 card-loader, 02 stats, 03 entries, 04 games.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/cards.ts
export function loadCardIndex(): Promise<CardIndex>;   // resolveHero(name, context): Card
// src/lib/games.ts
export function loadGames(slug: string): Promise<Game[]>;
// src/lib/stats.ts
export interface WinLoss { wins: number; losses: number; games: number; winRate: number | null }
export function computeStats(games: Game[]): Stats;
// src/lib/entries.ts
export function parseEntries(markdown: string, file: string): Entry[];
export function formatShortDate(iso: string): string;
export function lastUpdated(dates: string[]): string | null;
```

Produces:

- `ArticleCard.astro` props: `{ href: string; title: string; summary: string; heroImage: string | null; overall: WinLoss; lastUpdated: string | null }`.
- Card shows: hero portrait (name placeholder when `heroImage` is null), title linking to `href`, summary, record `14-6 (70%)` or `No games yet` when `overall.games === 0`, `updated 17 Dec 2026` (omit when null).
- `href` = `${import.meta.env.BASE_URL}articles/${slug}/`.
- Hero: `cards.resolveHero(article.data.hero, 'src/content/articles/<slug>/article.md')`.
- `lastUpdated` = latest date across the article's entries and games.
- Sort by `lastUpdated` descending; `null` last; ties by title.

## Tests

No unit tests (SPEC: no visual tests in v1).

## Acceptance

- `npm run build`; `dist/index.html` lists the Viserai article with portrait, record and updated date; link resolves under `/TomeOfLotus/`.
- `npm run check` passes.
