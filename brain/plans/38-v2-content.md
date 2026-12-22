# 38 v2 content

## Goal

The placeholder articles exercise every v2 feature in the real build: tags on sections, and one sideboard block. Spec: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md` ("Content").

## Files

- Modify `src/content/articles/viserai/article.md`, `src/content/articles/aurora/article.md`
- Modify `CLAUDE.md` ("Where things live": mention `sideboard` blocks and heading tags)

## Depends on

32 sideboard-html, 37 search.

## Mode

parallel

## Interfaces

Consumes the content syntax only:
- Tags: `## YYYY-MM-DD | name #tag-a #tag-b`, with tags matching `[a-z0-9-]+`.
- Sideboard block, at column 0 in a section, after or in the section that introduces the version:

````markdown
```sideboard
- opponent: Briar
  in: [2x Arcanic Crackle (red), Fate Foreseen (red)]
  out: [2x Sink Below (red), Drowning Dire (red)]
  note: "Placeholder plan"
```
````

  `in` cards must be in the version's sideboard and `out` cards in its deck, with equal totals. Check `src/content/articles/viserai/decks/v2.txt` and pick cards that exist there.

## Steps

- [ ] Viserai: add `#armory` to every section reporting Armory games and `#deckbuilding` to the section introducing v2. Add the sideboard block above to the v2 section, adjusting cards to `decks/v2.txt`.
- [ ] Aurora: add `#armory` to at least one section, plus one other tag.
- [ ] Update `CLAUDE.md` "Where things live": `article.md` sections may also hold ```` ```sideboard ```` YAML blocks, and headings may end with `#tags`.
- [ ] Run `npm run check`. It passes.
- [ ] Check `dist/`:
  - `articles/viserai/index.html` contains `sideboard-table` (in the section) and `Sideboard guide` (in the v2 block).
  - `tags/armory/index.html` lists sections from both articles.
  - `rss.xml` and `search.json` include the tagged sections.
- [ ] Commit: `feat: tag placeholder sections and add a sideboard guide (38 v2-content)`

## Acceptance

- The checks above hold.
- `npm run check` passes.
