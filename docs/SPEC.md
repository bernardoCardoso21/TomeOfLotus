# Tome of Lotus: v1 Spec

Date: 2026-12-17

Build workflow (skeleton, task split, Noodle): see [DEVELOPMENT.md](DEVELOPMENT.md).

Sections, deck versions and in-section games (v1.1) are specified in [the sections design doc](superpowers/specs/2026-12-21-sections-and-deck-versions-design.md); it supersedes the content model and article page described in earlier drafts of this spec.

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

- Editing journal text in the browser (journals are started and deleted in the browser; see [the site editor design](superpowers/specs/2026-12-23-site-editor-design.md)).
- Comments.
- Separate "living guide" section. All thinking lives in dated entries (author's decision).
- Per-turn stat tables, full-turn probability tables.
- Round-by-round tournament layouts, event pages.
- Buy/TCGplayer links, multiple languages.

In/out change lists, charts, sideboard guides, section tags, search and RSS were added in v2: see [the v2 backlog design](superpowers/specs/2026-12-22-v2-backlog-design.md).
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
| Web app with editor + DB | Browser form editing, but author edits from a laptop, so login, DB and hosting cost buy nothing. | Rejected. A GitHub-backed editor (commits from the browser, no DB) was added later: see [the site editor design](superpowers/specs/2026-12-23-site-editor-design.md). |

## Content model

Each article is one folder:

```
src/content/articles/<slug>/
  article.md    # frontmatter + dated sections, with deck markers and game blocks
  decks/
    v1.txt      # one pasted decklist per deck version
    v2.txt
```

### `article.md`

Frontmatter:

```yaml
title: "Viserai: <deck name>"
hero: Viserai          # must resolve to a hero card in the dataset
summary: "One-line description shown on the home page"
```

Body: dated sections, each starting with a level-2 heading carrying an ISO date and an optional name:

```markdown
## 2026-12-17 | Testing the blue-heavy build

Markdown prose. Mention cards as [[Card Name]] or [[Card Name (red)]].
```

- Headings render as "Wednesday 17 December 2026" plus the name. The same date may appear more than once.
- Sections display **newest first** regardless of order in the file.
- `[[Card Name]]` renders as the card's name styled as a card mention, with a hover image preview. An unknown name fails the build with a message naming the file and the card.

### Deck versions: `decks/<version>.txt` and ```` ```deck <version> ````

A version is introduced in a section with a fenced block whose info string is `deck <version>` and whose body is empty:

````markdown
```deck v2
```
````

- The version id is the file stem; only `[a-z0-9-]` is allowed.
- The file must contain a FaBrary URL (`https://fabrary.net/decks/...`), e.g. a line `Fabrary: https://fabrary.net/decks/...`. The display name is the `Name:` line, else the version id.
- A marker naming a missing file, a version introduced twice, or a file no section introduces fails the build.

### Games: ```` ```games ```` blocks

A fenced block with info string `games` holding a YAML list, placed in the section the games belong to:

````markdown
```games
- opponent: Aurora        # hero name; must resolve to a hero in the dataset
  order: first            # first | second
  result: W               # W | L
  event: Armory           # optional, free text
  note: "Lost tempo turn 3, needed more blue"   # optional
  date: 2026-12-18        # optional, defaults to the section's date
  deck: v1                # optional, defaults to the latest version introduced so far
```
````

- Without `deck`, a game belongs to the most recent version introduced at or before it, in chronological section order (a marker earlier in the same section counts). No version yet, or an unknown `deck`, fails the build.
- Invalid fields (unknown hero, bad order/result, bad date) fail the build with a message naming the file, section and game number.

### Decklist text

Each `decks/*.txt` is pasted text in the format FaBrary exports. The parser must accept:

- Lines `<N>x <Card Name>` and `<N>x <Card Name> (<red|yellow|blue>)`; count with or without `x`.
- Metadata/section lines (`Name:`, `Format:`, `Fabrary:`, `Arena cards`, `Deck cards`, `Made with love at the FaBrary`, blank lines) are ignored, **except** (a) a line starting with `Sideboard` (case-insensitive): every card line after it is sideboard; (b) a `Hero:` line: it gives the deck's hero when no card line is a hero (FaBrary's Copy card list puts the hero only there).
- Hero, equipment and weapons are identified by the card's type in the dataset, not by section.
- Unknown card names fail the build. A deck line without pitch for a card that exists in several pitches also fails (ambiguous). In journal `[[...]]` mentions, a missing pitch is allowed and shows any printing.

Hero names: the author writes short names (`Viserai`, `Aurora`). Resolution against full dataset names (e.g. "Aurora, Shooting Star") is the builder's call; ambiguity must fail the build rather than guess silently.

## Pages

### Home (`/`)

List of articles, each a card: hero portrait, title, summary, overall record (W-L, WR%), last-updated date. Sorted by last-updated, newest first.

### Article (`/articles/<slug>/`)

Layout per [the journal page redesign](superpowers/specs/2026-12-24-journal-page-redesign-design.md). Top to bottom:

```
<Hero portrait>  TITLE
                 summary
                 2 Dec 2026 – 17 Dec 2026          (first to last section)
                 updated 17 Dec 2026
Record 5-2 (71%) · 7 games / Going first … / Going second …   (or "No games yet")
Matchups         (portrait) opponent · W-L · WR%, most games first
Charts           win rate over time, per-opponent bars, side by side on wide screens
Current deck     newest version's deck panel (id current-deck)
Contents         sections grouped by deck version (deck name, or "No deck yet"), in page order
▾ Wednesday 17 December 2026 | name        <- newest section, open
   section prose
   [change list] [deck panel, or "Current deck, shown above" for the newest version]
   [games]       one row per game: portrait, opponent, order, result, meta; subtotal W-L
▸ ... older sections, collapsed ...
```

- Each section is a native `<details>`; the summary shows the long date and the name. No JavaScript. Section ids are `entry-YYYY-MM-DD[-n]`.
- **Last updated** = latest date across sections and games.
- **Overall record and matchups**: every game in the journal. W-L and WR%, going first / second, per opponent sorted by games played (desc), then name. WR% rounded to whole percent.
- **Deck panel**: hero avatar, deck name, hero name, the version's record, FaBrary link; then the arena (equipment and weapons), the deck as one grid ordered red, yellow, blue, no-pitch with count badges, the sideboard (omitted if empty), the version's per-opponent records and its sideboard guide.
- **Version record**: every game attributed to the version, across all sections.
- **Games**: a row shows the date only when it differs from its section's.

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

Unit tests (Vitest) for: decklist parsing (counts, pitch, sideboard split, ignored lines, unknown card error), stats computation (totals, first/second split, per-opponent ordering, zero games), journal heading parsing, deck-version and games-block parsing and version attribution. No visual tests in v1.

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
