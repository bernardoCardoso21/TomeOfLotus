# 13 Styling

## Goal

Give the site its look: dark, clean, readable long-form layout, mobile-friendly, original. See `docs/SPEC.md` (Visual direction, Anti-goals).

## Files

- Create `src/styles/global.css`
- Modify `src/layouts/Base.astro` (import the stylesheet, header/footer markup if needed)
- May add `<style>` blocks to: `src/components/DeckList.astro`, `CardImage.astro`, `GameLog.astro`, `StatsHeader.astro`, `ArticleCard.astro`, `src/pages/index.astro`, `src/pages/articles/[slug]/index.astro`
- Do not change component props or markup structure beyond adding classes.

## Depends on

11 article-page, 12 home-page.

## Mode

sequential (touches every page and component)

## Interfaces

Consumes: the class names produced by earlier tasks, including `card-mention`, `card-mention__preview`, `card-mention--red|yellow|blue` (06), `entry-subtitle`, `entry` (10), `#decklist`, `#game-log`.

Produces: no code interfaces.

Requirements:

- Dark background, high-contrast text; single prose column (~65–75ch) for entries; wider grid for card images.
- Card grids reflow on phones (2 columns at narrow widths is fine); game log table scrolls horizontally on narrow screens.
- Card mentions: visibly styled (pitch color accent), preview image hidden until `:hover` or `:focus-within`, positioned so it doesn't overflow the viewport on phones; tap focuses (from `tabindex="0"`) and shows it.
- Footer disclaimer stays visible and legible.
- Original styling: do not copy Fablazing's or any other site's look or assets. No external font or CSS CDN unless self-hosted.

## Tests

No unit tests (SPEC: no visual tests in v1).

## Acceptance

- `npm run dev`; check home and the Viserai article at desktop width and at 375px width: readable, no horizontal page scroll, mention preview works on hover and on tap.
- `npm run check` passes.
