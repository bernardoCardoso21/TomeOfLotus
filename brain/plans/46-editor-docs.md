# 46 Editor docs

## Goal

The README explains how to use the editor and how to set it up; the spec and workflow docs no longer say editing in the browser is out of scope. Spec: `docs/superpowers/specs/2026-12-23-site-editor-design.md` ("One-time setup").

## Files

- Modify `README.md`, `docs/SPEC.md`, `docs/DEVELOPMENT.md`

## Depends on

39 readme, 44 new-journal-page, 45 delete-journal.

## Mode

parallel

## Interfaces

None in code. Facts to document (from the design and tasks 40-45):
- Editors: GitHub accounts with Write access to `bernardoCardoso21/TomeOfLotus`. Sign in from the header; "New journal" on the home page; Delete on each card; changes are commits to `main`, live after the ~2 minute rebuild.
- Setup (one time, by the owner):
  1. GitHub App: callback URL `<worker URL>/callback`; repository permission Contents read and write; no webhook; install on this repo; generate a client secret.
  2. `cd auth-worker && npx wrangler deploy`; `npx wrangler secret put CLIENT_SECRET`; set `CLIENT_ID` as a var; `ALLOWED_ORIGINS` already lists the Pages origin and `http://localhost:4321`.
  3. Repository variables `EDITOR_AUTH_URL` (worker URL, no trailing slash) and `EDITOR_CLIENT_ID`.
  4. Local: `.env` with `PUBLIC_EDITOR_AUTH_URL=…` and `PUBLIC_EDITOR_CLIENT_ID=…` (git-ignored).
  5. Add friends as collaborators with Write. They can also push directly.
- Without the variables the site builds and works; editor controls are absent.

## Steps

- [ ] README: add `## Editing on the site` (for editors) after "Writing a journal", and `## Setting up the editor` (for the owner) after "Deploying", with the facts above. In "Writing a journal", say the editor starts a journal and later edits happen in `article.md` (GitHub's editor or locally).
- [ ] `docs/SPEC.md`: remove "In-browser editing, accounts, login" from Non-goals, replacing it with "Editing journal text in the browser (journals are started and deleted in the browser; see the site editor design)"; update the "Web app with editor + DB" row so it is still rejected but notes the GitHub-backed editor; link `docs/superpowers/specs/2026-12-23-site-editor-design.md`.
- [ ] `docs/DEVELOPMENT.md`: in the "Who writes" row, note that the author and collaborators can also start and delete journals from the site.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `docs: document the site editor (46 editor-docs)`

## Acceptance

- The README sections exist and match the setup above; `npm run check` passes.
