# 29 Deck diff

## Goal

Each deck version after the first shows what changed from the version before it. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("15 In/out changes"). Master plan: `docs/superpowers/plans/2026-12-22-v2-backlog.md`.

## Files

- Create `src/lib/deckDiff.ts`, `tests/deckDiff.test.ts`
- Modify `src/lib/journalHtml.ts`, `tests/journalHtml.test.ts`
- Modify `src/lib/remarkJournal.ts`, `tests/remarkJournal.test.ts`
- Modify `src/styles/global.css` (style `.deck-version__changes`)

## Depends on

None.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/cards.ts
export interface Card { name: string; pitch: Pitch | null; types: string[]; imageUrl: string | null }
// src/lib/deck.ts
export interface DeckEntry { count: number; card: Card }
export interface DeckSection { red: DeckEntry[]; yellow: DeckEntry[]; blue: DeckEntry[]; none: DeckEntry[]; count: number }
export interface Deck { hero: Card | null; equipment: DeckEntry[]; main: DeckSection; sideboard: DeckSection }
// src/lib/journal.ts
export interface DeckVersion { id: string; name: string; fabrary: string; file: string; deck: Deck; sectionId: string; games: JournalGame[]; stats: Stats }
// Journal.versions is in chronological order.
```

Produces:

```ts
// src/lib/deckDiff.ts
export interface CardCount { card: Card; count: number }
export interface CardDelta { in: CardCount[]; out: CardCount[] }
export interface DeckDiff { deck: CardDelta; sideboard: CardDelta }
export function cardLabel(card: Card): string;                 // 'Sink Below (red)' | 'Nullrune Hood'
export function diffDecks(prev: Deck, next: Deck): DeckDiff;
// src/lib/journalHtml.ts
export function versionHtml(version: DeckVersion, previous?: DeckVersion | null): string;
```

Rules:
- "deck" = hero (count 1) + equipment + main. "sideboard" = every sideboard entry. A card is keyed by name + pitch. Counts are summed per key on each side before comparing.
- `in`: keys whose count rose, with the increase. `out`: keys whose count fell, with the decrease. Both sorted by card name, then pitch in the order red, yellow, blue, none.
- Markup is inserted after the `deck-version__fabrary` paragraph, only when `previous` is given:

```html
<div class="deck-version__changes">
  <p>Changes from {previous.name}: +2 Arcanic Crackle (red), +1 Nullrune Hood · −3 Sink Below (red)</p>
  <!-- deck unchanged but sideboard changed: <p>Deck unchanged from {previous.name}</p> -->
  <p>Sideboard: +1 Fate Foreseen (red) · −2 Bloodspill Invocation (blue)</p>  <!-- only if sideboard changed -->
  <!-- both identical, instead of the above: <p>No changes from {previous.name}</p> -->
</div>
```

  Ins are joined with `, `, outs with `, `, and the two groups with ` · `. A missing group is left out along with its separator. The minus is U+2212 (`−`). Names are escaped.
- `remarkJournal` passes `journal.versions[i - 1] ?? null` for the version at index `i`.

## Steps

- [ ] Write `tests/deckDiff.test.ts` with hand-built `Deck` values:
  - `identical decks have no changes`: all four arrays are empty.
  - `count increase is an in`: Sink Below red goes from 2 to 3, giving `deck.in = [{ card: Sink Below red, count: 1 }]`.
  - `pitch change is an in and an out`: red 3 becomes blue 3, giving in `[blue ×3]` and out `[red ×3]`.
  - `equipment and hero count as deck`: swapping Nullrune Hood for Aether Ironweave gives in Aether, out Nullrune.
  - `sideboard is diffed separately`: a sideboard-only change leaves `deck` empty.
  - `sorted by name then pitch`.
  - `cardLabel`: `Sink Below (red)`, and `Nullrune Hood` (pitch null).
- [ ] Run `npx vitest run tests/deckDiff.test.ts`. It fails.
- [ ] Implement `src/lib/deckDiff.ts`.
- [ ] Run the same command. It passes.
- [ ] Add to `tests/journalHtml.test.ts`:
  - `no changes block without previous`: no `deck-version__changes`.
  - `changes line lists ins then outs`: exact text `Changes from V1: +1 Arcanic Crackle (red) · −1 Sink Below (red)`.
  - `deck unchanged but sideboard changed`: contains `Deck unchanged from V1` and `Sideboard: `.
  - `identical decks say No changes`: `No changes from V1`, no `Sideboard:`.
  - `changes block sits after the FaBrary link and before the details`.
- [ ] Add to `tests/remarkJournal.test.ts`: `second version block shows changes from the first`, and the first block has no `deck-version__changes`.
- [ ] Implement the `versionHtml` and `remarkJournal` changes, plus CSS (muted text, `+` entries in `--win`, `−` entries in `--loss` through spans `class="change-in"` and `class="change-out"`).
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: show card changes between deck versions (29 deck-diff)`

## Acceptance

- The tests above pass.
- `npm run build`: `dist/articles/viserai/index.html` contains `deck-version__changes` exactly once (v2 only).
- `npm run check` passes.
