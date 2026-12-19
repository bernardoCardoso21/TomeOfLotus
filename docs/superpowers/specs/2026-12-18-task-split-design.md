# Step 3: Split v1 into tasks (design)

Date: 2026-12-18

## Intent

Turn the remaining v1 work in `docs/SPEC.md` into a task list that Noodle (step 4) can run with parallel agents, without agents colliding on the same files. Append v2 ideas from the spec's non-goals as a backlog.

## Approaches

| Approach | Trade-off | Outcome |
|---|---|---|
| A. One task per feature (~8) | Fewest tasks; deck, games and journal all edit the article page, so most work is sequential. | Rejected |
| B. Logic, components, wiring as separate tasks (~14) | More plan files plus one wiring task; each task owns its files, 3-4 can run at once. | **Chosen by author** |
| C. Like B, components wire themselves into the page | No wiring task, but parallel tasks conflict on the page file. | Rejected |

## Format (provisional until Noodle's docs are read in step 4)

- `brain/todos.md`: one checklist line per task: id, title, mode, dependencies, link to plan.
- `brain/plans/<NN>-<slug>.md`: Goal, Files it may touch, Depends on, Mode, Acceptance.
- Mode: **parallel** = may run alongside other ready tasks; **sequential** = runs alone because it touches shared files (`package.json`, `astro.config.mjs`, `src/content.config.ts`).
- Acceptance for every task: `npm run check` passes, plus the task's own checks.

## Tasks

| # | Task | Files | Depends on | Mode |
|---|---|---|---|---|
| 01 | Card dataset loader: fetch pinned release, cache in `.cache/`, lookup by name (+pitch), hero short-name resolution (fail on ambiguity), image URL per card; verify image URLs exist first | `src/lib/cards.ts`, `tests/cards.test.ts`, test fixture | none | parallel |
| 02 | Stats: overall, first/second, per-opponent sorted, WR% rounding, zero games | `src/lib/stats.ts`, test | none | parallel |
| 03 | Journal entries: split body by `## YYYY-MM-DD \| subtitle`, date formatting, newest first, last-updated | `src/lib/entries.ts`, test | none | parallel |
| 04 | Games log: load and validate `games.yaml` (hero, order, result, date), errors name the file | `src/lib/games.ts`, test, `package.json` (adds `yaml`) | 01 | sequential |
| 05 | Deck parser: FaBrary text, ignored lines, sideboard split, classify hero/equipment/weapons by dataset type, unknown/ambiguous fail | `src/lib/deck.ts`, test | 01 | parallel |
| 06 | `[[card]]` mentions: remark plugin, unknown card fails naming file, hover preview, tap on touch | `src/lib/remarkCardMentions.ts`, test | 01 | parallel |
| 07 | Deck list component: hero, equipment & weapons, deck by pitch, sideboard | `src/components/DeckList.astro` | 05 | parallel |
| 08 | Game log table component, newest first | `src/components/GameLog.astro` | 04 | parallel |
| 09 | Stats header component: record, first/second, opponent cards with portraits, FaBrary link, "No games logged yet" | `src/components/StatsHeader.astro` | 01, 02, 04 | parallel |
| 10 | Journal remark plugin: entries newest first with formatted headings and ids | `src/lib/remarkEntries.ts`, test | 03 | parallel |
| 11 | Article page wiring: register plugins 06 and 10, hero portrait, title, updated date, contents, sections in spec order | `astro.config.mjs`, `src/pages/articles/[slug]/index.astro` | 06, 07, 08, 09, 10 | sequential |
| 12 | Home page: article cards (portrait, title, summary, record, last-updated), sorted newest first | `src/pages/index.astro`, `src/components/ArticleCard.astro` | 01, 02, 03, 04 | parallel |
| 13 | Styling: dark, readable, mobile-friendly, original | `src/layouts/Base.astro`, `src/styles/`, component `<style>` blocks | 11, 12 | sequential |
| 14 | Launch content: Viserai and Aurora folders (author's real data, else placeholders) | `src/content/articles/viserai/`, `src/content/articles/aurora/` | 04, 05, 06 | parallel |

First Noodle trial (step 4): 01, 02, 03 (no dependencies on each other, separate files).

## Backlog (v2, from SPEC non-goals)

Deck version history / in-since lists; charts; sideboard guides; search and tags; RSS. Listed in `todos.md` without plan files.

## My calls (author to check)

- Wherever `games.yaml` loading lives (lib function vs second content collection) is task 04's call; if it edits `src/content.config.ts` it becomes sequential.
- Card mentions are their own task (06), separate from the journal component, because they hook into the markdown pipeline globally.
- Content (14) waits for validation tasks so placeholder data is checked by the build.
- v2 items get no plan files yet; they get written when picked up.
