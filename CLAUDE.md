# Tome of Lotus

Static Astro site of Flesh and Blood deck journals. Spec: `docs/SPEC.md`. Workflow: `docs/DEVELOPMENT.md`.

## Where things live

- Articles: `src/content/articles/<slug>/` with `article.md` (frontmatter + dated `## YYYY-MM-DD | name` sections, headings optionally ending in `#tags`, holding ```` ```deck <version> ```` markers and ```` ```games ```` and ```` ```sideboard ```` YAML blocks) and `decks/<version>.txt` (one FaBrary export per deck version, with its FaBrary URL). Adding an article is adding a folder; never require code changes for it.
- Content collection: `src/content.config.ts`; frontmatter schema: `src/lib/articleSchema.ts`.
- Logic (parsers, stats, card lookup): one small module per concern in `src/lib/`, each with a Vitest file in `tests/`. Keep pages thin; they call `src/lib/`.
- Pages: `src/pages/`; shared layout: `src/layouts/Base.astro`.

## Conventions

- TypeScript strict, npm, 2-space indent, single quotes.
- Site is served under `/TomeOfLotus/`: build internal links from `import.meta.env.BASE_URL`, never a hard-coded `/`.
- Bad content (unknown card or hero, invalid game fields) must fail the build with a message naming the file, never be skipped silently.
- Do not commit the card dataset; it is fetched and cached at build time.
- Astro is pinned to 6.x because local Node is 22.17; do not upgrade without updating Node.

## Before finishing

Run `npm run check` (tests + `astro check` + build). It must pass. A Stop hook also runs the type check.

# Brain

The `brain/` directory is an Obsidian vault — persistent memory across sessions.

- **Read first.** Read brain files relevant to your task before acting.
- **Write** after mistakes, corrections, or notable codebase learnings.
- **Structure:** One topic per file. Directories with `[[wikilink]]` indexes — no inlined content.
- **Maintain:** Delete outdated notes and stale artifacts.
