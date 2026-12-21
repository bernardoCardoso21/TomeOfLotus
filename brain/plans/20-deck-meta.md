# 20 Deck metadata

## Goal

Read a deck version's FaBrary link and display name from its pasted FaBrary export. Part of sections and deck versions: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md` ("Deck versions").

## Files

- Modify `src/lib/deck.ts` (add two exports; leave everything else, including `loadDeck`, untouched)
- Modify `tests/deck.test.ts`

## Depends on

none

## Mode

parallel

## Interfaces

Consumes: nothing new.

Produces:

```ts
// src/lib/deck.ts
export function fabraryUrl(text: string, file: string): string;
export function deckName(text: string): string | null;
```

- `fabraryUrl` returns the first match of `/https:\/\/(?:www\.)?fabrary\.net\/decks\/[A-Za-z0-9_-]+/` anywhere in `text`, with any query string or trailing punctuation excluded. With no match, it throws `${file}: no FaBrary link; add a line "Fabrary: https://fabrary.net/decks/..."`.
- `deckName` returns the trimmed value after the first line starting with `Name:` (case-insensitive). It returns `null` when there is no such line or the value is empty.
- `parseDeckText` must keep ignoring a `Fabrary: https://...` line. It already does, because card lines start with a digit. Pin that with a test.

## Steps

- [ ] Write tests in `tests/deck.test.ts`:
  - `fabraryUrl finds a URL on a "Fabrary:" line`: `'Name: X\nFabrary: https://fabrary.net/decks/01ABC_x-y\n1x Snatch (red)'` gives `'https://fabrary.net/decks/01ABC_x-y'`
  - `fabraryUrl finds the URL in a footer sentence`: `'See the full deck @ https://fabrary.net/decks/01ABC?ref=x.'` gives `'https://fabrary.net/decks/01ABC'`
  - `fabraryUrl accepts www`: `https://www.fabrary.net/decks/Q1` gives that URL
  - `fabraryUrl finds the URL in CRLF text`
  - `fabraryUrl throws naming the file when no link`: matches `/^src\/content\/articles\/viserai\/decks\/v1\.txt: no FaBrary link/`
  - `fabraryUrl ignores non-deck fabrary URLs`: `https://fabrary.net/cards/x` alone throws
  - `deckName reads the Name: line`: `'Name: Viserai Runechants\r\n'` gives `'Viserai Runechants'`
  - `deckName is null without a Name: line or with an empty one`
  - `parseDeckText ignores a Fabrary: line`
- [ ] Run `npx vitest run tests/deck.test.ts`. The new tests fail.
- [ ] Implement both functions in `src/lib/deck.ts`.
- [ ] Run `npx vitest run tests/deck.test.ts`. All tests pass.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: read FaBrary link and name from deck exports (20 deck-meta)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
