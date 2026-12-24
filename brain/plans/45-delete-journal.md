# 45 Delete journal and home actions

## Goal

The home page is the dashboard: editors get a "New journal" button and a delete action on each card, and an empty site says so and invites editors to start a journal. Spec: `docs/superpowers/specs/2026-12-23-site-editor-design.md` (Goals, "Delete").

## Files

- Modify `src/components/ArticleCard.astro`, `src/pages/index.astro`, `src/styles/global.css`

## Depends on

41 github-repo, 43 editor-session, 44 new-journal-page (`/new/` exists; both edit `global.css`).

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/editorConfig.ts (43)
export const REPO: RepoRef;
export function editorConfig(env): EditorConfig | null;
// src/lib/session.ts (43)
export function getToken(stores: { local: Storage; session: Storage }): string | null;
// Base.astro (43): html[data-editor='on'], .editor-only / .reader-only, #editor-sign-in.
// src/lib/githubRepo.ts (41)
export function listPaths(repo, token, prefix: string, fetchImpl?): Promise<string[]>;
export function commitChanges(repo, token, changes: ({ path: string; content: string } | { path: string; delete: true })[], message: string, fetchImpl?): Promise<{ sha: string }>;
export class GitHubError extends Error { status: number }
// /new/ (44)
```

Markup:
- `ArticleCard` gets a `slug` prop and, at the end of the card, `<button type="button" class="editor-only delete-journal" data-slug={slug} data-title={title}>Delete</button>` and `<p class="delete-status" aria-live="polite"></p>`.
- `index.astro`:
  - Above the list: `<a class="editor-only button" href={`${base}new/`}>New journal</a>`.
  - With no articles, instead of the empty `<ul>`: `<p class="empty-state">No journals yet.</p>`; when the editor is configured, also `<p class="editor-only"><a href={`${base}new/`}>Start your first journal</a></p>` and `<p class="reader-only">Editors: sign in to start one.</p>`.
  - One shared `<dialog id="delete-dialog">` holding `<h2>Delete journal</h2>`, `<p>` with `This removes "<title>" and all its deck versions from the site. Type <slug> to confirm.`, `<input id="delete-confirm" autocomplete="off">`, `<p class="field-error" id="delete-error"></p>`, `<button type="button" id="delete-cancel">Cancel</button>` and `<button type="button" id="delete-go" disabled>Delete</button>`.
- Script (bundled, only when configured):
  - A delete button opens the dialog with `showModal()` for its card; Delete enables only when the input equals the slug exactly.
  - Delete: `listPaths(REPO, token, 'src/content/articles/<slug>/')`, then `commitChanges` with a `{ path, delete: true }` per path and message `chore: remove <slug> journal`.
  - On success close the dialog, add class `article-card--deleted` to the card, hide its delete button and set its status to `Deleted. It disappears after the rebuild (about 2 minutes).`
  - No paths found: `This journal is already gone from the repo.` 401: `Your session expired. Sign in again.` Other errors: `Delete failed: <message>`, in `#delete-error`, dialog stays open.
  - Never `confirm()`/`alert()`, never `innerHTML`.
- CSS: `.button` link style; `.article-card--deleted` dimmed; dialog in the site's dark style; `.empty-state` muted.

## Steps

- [ ] Implement the markup, script and CSS.
- [ ] Run `npm run check` with no articles in `src/content/articles/`. It passes and `dist/index.html` contains `No journals yet.`
- [ ] Run `npm run check` with one article (restore one with `git checkout dde6824 -- src/content/articles/viserai` if absent; remove it again before committing): `dist/index.html` contains `delete-journal` and `data-slug="viserai"`.
- [ ] Run `grep -n "innerHTML\|confirm(\|alert(" src/pages/index.astro src/components/ArticleCard.astro`. It finds nothing.
- [ ] In `npm run dev` with the editor env set, force `data-editor='on'` in the console: the dialog opens, Delete stays disabled until the slug is typed, Cancel closes it. Do not confirm.
- [ ] Commit: `feat: delete journals and home editor actions (45 delete-journal)`

## Acceptance

- The checks above pass; `npm run check` passes.
