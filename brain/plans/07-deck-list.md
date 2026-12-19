# 07 Deck list component

## Goal

Render a resolved `Deck` as card images grouped the way SPEC "Pages" describes.

## Files

- Create `src/components/DeckList.astro`
- Create `src/components/CardImage.astro` (image or name placeholder, reused by 09 and 12 if they want)

## Depends on

05 deck-parser.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/deck.ts
export interface DeckEntry { count: number; card: Card }
export interface DeckSection { red: DeckEntry[]; yellow: DeckEntry[]; blue: DeckEntry[]; none: DeckEntry[]; count: number }
export interface Deck { hero: Card | null; equipment: DeckEntry[]; main: DeckSection; sideboard: DeckSection }
```

Produces:

- `DeckList.astro` props: `{ deck: Deck }`. Root element `<section id="decklist">` with heading `Decklist`.
- `CardImage.astro` props: `{ card: Card; count?: number }`. Renders `<img src={card.imageUrl} alt={card.name} loading="lazy">` or, when `imageUrl` is `null`, a box with the card name. Shows `count` (e.g. `×3`) when given.

Layout, top to bottom:

1. `Hero`, then `Equipment & weapons` (images). Omit the hero block when `deck.hero` is null.
2. `Deck, N cards` with N = `deck.main.count`; groups in order red, yellow, blue, then no pitch. Each card = image + count. Skip empty groups.
3. `Sideboard, N cards`, same format; omit the whole block when `deck.sideboard.count === 0`.
4. When the deck is completely empty, show `No decklist yet`.

Grid styling is minimal here; task 13 styles it.

## Tests

No unit tests (SPEC: no visual tests in v1).

## Acceptance

- Not wired into the page yet (task 11). Verify by temporarily rendering it in a scratch page or by reviewing that props and markup match the Interfaces above; do not commit a scratch page.
- `npm run check` passes.
