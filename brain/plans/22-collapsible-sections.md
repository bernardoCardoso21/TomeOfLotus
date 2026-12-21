# 22 Collapsible sections

## Goal

Each dated article section becomes a native collapsible `<details>` whose title (date and name) stays visible. The newest section starts open and the others start closed. No JavaScript. Spec: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md` ("Article page").

## Files

- Modify `src/lib/remarkEntries.ts`
- Modify `tests/remarkEntries.test.ts`

Do not touch `global.css`: task 28 restyles. Do not touch the article page: task 26 removes the contents nav.

## Depends on

none

## Mode

parallel

## Interfaces

Consumes: unchanged (`parseEntries`, `formatLongDate` from `src/lib/entries.ts`).

Produces: `remarkEntries()` with the same signature. The output markup changes from `<article class="entry">h2 ...</article>` to:

```html
<details class="entry" open>      <!-- `open` only on the first (newest) section -->
<summary><h2 id="entry-2026-12-19">Saturday 19 December 2026<span class="entry-subtitle">Briar rematch</span></h2></summary>
...section body...
</details>
```

- Keep the heading ids, the text, the subtitle span and the newest-first order exactly as they are today.
- Emit it the same way the current `<article>` wrapper is emitted: raw `html` mdast nodes around the existing nodes. `<details ...>` and `<summary>` go before the heading node, `</summary>` goes right after it, and `</details>` goes after the section's nodes.

## Steps

- [ ] Update `tests/remarkEntries.test.ts`:
  - Change `entries render newest first` to expect `<details class="entry"` twice instead of `<article class="entry">`.
  - Add `newest section is open, older ones closed`: with `journal` (two sections), the HTML contains exactly one `<details class="entry" open>`, and it comes before `Newer entry.`. The second section starts with `<details class="entry">`.
  - Add `heading sits inside summary`: the HTML contains `<summary><h2 id="entry-2026-12-17">`, and `</h2></summary>` follows (allow whitespace between tags).
  - Keep the existing id, subtitle, error and pass-through tests unchanged.
- [ ] Run `npx vitest run tests/remarkEntries.test.ts`. The new and changed tests fail.
- [ ] Implement the change in `src/lib/remarkEntries.ts`.
- [ ] Run `npx vitest run tests/remarkEntries.test.ts`. All tests pass.
- [ ] Run `npm run check`. It passes. The article page still builds, with the contents nav linking into the details.
- [ ] Commit: `feat: render article sections as collapsible details (22 collapsible-sections)`

## Acceptance

- The tests above pass.
- `npm run check` passes.
