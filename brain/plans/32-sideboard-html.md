# 32 Sideboard HTML

## Goal

Render each ```` ```sideboard ```` block as a table where it sits, and list each version's sideboard guide inside its collapsed details. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("17 Sideboard guides").

## Files

- Modify `src/lib/journalHtml.ts`, `tests/journalHtml.test.ts`
- Modify `src/lib/remarkJournal.ts`, `tests/remarkJournal.test.ts`
- Modify `src/styles/global.css`

## Depends on

30 charts (the last task to edit `versionHtml`), 31 sideboard-model.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/sideboard.ts
export interface SideboardLine { count: number; card: Card }
export interface SideboardGuide { opponent: string; in: SideboardLine[]; out: SideboardLine[]; note?: string; deck: string; date: string }
// src/lib/journal.ts
// JournalBlock: ... | { kind: 'sideboard'; sectionId: string; guides: SideboardGuide[] }
// DeckVersion.sideboardGuide: SideboardGuide[]   (one per opponent, sorted)
// src/lib/deckDiff.ts
export function cardLabel(card: Card): string;
// src/lib/journalHtml.ts
export function versionHtml(version: DeckVersion, previous?: DeckVersion | null): string;
```

Produces:

```ts
// src/lib/journalHtml.ts
export function sideboardTableHtml(guides: SideboardGuide[]): string;
```

Markup. Lines are `{count}x {cardLabel}` joined with `<br>`, and all text is escaped:

```html
<div class="sideboard-block">
  <div class="table-scroll"><table class="sideboard-table">
    <thead><tr><th scope="col">Opponent</th><th scope="col">In</th><th scope="col">Out</th><th scope="col">Note</th><th scope="col">Deck</th></tr></thead>
    <tbody><tr><td>{opponent}</td><td>2x Arcanic Crackle (red)<br>1x Fate Foreseen (red)</td><td>…</td><td>{note ?? ''}</td><td>{deck}</td></tr></tbody>
  </table></div>
</div>
```

The version block, inside `<details class="deck-version__list">`, after the opponent list and before the deck blocks, only when `sideboardGuide` is non-empty:

```html
<div class="deck-version__sideboard"><h4>Sideboard guide</h4>{sideboardTableHtml(version.sideboardGuide)}</div>
```

`remarkJournal` collects code nodes with `lang` `deck`, `games` or `sideboard`. It replaces `sideboard` slots with `sideboardTableHtml(block.guides)`. The existing slot/block alignment check covers the new kind.

## Steps

- [ ] Add to `tests/journalHtml.test.ts`:
  - `sideboard table lists in and out lines`: contains `2x Arcanic Crackle (red)<br>1x Fate Foreseen (red)`
  - `sideboard table escapes notes`
  - `version block lists its sideboard guide inside the details`
  - `no sideboard guide heading when the version has none`
- [ ] Add to `tests/remarkJournal.test.ts`:
  - `sideboard fence becomes a sideboard table`
  - `indented sideboard fence fails naming the file`
- [ ] Run `npx vitest run tests/journalHtml.test.ts tests/remarkJournal.test.ts`. They fail.
- [ ] Implement, and add CSS matching `.games-table`.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: render sideboard guides (32 sideboard-html)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
