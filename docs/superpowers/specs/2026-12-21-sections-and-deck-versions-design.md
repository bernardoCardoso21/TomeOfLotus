# Sections and deck versions: design

Date: 2026-12-21

## Intent

After the first run with placeholder content, the author wants each article to read as one continuous journal made of dated sections. Each section can hold anything the author wants: a tournament report, ideas, a deck update, or a mix. Decklists and games stop being separate blocks at the bottom of the page and live inside the sections they belong to. An article follows one deck as it changes, so games are tied to the deck version they were played with, and records are per version.

This supersedes parts of `docs/SPEC.md`: the "deck version history" non-goal, the single `deck.txt` / `games.yaml` content model, the stats header, and the bottom-of-page game log and decklist.

## Goals

- An article is a sequence of dated sections. A section is free-form markdown that may contain deck-version markers and game blocks anywhere in its body.
- Sections collapse. The title (date and name) is always visible.
- An article holds several deck versions. A version is introduced in the section where it appears.
- Every version shows its name, its record, its FaBrary link, and a card grid that starts collapsed.
- Sections that log games show a small table of those games with a subtotal.
- Adding an article, a section, a version or a game never needs code changes.

## Non-goals

- A record or stats header at the top of the article. The author chose none.
- In/out change lists between versions.
- Typed sections (a "report" type, an "update" type). Sections stay abstract.
- Any change to the home page beyond what the new content model forces.

## Anti-goals

- Long pasted deck exports breaking up the prose in `article.md`.
- Tallying records by hand anywhere.
- Bad content silently skipped. Every error fails the build with a message naming the file.

## Approaches

| Approach | Trade-off | Outcome |
|---|---|---|
| A. Everything inline in `article.md` (fenced deck exports and game blocks) | One file, but 60-line deck exports interrupt the prose. | Rejected |
| **B. Decks as files, games inline** | Prose stays readable, adding a version is still dropping in a pasted file, and games sit next to the report that describes them. | **Chosen by the author** |
| C. Decks and games as files, sections reference them | Central data, but each tournament report means editing two places. | Rejected |

## Content model

```
src/content/articles/<slug>/
  article.md
  decks/
    v1.txt
    v2.txt
```

`deck.txt` and `games.yaml` are removed. The `fabrary` frontmatter field is removed. `title`, `hero` and `summary` stay.

### Sections

These are unchanged from today. A section starts with `## YYYY-MM-DD` or `## YYYY-MM-DD | name`. Sections display newest first, and the same date may appear more than once.

### Deck versions: `decks/<version>.txt`

- The file is a FaBrary export, parsed exactly as `deck.txt` is today: same parser, same failure rules.
- The version id is the file stem (`v1`, `v2-ira`). Only `[a-z0-9-]` is allowed. Any other character fails the build.
- **FaBrary link:** the first `https://fabrary.net/decks/...` URL found anywhere in the file. A file with no such URL fails the build: every version must have its FaBrary reference (builder's call, follows from "bad content fails the build"). If FaBrary exports don't already include the URL, the author adds a line such as `Fabrary: https://fabrary.net/decks/...`. The deck parser already ignores non-card lines.
- **Display name:** the export's `Name:` line if present, otherwise the version id (builder's call).

### Introducing a version in a section

A fenced code block with info string `deck <version>` and an empty body:

````markdown
```deck v2
```
````

- The version block renders where the marker sits.
- A marker naming a missing file fails the build.
- A version introduced twice fails the build.
- A file in `decks/` that no section introduces fails the build.

### Games in a section

A fenced code block with info string `games` holding a YAML list:

````markdown
```games
- opponent: Kano
  order: first
  result: W
  event: Armory
  note: "Round 1"
```
````

- Keys are the same as today's `games.yaml` (`opponent`, `order`, `result`, `event`, `note`), plus two new ones:
  - `date` becomes optional and defaults to the section's date.
  - `deck`, optional, names the version the game was played with.
- **Version attribution without `deck`:** the most recent version introduced at or before this section, in chronological section order. Same-date sections follow file order. A marker earlier in the same section counts. A game with no `deck` key and no version introduced yet fails the build. A `deck` naming an unknown version fails the build.
- A section may contain several `games` blocks. Each renders as its own table where it sits.
- Validation errors name the file, the section heading and the game number.

## Rendering

### Article page

- Header: hero portrait, title, and the "updated" date. The updated date is the newest section date or game date.
- No stats header and no contents nav. The section summaries do the job of a contents list (builder's call).
- Each section is a native `<details>` element. The `<summary>` shows the long date and the name. The newest section is `open` and the others start closed (builder's call). No JavaScript.
- Section ids stay as today (`entry-YYYY-MM-DD[-n]`), so links keep working.

### Version block (at its marker)

Always visible:
- the display name
- the version's record: W-L (win rate), going first, going second
- a FaBrary link

Collapsed, in a nested `<details>`:
- the per-opponent W-L for this version, as text without hero portraits
- the card grid, as today's `DeckList`: hero, equipment, then the deck grouped by pitch, then the sideboard

The version record counts every game attributed to the version across all sections. An old section's version block therefore shows its final totals.

### Games table (at each `games` block)

Columns: opponent, order, result, event, note, and deck version. A date column appears only when some game in the table has a date different from the section's (builder's call). A subtotal W-L line follows the table.

### Home page

The overall record is summed over all games in the article. The last-updated date comes from section and game dates. Nothing else changes.

## Constraints

- Follow the CLAUDE.md conventions: logic in small `src/lib/` modules with Vitest tests, thin pages, `BASE_URL` for internal links, and `npm run check` must pass.
- `brain/astro-markdown-pipeline.md` applies. Remark plugins can't do dynamic imports at render time, so anything async (the card index) must be loaded in `astro.config.mjs` and passed in as an option. A plugin throw is swallowed by the glob loader, and the page's `article.rendered` guard must stay.
- Version attribution needs every section's markers and games before any version record can be rendered. Records are a whole-article computation, not a per-node one.

## Left to the builder

- **How version blocks and game tables get into the rendered markdown.** One option: the remark pipeline does everything and emits HTML matching `CardImage`/`DeckList` markup. Another: a `src/lib/` module parses the whole article (sections, markers, games, deck files) into a model, the remark plugin swaps each fence for an HTML placeholder, and the page fills the placeholders from the model. Pick whichever keeps a single source of truth for parsing and the validation errors in one place.
- Module split in `src/lib/`. Likely candidates: a section/fence parser, version attribution, and per-version stats. `stats.ts` and `deck.ts` are reused.
- Styling of the new blocks, within the existing `13-styling` look.
- Migrating the Viserai and Aurora placeholder content to the new model: split `deck.txt` into at least two versions and move `games.yaml` games into sections.
- Updating `docs/SPEC.md` to match, and deleting `StatsHeader`, `GameLog` and `games.ts` if nothing uses them any more.
