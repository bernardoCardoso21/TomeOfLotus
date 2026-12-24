# 42 New journal model

## Goal

Pure, browser-safe logic that turns the "New journal" form into the files of a valid journal, with field-specific errors, plus a compact card list the browser can check against. Spec: `docs/superpowers/specs/2026-12-23-site-editor-design.md` ("New journal (`/new/`)").

## Files

- Create `src/lib/newJournal.ts`, `tests/newJournal.test.ts`
- Modify `src/lib/cards.ts` (export `loadDataset`, add `compactDataset`), `tests/cards.test.ts` (add the compact test)
- Create `src/pages/editor/cards.json.ts`

## Depends on

none

## Mode

parallel

## Interfaces

Consumes (existing):

```ts
// src/lib/cards.ts
export interface CardIndex { find(name, pitch, context): Card; findAny(...): Card; resolveHero(name: string, context: string): Card }
export function buildCardIndex(raw: unknown[]): CardIndex; // raw items { name, pitch: '1'|'2'|'3'|'', types, printings? }
// src/lib/deck.ts
export function parseDeckText(text: string): { main: DeckLine[]; sideboard: DeckLine[] };
export function fabraryUrl(text: string, file: string): string; // throws `${file}: no FaBrary link; ...`
export function deckName(text: string): string | null;
export function resolveDeck(lines, cards: CardIndex, file: string): Deck; // Deck.hero: Card | null
// src/lib/journal.ts
export function buildJournal(input: { file: string; markdown: string; deckFiles: Record<string, string> }, cards: CardIndex): Journal;
// src/lib/articleSchema.ts
export const articleSchema; // z.object({ title, hero, summary }) all non-empty strings
```

Produces:

```ts
// src/lib/newJournal.ts
export type JournalField = 'title' | 'hero' | 'summary' | 'deck';
export class FieldError extends Error { field: JournalField }
export interface NewJournalInput { title: string; hero: string; summary: string; deckText: string; fabraryUrl?: string; date: string } // date YYYY-MM-DD
export interface NewJournal { slug: string; files: { path: string; content: string }[] }
export function slugify(title: string): string;
export function suggestFromDeck(deckText: string): { title?: string; hero?: string };
export function buildNewJournal(input: NewJournalInput, cards: CardIndex, existingSlugs: string[]): NewJournal;

// src/lib/cards.ts (additions)
export interface CompactCard { name: string; pitch: string; types: string[] }
export function loadDataset(): Promise<unknown[]>; // the existing cached readDataset, exported; loadCardIndex uses it
export function compactDataset(raw: unknown[]): CompactCard[];
```

Rules:
- `slugify`: NFKD-normalise, drop combining marks, lowercase, runs of anything outside `[a-z0-9]` become one `-`, trim `-` from both ends. `Aurora: "Lightning" ☆` gives `aurora-lightning`; `Éclair` gives `eclair`; `!!!` gives `''`.
- `suggestFromDeck`: `title` from `deckName(deckText)`, `hero` from a `Hero:` line (case-insensitive, trimmed); absent keys omitted.
- `buildNewJournal` checks in this order, throwing `FieldError(field, message)`:
  1. `title` trimmed empty: `title`, `Title is required`. Slug empty: `title`, `Title needs at least one letter or number`. Slug in `existingSlugs`: `title`, `A journal called "<slug>" already exists; pick another title`.
  2. `summary` trimmed empty: `summary`, `Summary is required`.
  3. `hero`: `cards.resolveHero(hero, 'Hero')`; its error message becomes a `hero` FieldError.
  4. `deck`: normalise CRLF to LF and trim; empty gives `Paste your FaBrary deck export`. If it has no FaBrary link and `fabraryUrl` is given, prepend `Fabrary: <fabraryUrl>\n`. Then `fabraryUrl(text, 'Deck')`, `resolveDeck(parseDeckText(text), cards, 'Deck')`; their errors become `deck` FieldErrors. No card lines: `No cards found in the export`. Deck hero set and different from the resolved hero: `The deck's hero is <deck hero name>, but the journal's hero is <hero name>`.
- Files, in this order:
  - `src/content/articles/<slug>/article.md`:

    ```
    ---
    title: <JSON.stringify(title.trim())>
    hero: <JSON.stringify(heroCard.name)>
    summary: <JSON.stringify(summary.trim())>
    ---

    ## <date> | Start

    ```deck v1
    ```

    First notes on the deck go here.
    ```
  - `src/content/articles/<slug>/decks/v1.txt`: the normalised deck text plus a trailing newline.
- `compactDataset`: one entry per distinct name + pitch, `types` filtered to `Hero`, `Young`, `Equipment`, `Weapon`, order of first appearance. `buildCardIndex(compactDataset(raw))` must resolve the same cards and heroes as `buildCardIndex(raw)` (image URLs aside).
- `src/pages/editor/cards.json.ts`: `GET` returns `JSON.stringify(compactDataset(await loadDataset()))` with `Content-Type: application/json`.
- `newJournal.ts` must not import `astro:*` or `node:*`; the browser bundles it.

## Steps

- [ ] Write `tests/newJournal.test.ts` with `buildCardIndex` on `tests/fixtures/cards.json` (heroes include `Viserai, Rune Blood`, `Aurora, Shooting Star`; cards include `Nebula Blade`, `Snatch`, `Sink Below`) and a deck text with `Fabrary: https://fabrary.net/decks/V1`, `Hero: Viserai, Rune Blood`, `1x Viserai, Rune Blood`, `1x Nebula Blade`, `3x Snatch (red)`:
  - `slugify` cases above.
  - `suggestFromDeck reads Name and Hero lines`
  - `builds the two files`: paths as above; `v1.txt` ends with `\n`.
  - `generated journal builds`: split `article.md` frontmatter from body; `articleSchema.parse(YAML.parse(frontmatter))` succeeds with the input title; `buildJournal({ file: 'src/content/articles/<slug>/article.md', markdown: body, deckFiles: { 'v1.txt': files[1].content } }, cards)` does not throw and has one version `v1`.
  - `title with quotes, colon and non-ASCII round-trips`: `Aurora: "Lightning" ☆` parses back exactly from the frontmatter; slug `aurora-lightning`.
  - `empty or symbol-only title fails on title`; `existing slug fails on title` (`existingSlugs: ['viserai-runes']`, title `Viserai Runes`).
  - `unknown hero fails on hero`; `short hero name resolves` (`Viserai` gives `hero: "Viserai, Rune Blood"`).
  - `missing FaBrary link fails on deck, and is fixed by fabraryUrl`
  - `CRLF export is normalised`: `v1.txt` contains no `\r`.
  - `unknown card fails on deck` with the card name in the message.
  - `deck hero must match`: deck with `1x Aurora, Shooting Star`, hero `Viserai` gives the mismatch message.
- [ ] Add to `tests/cards.test.ts`: `compact dataset resolves like the full one` (same `find`/`resolveHero` results for a few fixture names, smaller `JSON.stringify` length, no `printings`).
- [ ] Run `npx vitest run tests/newJournal.test.ts tests/cards.test.ts`. The new tests fail.
- [ ] Implement `newJournal.ts`, the `cards.ts` additions and the endpoint.
- [ ] Run `npx vitest run`. It passes.
- [ ] Run `npm run check`. It passes. Report the size of `dist/editor/cards.json` in the commit body.
- [ ] Commit: `feat: new journal model and compact card list (42 new-journal-model)`

## Acceptance

- The tests above pass; `dist/editor/cards.json` parses and lists `Viserai, Rune Blood`.
- `npm run check` passes.
