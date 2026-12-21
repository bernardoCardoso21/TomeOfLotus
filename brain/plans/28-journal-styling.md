# 28 Journal styling

## Goal

Style the new markup in the existing look from task 13 (`brain/plans/13-styling.md`), and remove CSS for elements that no longer exist. Spec: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md`.

## Files

- Modify `src/styles/global.css` only

## Depends on

27 journal-content (so there is real content to look at).

## Mode

parallel

## Interfaces

Consumes: markup from tasks 22 and 24:

- Sections: `details.entry` (newest has `open`), then `summary`, then `h2#entry-...` with `.entry-subtitle`.
- Version block: `section.deck-version`, containing:
  - `.deck-version__name` (h3)
  - `.deck-version__record`
  - `.deck-version__fabrary a`
  - `details.deck-version__list`, then `summary`, `ul.deck-version__opponents`, `.deck-block` with an `h4`, `.card-grid`, and `figure.card`
- Games: `.games-block`, then `.table-scroll`, `table.games-table`, and `p.games-subtotal`.

Produces: CSS only.

- Remove the rules for `#stats`, `.opponents`, `.opponent*`, `.contents`, `#decklist` and `#game-log`. Move the useful `#game-log table` rules over to `.games-table`.
- Move the `.card-grid` rule that was scoped in the deleted `DeckList.astro` into `global.css`: `display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5rem), 1fr)); gap: 0.75rem; margin-bottom: 1rem;`.
- `.entry > h2` rules now target `.entry > summary > h2`. The summary reads as the section title:
  - h2 displayed inline or flex
  - a visible open/closed marker
  - a pointer cursor
  - keyboard focus visible through the existing `:focus-visible` style
- Closed sections stay compact, so a long journal scans as a list of titles.
- Version blocks sit visibly apart from the prose (a border or background from the existing palette). The record and the FaBrary link are prominent.
- Games tables stay usable on phones (`.table-scroll`).

## Steps

- [ ] Edit `global.css` as above.
- [ ] Run `npm run build`, then `npm run preview`. Open `/TomeOfLotus/articles/viserai/` at desktop width and at 375px:
  - the sections collapse and expand
  - only the newest section starts open
  - the version list collapses
  - the tables scroll horizontally on the narrow width
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: style collapsible sections, deck versions and games tables (28 journal-styling)`

## Acceptance

- The visual check above holds.
- No selectors left for removed elements.
- `npm run check` passes.
