# 44 New journal page

## Goal

`/new/` is a form that lets a signed-in editor start a journal: paste the FaBrary export, fill title, hero and summary, see errors at the field, and save it as one commit. Spec: `docs/superpowers/specs/2026-12-23-site-editor-design.md` ("New journal (`/new/`)").

## Files

- Create `src/pages/new.astro`
- Modify `src/styles/global.css`

## Depends on

41 github-repo, 42 new-journal-model, 43 editor-session.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/editorConfig.ts (43)
export interface EditorConfig { authUrl: string; clientId: string; repo: RepoRef }
export const REPO: RepoRef;
export function editorConfig(env): EditorConfig | null;
// src/lib/session.ts (43)
export interface Stores { local: Storage; session: Storage }
export function getToken(stores: Stores): string | null;
export function canEdit(config, stores, fetchImpl?): Promise<'yes' | 'no' | 'expired' | 'signed-out'>;
// Base.astro (43): html[data-editor='on'] when canEdit is 'yes'; .editor-only / .reader-only classes; #editor-sign-in link.
// src/lib/newJournal.ts (42)
export class FieldError extends Error { field: 'title' | 'hero' | 'summary' | 'deck' }
export function suggestFromDeck(deckText: string): { title?: string; hero?: string };
export function buildNewJournal(input: { title; hero; summary; deckText; fabraryUrl?; date }, cards: CardIndex, existingSlugs: string[]): { slug: string; files: { path: string; content: string }[] };
// src/lib/cards.ts
export function buildCardIndex(raw: unknown[]): CardIndex; // accepts the compact list
// GET `${base}editor/cards.json` (42): [{ name, pitch, types }]
// src/lib/githubRepo.ts (41)
export function commitChanges(repo, token, changes: FileChange[], message: string, fetchImpl?): Promise<{ sha: string }>;
export function listArticleSlugs(repo, token, fetchImpl?): Promise<string[]>;
export class GitHubError extends Error { status: number }
```

Page (using `Base` with title `New journal`):
- `<h1>New journal</h1>`.
- Not configured (`editorConfig(import.meta.env)` is null): only `<p>Editing is not set up for this site.</p>`.
- `.reader-only` paragraph: `Sign in with GitHub to start a journal.`
- `<form id="new-journal" class="editor-only" novalidate>` with, in order, each followed by `<p class="field-error" id="error-<field>" aria-live="polite"></p>`:
  - `deck`: `<textarea name="deck" rows="14">`, label `FaBrary deck export`, hint `In FaBrary: Export → Copy as text.`
  - `fabraryUrl`: `<input type="url" name="fabraryUrl">`, label `FaBrary deck link`, hint `Only needed if the export has no link.` (its errors go under `deck`).
  - `title`: `<input name="title">`, label `Title`.
  - `hero`: `<input name="hero" list="hero-names">` plus `<datalist id="hero-names">`, label `Hero`.
  - `summary`: `<textarea name="summary" rows="3">`, label `Summary`, hint `One or two sentences for the journal card.`
  - `<button type="submit">Start journal</button>`
- `<section id="new-journal-done" hidden>` with `<h2>Journal saved</h2>` and paragraphs holding: a link to `${base}articles/<slug>/` (text: the title) with `It will be live in about 2 minutes, after the site rebuilds.`; `Edit article.md on GitHub` linking `https://github.com/<owner>/<repo>/edit/<branch>/src/content/articles/<slug>/article.md`; `Watch the rebuild` linking `https://github.com/<owner>/<repo>/actions`.

Script (bundled):
- Fetch `cards.json` once on first focus of the form; fill the datalist with names of cards whose types include `Hero` and not `Young`, sorted.
- On `input` of `deck`: `suggestFromDeck`; fill `title` / `hero` only while they are empty.
- On submit: clear errors; disable the button with text `Saving…`; get the token; `listArticleSlugs`; `buildNewJournal` with today's local date `YYYY-MM-DD`; `commitChanges(REPO, token, files, 'feat: add <slug> journal')`; hide the form and show the done section.
- A `FieldError` shows under its field and focuses that field. A `GitHubError` 401 shows `Your session expired. Sign in again.` under the button; others show `Saving failed: <message>`. The button is re-enabled on any error.
- DOM updates through `textContent` and attributes only.

## Steps

- [ ] Build `new.astro` and its CSS (form in the reading column, labels above inputs, errors in `--loss`).
- [ ] Run `npm run check`. It passes; `dist/new/index.html` exists.
- [ ] Run `grep -n innerHTML src/pages/new.astro`. It finds nothing.
- [ ] With `PUBLIC_EDITOR_AUTH_URL=https://auth.example PUBLIC_EDITOR_CLIENT_ID=x npm run dev`, open `/TomeOfLotus/new/`, set `document.documentElement.dataset.editor = 'on'` in the console, paste a FaBrary export: title and hero fill; a bad card name shows an error under the deck field. Do not submit (no real token).
- [ ] Commit: `feat: new journal page (44 new-journal-page)`

## Acceptance

- The checks above pass; `npm run check` passes.
