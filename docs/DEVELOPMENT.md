# Tome of Lotus: Development Workflow

Date: 2026-12-17

How Tome of Lotus gets built. For what gets built, see [SPEC.md](SPEC.md).

## Decision: use Noodle

Noodle (parallel Claude Code agents working from a todo list) will run feature work after a hand-built skeleton.

v1 alone is about 6 to 8 tasks with heavy shared dependencies, below the ~10-task point where Noodle usually pays off. It is used anyway because features will keep being added while articles are written, and the spec's non-goals list is a ready backlog (deck version history, charts, sideboard guides, search/tags, RSS).

## How the original Noodle checklist maps to this spec

The checklist assumed a dynamic app. The interview settled its three key questions differently:

| Checklist question | Answer in SPEC.md | Consequence |
|---|---|---|
| What "real time" means | Edit on laptop, push, site rebuilds in ~1 min. No live push to readers, no phone posting. | Static site; no server, no websockets. |
| What a log is | Structured: date, opponent, first/second, W/L, event, note. Stats computed. | Matches checklist recommendation. |
| Who writes | Only the author, via files in the repo. The author and collaborators can also start and delete journals from the site (GitHub sign-in, see the site editor design). | No login for v1; the later editor signs in with GitHub and commits to the repo. |

So step 2 drops: database schema, API contract, login, "write on phone, see on public page" slice.

## Step 1: Define (done)

Interview completed; `docs/SPEC.md` written and committed.

## Step 2: Skeleton (by hand, no Noodle)

- [x] GitHub repo and Astro project (TypeScript, npm; Astro 6.4 because local Node is 22.17)
- [x] Short `CLAUDE.md`: content locations, file conventions, run `npm run check` before finishing
- [x] Hooks: Stop hook runs `astro check` (`.claude/hooks/typecheck.mjs`)
- [x] `npm run check`: tests (Vitest) + type check + build, the single acceptance gate for every PR
- [x] GitHub Actions deploy to GitHub Pages on push to `main`
- [x] One thin slice end to end: one article folder renders on the public site
- [x] Deploy it: https://bernardocardoso21.github.io/TomeOfLotus/

Structure for parallel agents: card loader, deck parser, stats, journal parsing and each page component in their own small modules with clear interfaces, so tasks touch separate files.

## Step 3: Split into tasks

Remaining v1 work into `brain/todos.md`, one plan file per task (goal, files it may touch, dependencies, acceptance check), marked sequential or parallel. Then append v2 ideas from the non-goals list.

Expected v1 tasks (estimate): card dataset loader; decklist parser and rendering; game log and stats; journal entries and `[[card]]` mentions; home page; styling; Viserai and Aurora content. Most depend on the card loader.

- [x] Done 2026-12-19: 14 v1 tasks plus v2 backlog in [`brain/todos.md`](../brain/todos.md), plan files in `brain/plans/`. Design: [task split design](superpowers/specs/2026-12-18-task-split-design.md). Format is provisional until step 4.

## Step 4: Turn on Noodle

- [ ] Install; add `.noodle.toml` in supervised mode (author has the file; not yet reviewed here)
- [ ] Have Claude read Noodle's INSTALL.md and write schedule/execute skills for this repo
- [ ] `noodle start` with one agent and three small tasks
- [ ] If those merge cleanly, go to two agents

## Daily loop

- Add ideas and bugs to `brain/todos.md`.
- Let Noodle work; review and merge.
- If agents repeat a mistake, fix the skill or `CLAUDE.md`, not just the code.

## Resolved: card image rules

Closed 2026-12-17 by the author: card images are Legend Story Studios marketing assets, widely used by other fan sites. Hotlinking them from the dataset with the non-affiliation footer, as SPEC.md describes, stands.
