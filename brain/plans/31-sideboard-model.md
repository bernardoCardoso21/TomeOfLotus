# 31 Sideboard model

## Goal

Parse ```` ```sideboard ```` blocks in sections, check them against the deck version they belong to, and attach them to the journal. Rendering is task 32. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("17 Sideboard guides").

## Files

- Create `src/lib/sideboard.ts`, `tests/sideboard.test.ts`
- Modify `src/lib/journal.ts`, `tests/journal.test.ts`

Do not edit `remarkJournal.ts` or `journalHtml.ts` (task 32). No article uses a sideboard block before task 38.

## Depends on

None.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/cards.ts
export interface CardIndex { find(name: string, pitch: Pitch | undefined, context: string): Card; resolveHero(name: string, context: string): Card }
export function heroShortName(card: Card): string;
// src/lib/deck.ts
export interface Deck { hero: Card | null; equipment: DeckEntry[]; main: DeckSection; sideboard: DeckSection }
// src/lib/journal.ts (existing): buildJournal walks sections chronologically; games use `deck:` or the latest version introduced so far.
```

Produces:

```ts
// src/lib/sideboard.ts
export interface SideboardLine { count: number; card: Card }
export interface BlockSideboard { opponent: string; in: SideboardLine[]; out: SideboardLine[]; note?: string; deck?: string }
export interface SideboardGuide extends BlockSideboard { deck: string; date: string } // date = section date
export function parseSideboardBlock(yamlText: string, context: string, cards: CardIndex): BlockSideboard[];
export function checkSideboard(guide: BlockSideboard, deck: Deck, context: string): void;
// src/lib/journal.ts
// JournalBlock gains: | { kind: 'sideboard'; sectionId: string; guides: SideboardGuide[] }
// DeckVersion gains: sideboardGuide: SideboardGuide[]
```

Block format, a YAML list:

```yaml
- opponent: Briar                 # required, resolved with resolveHero, stored as heroShortName
  in: [2x Arcanic Crackle (red), Fate Foreseen (red)]   # required, non-empty list of strings
  out: [2x Sink Below (red), Drowning Dire (red)]       # required, non-empty list of strings
  note: "text"                    # optional string
  deck: v2                        # optional, /^[a-z0-9-]+$/
```

- A line matches `/^(?:(\d+)x?\s+)?(.+?)(?:\s+\((red|yellow|blue)\))?\s*$/i`. Count defaults to 1 and must be at least 1. Cards resolve with `cards.find` (a missing pitch on a multi-pitch card fails, as in deck files).
- Entry context: `${sectionContext}: sideboard ${n}` (1-based). Errors are thrown with it as a prefix:
  - unknown key
  - missing or non-list `in` / `out`, or a non-string line
  - an unknown hero or card (the error comes from `CardIndex`)
  - `in` and `out` totals differ: `${ctx}: brings in {a} cards but takes out {b}`
  - `checkSideboard`, per card label:
    - `${ctx}: {label} is not in the sideboard of {file}`, or `… only {n} in the sideboard`
    - `${ctx}: {label} is not in the deck of {file}`, or `… only {n} in the deck`
    - "deck" = hero + equipment + main; "sideboard" = all sideboard entries; matched by name + pitch.
- In `buildJournal`:
  - `JOURNAL_FENCE` also matches `sideboard`.
  - Attribution uses the same chronological walk as games: `deck` or the current version. With no version yet it fails with `no deck version introduced yet`, and an unknown `deck` fails with `unknown deck version`.
  - Run `checkSideboard` against that version's deck, using the version file for `{file}`.
  - `DeckVersion.sideboardGuide`: per opponent, the chronologically last guide, sorted by opponent name.

## Steps

- [ ] Write `tests/sideboard.test.ts`, using the test card index the other tests use (`tests/fixtures`):
  - `parses counts, default count 1 and pitch`
  - `unknown key fails naming the entry`: the message contains `sideboard 1: unknown key "inn"`
  - `unequal swap fails`: `brings in 2 cards but takes out 1`
  - `in count above sideboard fails`
  - `in card not in sideboard fails`
  - `out card not in deck fails`
  - `equipment can be taken out`
- [ ] Run `npx vitest run tests/sideboard.test.ts`. It fails.
- [ ] Implement `src/lib/sideboard.ts`.
- [ ] Run the same command. It passes.
- [ ] Add to `tests/journal.test.ts`:
  - `sideboard block attaches to the current version`
  - `sideboard deck key overrides the current version`
  - `sideboard before any version fails`
  - `later guide for the same opponent replaces the earlier in sideboardGuide`
  - `sideboard blocks appear in journal.blocks in source order`
  - `versions without guides have an empty sideboardGuide`
- [ ] Implement the `journal.ts` changes.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: parse and validate sideboard blocks (31 sideboard-model)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
