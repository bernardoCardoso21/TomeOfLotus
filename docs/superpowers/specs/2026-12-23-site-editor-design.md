# Site editor: design

Date: 2026-12-23

Lets the author and a few friends start and delete deck journals from buttons on the live site. Also adds a project README. Supersedes the "In-browser editing, accounts, login" non-goal in `docs/SPEC.md` and the "Client JavaScript anywhere except the search page" anti-goal in the v2 design.

## Intent

The author ran the site with no articles and found nothing on the page that said how to start one, let alone one per hero. Today a journal starts by creating `src/content/articles/<slug>/article.md` and `decks/v1.txt` by hand, following rules in `docs/` and `CLAUDE.md`. The author wants starting and deleting a journal to be features of the site itself, usable by them and a few friends, not a laptop-only tool.

The home page ("Deck journals", one card per journal) is the dashboard the author wants; it stays, gains editor actions and an empty state.

## Goals

- Signed-in editors see a "New journal" button on the home page and a delete action on each journal card, on the live site and under `npm run dev`.
- "New journal" asks for the minimum: the FaBrary deck export, title, hero, summary. It checks the hero and every card before saving and shows errors next to the field.
- Saving or deleting commits to the repo's `main` branch as the signed-in editor; GitHub Actions rebuilds and the change is live in about two minutes.
- Only GitHub accounts with write access to the repo can edit. Readers never see editor controls.
- An empty home page says there are no journals yet and, for editors, offers to start one.
- A `README.md` explains the project, how to run it, how content works and how to set up and use the editor.

## Non-goals

- Editing an existing journal's text, sections, games or deck versions in the browser. After creating, the success panel links to `article.md` on GitHub's own editor.
- Instant updates; the two-minute rebuild stays.
- Editor accounts separate from GitHub, roles, or per-journal ownership. Any repo collaborator can delete any journal.
- Undo for delete beyond git history.

## Anti-goals

- A server or database holding content. Content stays as folders in the repo; "adding an article is adding a folder" still holds.
- Any hosting cost. The only addition is a free Cloudflare Worker.
- Editor controls or tokens reachable by readers; any secret in the static site.
- New npm dependencies.
- Building HTML from user text with `innerHTML`.

## Constraints

- GitHub Pages hosts a static build; `api.github.com` allows CORS, `github.com/login/oauth/access_token` does not and needs a client secret.
- Content must still pass `npm run check` in CI; the browser checks mirror the build checks so a saved journal does not break the deploy.
- `@types/node` is not installed; browser code imports only browser-safe modules from `src/lib/`.
- Internal links from `import.meta.env.BASE_URL`.

## Approaches

| Decision | Options considered | Chosen |
|---|---|---|
| Where editing runs | Dev-server only; terminal command; live site | **Live site** (author: "features of the app, not just running the site locally") |
| Who edits | Only the author; author and a few friends; public sign-ups | **Author and a few friends** (author) |
| Architecture | Static site committing through the GitHub API; server app with database; Decap CMS | **Static site + GitHub API** (author). Server app costs money and replaces the content pipeline; Decap's generic forms lose the card checks. |
| Sign-in | GitHub App user tokens via a small token-exchange Worker; OAuth App (`public_repo` scope reaches all the user's public repos); pasted personal access tokens | GitHub App (builder's call: tokens limited to this repo and to Contents, expire after 8 hours; same setup effort as an OAuth App) |
| Commit mechanism | Contents API (one commit per file); Git Data API (one commit for all files) | Git Data API (builder's call: a journal's two files land in one commit, delete is one commit) |
| Card checks in the browser | Ship a compact card list as a static JSON file; check only in CI | Compact `editor/cards.json` (builder's call: errors at the form instead of a failed deploy) |

## How it works

### Configuration

- Repo constants in `src/lib/editorConfig.ts`: owner `bernardoCardoso21`, repo `TomeOfLotus`, branch `main`.
- `PUBLIC_EDITOR_AUTH_URL` (Worker origin) and `PUBLIC_EDITOR_CLIENT_ID` (GitHub App client ID) come from the environment: repository variables `EDITOR_AUTH_URL` and `EDITOR_CLIENT_ID` in CI, `.env` locally. When either is empty the editor is off: no sign-in link, `/new/` says editing is not set up.

### Sign-in

1. "Sign in" in the header sends the browser to `<auth>/login?return_to=<current page>&state=<random>`; the state is kept in `sessionStorage`.
2. The Worker checks `return_to` against its `ALLOWED_ORIGINS` and redirects to GitHub's authorize page; GitHub returns to `<auth>/callback`.
3. The Worker exchanges the code for a user token with the client secret and redirects to `return_to#token=…&state=…`.
4. The page checks the state, stores the token in `localStorage`, and removes the fragment from the URL.
5. The page asks `GET /repos/{owner}/{repo}`; `permissions.push === true` turns on editor controls (`<html data-editor="on">`). A 401 signs the user out with "Your session expired. Sign in again."

### New journal (`/new/`)

- Fields, in order: deck export (textarea), FaBrary link (only needed when the export has none), title, hero (with a list of hero names), summary.
- Pasting an export fills empty title and hero from its `Name:` and `Hero:` lines.
- Checks: title and summary not empty; title gives a non-empty slug not already used; hero resolves; FaBrary link present; every card resolves; the deck's hero, if listed, is the journal's hero. Each failure shows under its field.
- Files: `src/content/articles/<slug>/article.md` (frontmatter, one section `## <today> | Start` holding ```` ```deck v1 ```` and a placeholder line) and `decks/v1.txt` (the export, with a `Fabrary:` line added when missing).
- One commit, `feat: add <slug> journal`. Success panel: the journal's URL ("live in about 2 minutes"), a link to edit `article.md` on GitHub, and a link to the Actions runs.

### Delete

- Each card has a delete button for editors. It opens a `<dialog>` asking to type the slug; Delete stays disabled until it matches.
- One commit deleting every file under the journal's folder, `chore: remove <slug> journal`. The card then reads "Deleted. It disappears after the rebuild (about 2 minutes)."

### Concurrency

If `main` moves between reading and updating the branch, the commit is rebuilt on the new head and retried, up to 3 attempts, then the error is shown.

### One-time setup (author, by hand)

1. Create a GitHub App: callback `<worker>/callback`, repository permission Contents read and write, no webhook. Install it on this repo. Generate a client secret.
2. Deploy `auth-worker/` with `npx wrangler deploy`; set `CLIENT_ID`, `ALLOWED_ORIGINS` (`https://bernardocardoso21.github.io,http://localhost:4321`) and the secret `CLIENT_SECRET`.
3. Set repository variables `EDITOR_AUTH_URL` and `EDITOR_CLIENT_ID`; add the same as `PUBLIC_…` lines to a local `.env`.
4. Add each friend as a collaborator with Write access. A collaborator can also push to the repo directly.

## Left to the builder

Markup and styling of the form, dialog and header session area within the existing dark style; the exact placeholder line in a new section; caching `canEdit` per tab.
