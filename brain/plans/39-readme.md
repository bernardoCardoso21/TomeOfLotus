# 39 README

## Goal

The repo has a `README.md` that tells a newcomer (a friend joining as editor, or the author months later) what Tome of Lotus is and how to work on it, without reading `docs/`. Spec: `docs/superpowers/specs/2026-12-23-site-editor-design.md` (Goals, last bullet).

## Files

- Create `README.md`

## Depends on

none

## Mode

parallel

## Interfaces

None. Read, do not change: `CLAUDE.md`, `docs/SPEC.md`, `docs/DEVELOPMENT.md`, `package.json` scripts, `src/lib/articleSchema.ts`, and a placeholder article from git history (`git show dde6824:src/content/articles/viserai/article.md`; the placeholder articles were removed after that commit) for the content format.

## Steps

- [ ] Write `README.md` with these sections, in order, plain and short (target under 200 lines):
  1. `# Tome of Lotus`: one paragraph: static Astro site of Flesh and Blood deck journals; live at https://bernardocardoso21.github.io/TomeOfLotus/; fan site, not affiliated with Legend Story Studios.
  2. `## Run it locally`: Node 22, `npm ci`, `npm run dev` (http://localhost:4321/TomeOfLotus/), `npm run check`. Note the card dataset downloads on first build into `.cache/` (not committed).
  3. `## Writing a journal`: folder layout (`src/content/articles/<slug>/article.md`, `decks/<version>.txt`), frontmatter fields (`title`, `hero`, `summary`), `## YYYY-MM-DD | name #tags` sections, ```` ```deck v1 ````, ```` ```games ```` and ```` ```sideboard ```` blocks with one short example each, `[[Card Name (red)]]` mentions, and that bad content fails the build naming the file.
  4. `## Deploying`: push to `main`; GitHub Actions runs `npm run check` and publishes to Pages in about a minute.
  5. `## Project layout`: one line each for `src/lib/`, `src/pages/`, `tests/`, `docs/`, `brain/`.
  6. `## How it's built`: features are planned in `docs/superpowers/` and `brain/plans/` and built by Noodle agents from `brain/todos.md`; link `docs/DEVELOPMENT.md`.
- [ ] Check every example block against the real parsers: copy the deck, games and sideboard examples into a scratch article (outside the repo, or delete it afterwards) and run `npm run build`. It passes. Remove the scratch article.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `docs: add README (39 readme)`

## Acceptance

- `README.md` exists with the six sections; its examples build.
- `npm run check` passes.
