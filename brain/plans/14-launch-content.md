# 14 Launch content

## Goal

The two v1 articles, Viserai and Aurora, each a complete folder that passes validation. See `docs/SPEC.md` (Launch content, Content model).

## Files

- Modify `src/content/articles/viserai/article.md`
- Fill `src/content/articles/viserai/games.yaml`, `src/content/articles/viserai/deck.txt` (created empty by task 11 so the page builds)
- Create `src/content/articles/aurora/article.md`, `games.yaml`, `deck.txt`

## Depends on

04 games, 05 deck-parser, 06 card-mentions (so the build validates everything placed here).

## Mode

parallel

## Interfaces

Consumes: the file formats in `docs/SPEC.md` "Content model". No code.

Produces: content only.

- Use the author's real frontmatter, decklists and games if they have been supplied (check `brain/` and the repo for them; ask the author if unsure). Otherwise placeholders:
  - `article.md`: frontmatter `title`, `hero` (`Viserai` / `Aurora`), `summary`; one entry `## <today> | First entry` containing one `[[card]]` mention of a real card.
  - `games.yaml`: two or three plausible games against real heroes, `order` and `result` valid.
  - `deck.txt`: a short FaBrary-format list (hero, a weapon, a few cards with pitch, a `Sideboard` section) using real card names.
- Mark placeholder content clearly in the summary (e.g. `Placeholder until the real deck is in.`).

## Tests

No unit tests; the build validates the content.

## Acceptance

- `npm run build` succeeds; both articles render (with whatever tasks 07–12 have merged).
- `npm run check` passes.
