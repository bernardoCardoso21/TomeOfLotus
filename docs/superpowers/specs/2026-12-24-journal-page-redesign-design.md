# Journal page redesign: design

Date: 2026-12-24

Reshapes the journal page after the structure of Fablazing's journal articles (`fablazing.com/articles/oscilio-forked-continuum`): a record and matchups block at the top, a table of contents, the current deck as a compact panel, games as rows with hero portraits. Also fixes which card image is shown. Structure only: the site keeps its own look, text and assets (`docs/SPEC.md` anti-goal).

## Intent

The decklist takes too much space: large card images, one grid per pitch, "×3" under each card. Card images are odd printings (promos, history packs, alt arts) because the first live image in the dataset wins. The author wants the page to read like the Fablazing journal: deck panels like its decklists, matchups at a glance, a way to jump to a day.

## Goals

- Every deck version renders as a compact panel like Fablazing's: round hero portrait, deck name with the hero under it, "View on FaBrary" on the right; an "Arena" row of equipment and weapons; "Deck, N cards" as a dense grid (about 8 per row on desktop, 4 on phones) ordered red, yellow, blue, then no pitch, each card with its count as a badge in the corner; "Sideboard, N cards" the same. Always open.
- Card images show the plain English printing.
- Top of the page, under the title: the overall record (W-L, win rate, games), going first and going second, then one row per opponent: hero portrait, hero name, record, win rate. Then the current deck version's panel.
- A table of contents of the dated sections, grouped by deck version, each linking to the section.
- A section that introduces a deck version shows the change list from the previous version (+2 X, −1 Y), then that version's panel.
- Games render as rows: opponent portrait, opponent name, going first or second, W/L, event, note, deck version; the section subtotal stays.

## Non-goals

- Buy links, tournament round labels (R1, QF…), per-turn tables, hero art banners.
- Card or hero pages to link to.
- Changing the content format: `article.md` and `decks/*.txt` stay as they are.

## Anti-goals

- Copying Fablazing's styling, text or images.
- New npm dependencies.

## Constraints

- All rendering stays in `src/lib/journalHtml.ts` (string HTML, escaped) and the remark plugins, so the coming in-browser editor (`2026-12-24-journal-editing-design.md`) can reuse the same renderers.
- Images come from the card dataset's `image_url`s (Legend Story's public S3, the same host Fablazing uses). FaBrary has no API and blocks embedding.

## Approaches

| Decision | Options considered | Chosen |
|---|---|---|
| Decklist look | Mini mosaic; text list with hover; hero thumbnail plus link; Fablazing-style panel | **Fablazing-style panel** (author, from a screenshot) |
| Panel open or collapsed | Open; collapsed; newest open | **Open** (author) |
| Where decks appear | In their section only; current deck at the top plus panels in sections | **Top plus sections** (author) |
| Other Fablazing parts | Matchups up top, table of contents, games as portrait rows, hero banner | **Matchups, table of contents, portrait rows** (author) |
| Card printing | First live image (today); plain printing; FaBrary's images | **Plain printing** (designer's call: FaBrary has no supported image source) |

## How it works

### Card printing

`toCard` in `src/lib/cards.ts` picks, among printings with a live image: foiling `S`, rarity not `P`, no `art_variations`, and an English image (file name without a language prefix like `ZH_`). Among those, the earliest printing by set release date. When none qualify, it falls back to the first live image, as today. Release dates come from the dataset's set list at the same pinned ref, fetched and cached next to `card.json`.

### Hero portraits

A hero's card image, cropped to a circle in CSS (positioned on the art). Used in the deck panel header, the matchup rows and the game rows. Opponent heroes already resolve through `resolveHero`; the journal model carries the hero card, not just the short name.

### Page order

1. Header: hero portrait, title, summary, date range (first to last section), "updated".
2. Record block: overall, going first, going second.
3. Matchups: one row per opponent, most games first.
4. Win-rate and opponent charts (moved here from the per-version box).
5. Current deck: the newest version's panel, with that version's record in its header.
6. Table of contents: grouped by deck version, in page order.
7. Sections, as today, newest first.

### Panels inside sections

A section that introduces a version shows the change list, then the panel. For the current version, which is already shown at the top, the section shows the change list and a link "Current deck, shown above" instead of a second copy (designer's call, to avoid showing the same 60 cards twice). Per-version matchup lists and the sideboard guide stay with the panel.

## Left to the builder

Exact sizes and spacing within the existing dark style; the circle crop position; how the table of contents labels a version group (deck name or `vN`); test fixtures for printing selection.

## Calls made by the designer (check these)

- Earliest plain printing, not newest.
- The current version's section links to the top panel instead of repeating it.
- Charts move to the top of the page.
- No hero art banner.
