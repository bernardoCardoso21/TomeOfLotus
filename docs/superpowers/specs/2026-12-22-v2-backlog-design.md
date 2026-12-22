# v2 backlog: design

Date: 2026-12-22

Covers backlog items 15 (in/out changes), 16 (charts), 17 (sideboard guides), 18 (search and tags) and 19 (RSS). Builds on [the sections design](2026-12-21-sections-and-deck-versions-design.md) and supersedes the matching non-goals in `docs/SPEC.md`.

## Intent

The journal works: dated sections, deck versions, in-section games. The author keeps writing articles and wants the site to grow features alongside, built by Noodle from small plan files. These five features make an article easier to follow as the deck changes (changes, charts, sideboard guides) and make sections findable across articles (tags, search, RSS).

## Goals

- Each deck version shows what changed from the version before it.
- Each version's collapsed details shows charts of its record.
- The author can write a per-matchup sideboard guide where the reasoning is, and it is validated against the deck.
- Sections can be tagged; readers can browse by tag, search section text, and subscribe to new sections.
- Adding content never needs code changes. Bad content fails the build naming the file.

## Non-goals

- Picking which version to diff against, or diffs between arbitrary versions.
- Whole-article stats pages or charts outside version blocks.
- Tags on articles; search ranking, fuzzy matching or typo tolerance.
- Any third-party search or hosted service.

## Anti-goals

- Client JavaScript anywhere except the search page.
- New runtime dependencies (keeps every task parallel-safe and the build simple).
- Silent skipping of unknown tags, cards, heroes or versions.

## Approaches

| Decision | Options considered | Chosen |
|---|---|---|
| Diff base (15) | Previous version; previous with `from` override; any pair via dropdown (needs JS) | **Previous version** in chronological order (author) |
| Chart placement (16) | Inside version blocks; separate article stats page; both | **Inside version blocks** (author) |
| Sideboard source (17) | ```` ```sideboard ```` block in a section; `decks/<v>.sideboard.yaml`; one article-level guide | **Block in a section** (author) |
| Search/tag/RSS unit (18, 19) | Sections; articles; sections with RSS only | **Sections** (author) |
| Search mechanism (18) | Hand-rolled JSON index + small script; Pagefind; tags only | **Hand-rolled index** (author) |
| Charts rendering (16) | Build-time SVG; chart library with client JS | Build-time SVG (builder's call: follows the no-JS anti-goal) |
| RSS generation (19) | `@astrojs/rss`; hand-written XML endpoint | Hand-written (builder's call: no new dependency, ~40 lines, testable) |

## 15 In/out changes

- Versions are ordered as `buildJournal` already orders them (chronological by introducing section). Each version except the first is diffed against the one before it.
- A card is identified by name and pitch. For each card, compare counts across hero + equipment + main deck together ("deck"), and separately across the sideboard.
- Rendered in the version block, between the FaBrary link and the collapsed details, only for non-first versions:

```
Changes from <previous name>: +2 Snatch (red), +1 Nullrune Hood · −3 Sink Below (red)
Sideboard: +1 Arcanic Crackle (red) · −2 Fate Foreseen (red)
```

  Ins first, then outs, each sorted by card name then pitch (red, yellow, blue, none). The sideboard line is omitted when the sideboard did not change. A version identical to the previous shows `No changes from <previous name>`.
- Module: `src/lib/deckDiff.ts` (`diffDecks(prev: Deck, next: Deck)`), wired into `versionHtml` via a new `previous` field on `DeckVersion` (or an argument; builder's call).

## 16 Charts

- Inside `<details class="deck-version__list">`, above the opponent list:
  - **Win rate over time:** cumulative win rate after each game, in the order of `version.games` (chronological section order, then source order), x = game number, y = 0-100%, with a dashed 50% reference line. Shown only when the version has 3 or more games.
  - **Per opponent:** one horizontal bar per opponent, wins and losses stacked, same order as `stats.byOpponent`, labelled `vs <hero> W-L`. Shown when the version has at least one game.
- Inline SVG strings built at build time, `role="img"` with an `aria-label` summarising the data; the text opponent list stays as the accessible fallback.
- Colours via CSS custom properties in `global.css` (e.g. `--chart-win`, `--chart-loss`), styled for the existing dark theme. Follow the `dataviz` skill for mark specs.
- Module: `src/lib/charts.ts` (`winRateChart(games)`, `opponentChart(stats)`), returning SVG strings or `''`.

## 17 Sideboard guides

A fenced block with info string `sideboard`, anywhere in a section, holding a YAML list:

````markdown
```sideboard
- opponent: Aurora, Shooting Star   # resolves like games
  in: [2x Arcanic Crackle (red), Fate Foreseen (red)]
  out: [2x Sink Below (red), Drowning Dire (red)]
  note: "Race them; they can't block arcane"   # optional
  deck: v2                                    # optional; same default rule as games
```
````

- `in` and `out` entries use the deck-line format (`[<N>x] <Card Name> [(<pitch>)]`); count defaults to 1. Missing pitch on a multi-pitch card fails (ambiguous), as in deck files.
- Validation, each failing with file, section and entry number: unknown key, unknown hero, unknown card, `in` card not in the version's sideboard, `out` card not in the version's deck (hero + equipment + main), count above what the version holds, and in-count total not equal to out-count total (builder's call: FaB decks swap like for like; if the author wants unequal swaps later, drop this rule).
- Version attribution follows games: `deck:` or the latest version introduced at or before the block in chronological order.
- Rendering:
  - Where the block sits: a table `Opponent · In · Out · Note`.
  - In the version block's collapsed details: a "Sideboard guide" list per opponent, sorted by opponent name. When two guides for the same version and opponent exist, the chronologically later one is listed.
- Model: `buildJournal` gains a `'sideboard'` block kind and `DeckVersion.sideboardGuide`. Parsing lives in `src/lib/sideboard.ts`; `remarkJournal` also replaces `sideboard` fences.

## 18 Tags and search

### Tags

- Written at the end of a section heading: `## 2026-12-17 | Armory report #tournament #armory`, or with no name: `## 2026-12-17 #ideas`.
- Tag format `#[a-z0-9-]+`; a `#` token in the heading tail that does not match fails the build. Tags are stripped from the displayed name.
- Rendered in the section summary after the name as links to `<base>tags/<tag>/`.
- `Entry` gains `tags: string[]`. `remarkEntries` needs the base URL, so it takes an option `{ base }` passed from `astro.config.mjs`.

### Section index

- `src/lib/sectionIndex.ts`: from every article, a list of `{ slug, articleTitle, id, date, name, tags, text, excerpt, href }`, where `text` is the section's plain text (card mentions as card names, fenced blocks removed, markdown syntax stripped), `excerpt` is the first ~200 characters of `text` cut at a word boundary, and `href` is `<base>articles/<slug>/#<id>`. Sorted newest first. Feeds tag pages, search and RSS.

### Tag pages

- `/tags/`: all tags with section counts, alphabetical.
- `/tags/<tag>/`: matching sections, newest first: long date, name, article title, `excerpt`, link.

### Search

- `/search.json` (static endpoint): the full section index, `text` included (a few hundred sections stay small).
- `/search/`: a text input and a results list. A short inline script fetches `search.json` and shows sections whose name, tags, article title or text contain every typed word, case-insensitive, newest first, capped at 50. Without JavaScript the page says search needs JavaScript and links to `/tags/`.
- Header nav gains `Tags` and `Search` links (built from `BASE_URL`).

## 19 RSS

- `/rss.xml`: RSS 2.0, channel title "Tome of Lotus", link to the home page, one item per section across all articles, newest first, capped at 50. Item title `<article title>: <name or long date>`, link and guid = absolute section URL (`site` + `href`), `pubDate` = section date at 00:00 UTC, description = the excerpt, escaped.
- `<link rel="alternate" type="application/rss+xml">` in `Base.astro`.
- Module: `src/lib/rss.ts` (`rssXml(items, site)`), page `src/pages/rss.xml.ts`.

## Content

The placeholder articles get tags on a few sections and one sideboard block, so every feature renders in the real build.

## Constraints

- Astro 6, no new dependencies, `npm run check` is the gate, all internal links from `BASE_URL`.
- Noodle runs one agent at a time (`max_concurrency = 1`); tasks are still split so each touches few files.
- `docs/SPEC.md` non-goals for in/out lists, charts, sideboard guides, search, tags and RSS are removed and point here.

## Left to the builder

- Exact chart dimensions, label placement and responsive sizing.
- The plain-text stripping rules for `text`, within "readable excerpt, no markup".
- Whether `previous` is a `DeckVersion` field or a `versionHtml` argument.
