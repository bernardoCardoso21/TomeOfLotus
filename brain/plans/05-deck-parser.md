# 05 Deck parser

## Goal

Parse a FaBrary-export `deck.txt` and resolve it against the card dataset into hero, equipment and weapons, deck by pitch, and sideboard. See `docs/SPEC.md` (`deck.txt`).

## Files

- Create `src/lib/deck.ts`
- Create `tests/deck.test.ts`

## Depends on

01 card-loader.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/cards.ts
export type Pitch = 'red' | 'yellow' | 'blue';
export interface Card { name: string; pitch: Pitch | null; types: string[]; imageUrl: string | null }
export interface CardIndex { find(name: string, pitch: Pitch | undefined, context: string): Card; /* ... */ }
export function loadCardIndex(): Promise<CardIndex>;
```

Produces:

```ts
export interface DeckLine { count: number; name: string; pitch?: Pitch }
export function parseDeckText(text: string): { main: DeckLine[]; sideboard: DeckLine[] };
export interface DeckEntry { count: number; card: Card }
export interface DeckSection { red: DeckEntry[]; yellow: DeckEntry[]; blue: DeckEntry[]; none: DeckEntry[]; count: number }
export interface Deck { hero: Card | null; equipment: DeckEntry[]; main: DeckSection; sideboard: DeckSection }
export function resolveDeck(lines: { main: DeckLine[]; sideboard: DeckLine[] }, cards: CardIndex, file: string): Deck;
export function loadDeck(slug: string): Promise<Deck>;
```

- Card lines: `<N>x <Name>`, `<N> <Name>`, optionally followed by ` (red|yellow|blue)` (case-insensitive).
- Ignored lines: blank lines and any line that is not a card line (`Name:`, `Hero:`, `Format:`, `Arena cards`, `Deck cards`, and similar). Exception: a line starting with `Sideboard` (case-insensitive) switches every following card line to the sideboard.
- Resolve every line with `cards.find(name, pitch, file)`; unknown and ambiguous names fail with `find`'s messages.
- Classification by dataset `types`: `Hero` → `hero` (main only; a second hero fails `${file}: more than one hero`); `Equipment` or `Weapon` → `equipment` (main), or the sideboard's `none` group; everything else goes into the section's group by `card.pitch` (`null` → `none`).
- `DeckSection.count`: sum of counts in red, yellow, blue and none. Hero and main equipment are not counted in `main.count`.
- Keep file order within each group.
- `loadDeck(slug)` reads `src/content/articles/${slug}/deck.txt`; missing file fails with `src/content/articles/${slug}/deck.txt: file not found`; empty file gives an empty deck (`hero: null`, all groups empty).

## Tests (`tests/deck.test.ts`)

- `parses "3x Card Name (red)" and "3 Card Name (red)" the same way`
- `parses a line without pitch`
- `ignores Name:, Hero:, Format:, Arena cards, Deck cards and blank lines`
- `"sideboard" in any case starts the sideboard`
- `resolveDeck puts hero, equipment and weapons in their slots by type`
- `resolveDeck groups deck cards by pitch, with no-pitch cards in none`
- `main.count excludes hero and equipment`
- `unknown card fails naming the file and card`
- `missing pitch on a multi-pitch card fails as ambiguous`

## Acceptance

- Tests above pass.
- `npm run check` passes.
