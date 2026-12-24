# 49 Deck panel

## Goal

Every deck version renders as a compact, always-open panel like Fablazing's decklists, and a section that introduces a version shows the change list then the panel, or a link to the top panel for the current version. Spec: `docs/superpowers/specs/2026-12-24-journal-page-redesign-design.md` ("Panels inside sections").

## Files

- Modify `src/lib/journalHtml.ts` (`versionHtml`, `cardHtml`, add `deckPanelHtml`), `src/lib/remarkJournal.ts`, `src/styles/global.css`
- Test `tests/journalHtml.test.ts`, `tests/remarkJournal.test.ts`

## Depends on

48 journal-sections (same test file; `JournalGame.opponentImage` exists in its `game()` helper).

## Mode

parallel

## Interfaces

Consumes (existing): `DeckVersion { id, name, fabrary, file, deck: Deck, sectionId, games, stats, sideboardGuide }`; `Deck { hero: Card | null, equipment: DeckEntry[], main: DeckSection, sideboard: DeckSection }`; `DeckSection { red, yellow, blue, none: DeckEntry[]; count }`; `Card { name, pitch, types, imageUrl }`.

Produces:

```ts
export function deckPanelHtml(version: DeckVersion, id?: string): string; // id sets the <section id>, default `deck-<version.id>`
export function versionHtml(version: DeckVersion, previous: DeckVersion | null, isCurrent: boolean): string;
```

Panel markup (`class` names are the contract for CSS and task 51):

```html
<section class="deck-panel" id="deck-v1">
  <header class="deck-panel__head">
    <img class="hero-avatar" src="…" alt="Viserai, Rune Blood">
    <div><h3 class="deck-panel__name">Viserai v1</h3><p class="deck-panel__hero">Viserai, Rune Blood</p></div>
    <p class="deck-panel__record">Record 3-1 (75%) · Going first … · Going second …</p>  <!-- or "No games yet" -->
    <a class="deck-panel__fabrary" href="…">View on FaBrary</a>
  </header>
  <h4>Arena</h4><div class="card-grid card-grid--small">…</div>            <!-- only with equipment -->
  <h4>Deck, 60 cards</h4><div class="card-grid card-grid--small">…</div>   <!-- red, yellow, blue, none in one grid -->
  <h4>Sideboard, 14 cards</h4><div class="card-grid card-grid--small">…</div> <!-- only with a sideboard -->
  <!-- then the existing per-opponent list and sideboard guide, unchanged -->
</section>
```

Each card: `<figure class="card"><img …><span class="card-count">3</span></figure>`; no count badge on equipment with count 1; placeholder `div` as today when there is no image.

`versionHtml(v, prev, isCurrent)`: `<div class="deck-version" id="version-<id>">` + change list (existing `changesHtml`, when `prev`) + either `deckPanelHtml(v)` or, when `isCurrent`, `<p class="deck-version__current"><a href="#current-deck">Current deck, shown above</a></p>`. No charts and no `<details>` (charts move to the top in task 51).

`remarkJournal` passes `isCurrent = at === journal.versions.length - 1`.

## Steps

- [ ] Rewrite the `versionHtml` tests in `tests/journalHtml.test.ts` and add:
  - `panel shows hero avatar, deck name, hero name and FaBrary link`.
  - `panel lists cards in one grid ordered red, yellow, blue, none with count badges`: assert the `alt` order and `<span class="card-count">3</span>`.
  - `panel headings count cards`: `Deck, 60 cards`, `Sideboard, 14 cards`; no `Arena` heading without equipment.
  - `current version links to the top panel instead of repeating it`: `isCurrent` true → contains `href="#current-deck"`, no `deck-panel`.
  - `older version shows changes then its panel`.
  - `deck and hero names are escaped`: name `Viserai <b>&</b>` → `Viserai &lt;b&gt;&amp;&lt;/b&gt;`.
- [ ] In `tests/remarkJournal.test.ts`: with two versions, only the older version's section contains `deck-panel`.
- [ ] Run `npx vitest run tests/journalHtml.test.ts tests/remarkJournal.test.ts`. New tests fail.
- [ ] Implement `deckPanelHtml`, the new `versionHtml`, the count badge, and the `remarkJournal` change.
- [ ] CSS: framed panel (border, radius, padding like the Fablazing screenshot); `.hero-avatar` 56px circle, `object-fit: cover`, positioned on the art; `.card-grid--small` `repeat(auto-fill, minmax(96px, 1fr))` (about 8 per row at the content width, 4 on phones); `.card-count` dark rounded badge in the bottom-right corner. Remove CSS for classes no longer emitted (`.deck-version__list`, `.deck-block` if unused).
- [ ] Run `npm run check`. It passes. Open the built Viserai page from `npm run preview` and check the panel.
- [ ] Commit: `feat: compact deck panels (49 deck-panel)`

## Acceptance

Tests above pass; `npm run check` passes; a 60-card deck takes about one screen at most on desktop.
