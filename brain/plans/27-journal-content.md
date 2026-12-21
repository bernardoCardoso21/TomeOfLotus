# 27 Journal content migration

## Goal

Move the Viserai and Aurora placeholder articles to the new content model:
- deck versions in `decks/`
- games inside sections
- no `deck.txt`, `games.yaml` or `fabrary` frontmatter

Then update the docs that describe the content model. Spec: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md` ("Content model").

## Files

- `src/content/articles/viserai/`, `src/content/articles/aurora/`:
  - modify `article.md`
  - create `decks/v1.txt` and `decks/v2.txt`
  - delete `deck.txt` and `games.yaml`
- Modify `docs/SPEC.md` (the content model, article page and non-goals sections). Add a line pointing to the sections design doc.
- Modify `CLAUDE.md` ("Where things live": the article folder contents)

## Depends on

26 journal-page.

## Mode

parallel

## Interfaces

Consumes: the content format in the spec. No code.

- `decks/v1.txt` is today's `deck.txt` plus a line `Fabrary: https://fabrary.net/decks/placeholder-<slug>-v1`. If the author has supplied real FaBrary URLs (check `brain/`), use those.
- `decks/v2.txt` applies the changes the articles already describe. For Viserai, the 2026-12-09 "Too many blues?" entry swaps a Bloodspill Invocation (blue) for Vexing Malice (blue) and moves Arcanic Crackle (red) to the sideboard. Use the equivalent entry for Aurora, or invent a small plausible swap if there is none. Use real card names only; the build validates them.
- `article.md`:
  - Introduce v1 in the oldest section (```` ```deck v1 ```` plus a closing fence on its own line) and v2 in the section that describes the change.
  - Move every game from `games.yaml` into a ```` ```games ```` block in the section with the same date, without its `date` key.
  - For a game whose date has no section, either put it in the nearest earlier section with an explicit `date:`, or add a short new section for that date.
  - Remove `fabrary:` from the frontmatter.
- The total game count and W-L per article must match what `games.yaml` had before the move. Note the before totals first.

## Steps

- [ ] Record the current W-L per article from `games.yaml`.
- [ ] Make the content changes above for both articles.
- [ ] Run `rm -rf node_modules/.astro .astro`, then `npm run build`. It passes.
- [ ] Open `dist/index.html`: each article card shows the same W-L as recorded.
- [ ] Open `dist/articles/viserai/index.html`: both version blocks are present, and the games tables sit in their sections.
- [ ] Update `docs/SPEC.md` and `CLAUDE.md`.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: move placeholder articles to deck versions and section games (27 journal-content)`

## Acceptance

- Same W-L per article as before the move.
- No `deck.txt` or `games.yaml` left under `src/content/articles/`.
- `npm run check` passes.
