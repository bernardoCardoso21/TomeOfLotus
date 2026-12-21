# Tome of Lotus: v1 Spec

Date: 2026-12-17

Build workflow (skeleton, task split, Noodle): see [DEVELOPMENT.md](DEVELOPMENT.md).

## Intent

A public website of Flesh and Blood deck journals. Each article follows one hero/deck the author is currently playing and works as both a **logging tool** (games played, results) and a **guide** (the author's findings and reasoning, written as dated entries). The author updates articles from a laptop; readers see changes shortly after.

Inspiration: the structure of Fablazing's journal articles (e.g. `fablazing.com/articles/oscilio-forked-continuum`): record summary, per-matchup records, dated entries, decklist with card images grouped by pitch. Tome of Lotus borrows that structure, not its look, branding or text.

v1 launches with **two articles: one Viserai, one Aurora.**

## Goals

- Write and publish dated journal entries (findings, thinking) per article with minimal friction.
- Log each game as one short line; the site computes all stats from the log.
- Paste a decklist as text; the site renders it with card images, grouped by pitch.
- Adding a new article = adding a folder. No code changes.

## Non-goals (v1)

- In-browser editing, accounts, login, comments.
- Separate "living guide" section. All thinking lives in dated entries (author's decision).
- Deck version history / in-since, out-since change lists. Only the current list is shown.
- Charts, per-turn stat tables, full-turn probability tables.
- Round-by-round tournament layouts, event pages.
- Dedicated sideboard-guide feature (sideboard notes are written in entries).
- Buy/TCGplayer links, multiple languages, search, tags, RSS.
- Format field / per-format stat splits. One article = one deck.
- Draws or other game results beyond W/L.

## Anti-goals

- Looking like, or reusing assets of, Fablazing or any other site.
- Having to tally records by hand anywhere.
- Needing a database or server to run the site.

## Constraints

- Author edits on a laptop in WebStorm; JS/TS with npm.
- Readers are public; the site must be static and cheap/free to host.
- Card data comes from the open dataset `the-fab-cube/flesh-and-blood-cards` (GitHub, JSON). Card images are hotlinked from the image URLs in that dataset; the site does not host card art.
- Footer carries a fan-content disclaimer (Flesh and Blood is a trademark of Legend Story Studios; site not affiliated).

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| **Astro static site** | Everything (card lookup, decklist grouping, stats, pages) in one TS build. Edit files, push, host rebuilds in ~1 min; `npm run dev` shows saves instantly. | **Chosen.** |
| Hugo static site (Go) | Very fast, author knows Go, but its templating makes lookups/stats awkward, likely needing a separate pre-build script. | Rejected: two moving parts instead of one. |
| Web app with editor + DB | Browser form editing, but author edits from a laptop, so login, DB and hosting cost buy nothing. | Rejected for v1. |

## Content model

Each article is one folder:

```
src/content/articles/<slug>/
  article.md    # frontmatter + dated journal entries
  games.yaml    # game log
  deck.txt      # pasted decklist
```

### `article.md`

Frontmatter:

```yaml
title: "Viserai: <deck name>"
hero: Viserai          # must resolve to a hero card in the dataset
summary: "One-line description shown on the home page"
fabrary: https://fabrary.net/decks/...   # optional
```

Body: journal entries, each starting with a level-2 heading carrying an ISO date and an optional subtitle:

```markdown
## 2026-12-17 | Testing the blue-heavy build

Markdown prose. Mention cards as [[Card Name]] or [[Card Name (red)]].
```

- Headings render as "Wednesday 17 December 2026" plus the subtitle.
- Entries display **newest first** regardless of order in the file.
- `[[Card Name]]` renders as the card's name styled as a card mention, with a hover image preview. An unknown name fails the build with a message naming the file and the card.

### `games.yaml`

```yaml
- date: 2026-12-17
  opponent: Aurora        # hero name; must resolve to a hero in the dataset
  order: first            # first | second
  result: W               # W | L
  event: Armory           # optional, free text
  note: "Lost tempo turn 3, needed more blue"   # optional
```

Invalid fields (unknown hero, bad order/result, bad date) fail the build with a clear message.

### `deck.txt`

Pasted text in the format FaBrary exports. The parser must accept:

- Lines `<N>x <Card Name>` and `<N>x <Card Name> (<red|yellow|blue>)`; count with or without `x`.
- Metadata/section lines (`Name:`, `Hero:`, `Format:`, `Arena cards`, `Deck cards`, blank lines) are ignored, **except** a line starting with `Sideboard` (case-insensitive): every card line after it is sideboard.
- Hero, equipment and weapons are identified by the card's type in the dataset, not by section.
- Unknown card names fail the build. A deck line without pitch for a card that exists in several pitches also fails (ambiguous). In journal `[[...]]` mentions, a missing pitch is allowed and shows any printing.

Hero names: the author writes short names (`Viserai`, `Aurora`). Resolution against full dataset names (e.g. "Aurora, Shooting Star") is the builder's call; ambiguity must fail the build rather than guess silently.

## Pages

### Home (`/`)

List of articles, each a card: hero portrait, title, summary, overall record (W-L, WR%), last-updated date. Sorted by last-updated, newest first.

### Article (`/articles/<slug>/`)

Top to bottom:

```
<Hero portrait>  TITLE                              updated 17 Dec 2026
Record 14-6 (70%) · Going first 8-2 (80%) · Going second 6-4 (60%)  [FaBrary]
[vs Aurora 3-1 75%] [vs Fang 2-2 50%] [...]      <- per-opponent cards
Contents: entry dates... · Game log · Decklist
── Wednesday 17 December 2026 | subtitle ──
   entry prose
── ... older entries ──
── Game log ──   table: date · opponent · 1st/2nd · W/L · event · note (newest first)
── Decklist ──
   Hero · Equipment & weapons (images)
   Deck, N cards: red, yellow, blue, then no-pitch; each card = image + count
   Sideboard, N cards (same format; omitted if empty)
```

- **Last updated** = latest date across journal entries and games.
- **Stats**: overall W-L and WR%; split by going first / second; per opponent W-L and WR%, sorted by games played (desc), then name. WR% rounded to whole percent. With zero games, show "No games logged yet" instead of stats.
- Opponent cards show the opponent hero's portrait.

## Visual direction

Dark, clean, readable long-form layout; single column for prose, wider grid for card images. Original styling. Mobile-friendly reading (author edits on laptop, readers may be on phones). Details are the builder's call.

## Publishing

- Source in a GitHub repo; push to `main` triggers a build and deploy to **GitHub Pages** via GitHub Actions (builder's call; Netlify/Vercel acceptable if Pages is impractical).
- Card dataset: pinned to a specific release/tag, fetched and cached at build time (the full JSON is large; do not commit it). Updating the pin is a one-line change.
- Local: `npm run dev` for live preview while writing.

## Launch content

- `src/content/articles/viserai/`: real frontmatter, deck and games supplied by the author; scaffold with placeholder entry if not provided.
- `src/content/articles/aurora/`: same.

## Testing

Unit tests (Vitest) for: decklist parsing (counts, pitch, sideboard split, ignored lines, unknown card error), stats computation (totals, first/second split, per-opponent ordering, zero games), journal heading parsing. No visual tests in v1.

## Left to the builder

- Verify first that the pinned dataset release exposes usable image URLs per printing; if not, choose another open image source and note it here.
  - **Done (`v8.2.0`):** every hero has `printings[].image_url` populated (Viserai and Aurora checked). URLs are hotlinked from several hosts (`storage.googleapis.com/fabmaster`, `d2wlb52bya4y8z.cloudfront.net`, `legendstory-production-s3-public.s3.amazonaws.com`). The dataset has one object per name + pitch.
- Exact hero-name resolution rules (within the "fail on ambiguity" constraint).
  - **Done (`src/lib/cards.ts`):** young heroes are separate objects whose `types` include `Young` and whose name is the bare short name (`Viserai`, `Aurora`); adult heroes carry a subtitle (`Viserai, Rune Blood`). Rules: (1) an exact full-name match wins unless it is `Young`; (2) else heroes whose name before the first comma equals the input; (3) if those mix `Young` and non-`Young`, keep the non-`Young`; (4) one left resolves, otherwise fail (unknown or ambiguous, listing candidates). A young hero cannot be selected while an adult with the same short name exists.
  - Consequences: `Viserai` → `Viserai, Rune Blood`. `Aurora` is ambiguous (`Aurora, Shooting Star` and `Aurora, Legacy of Tempest`), so write the full name.
- Which printing's image to show when a card has several.
  - **Done:** the first printing with a non-null `image_url` in dataset order. Some first printings are lower-resolution (`…width-450.png`); revisit if that looks poor.
- Hover-preview implementation (CSS vs small script); tap behaviour on touch devices.
- Styling, typography, layout specifics.
- Hosting fallback if GitHub Pages is impractical.
