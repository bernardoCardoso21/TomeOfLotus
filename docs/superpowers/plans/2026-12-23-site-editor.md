# Site Editor and README Implementation Plan

> **For agentic workers:** Executed through Noodle. Each task is one item in `brain/todos.md` (ids 39-46) with its full plan file in `brain/plans/`. An agent reads only its own plan file plus `CLAUDE.md`, so each plan file repeats the interfaces it consumes and produces. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Editors (repo collaborators) sign in with GitHub on the live site and start or delete journals; the repo gets a README.

**Architecture:** The site stays static. A small Cloudflare Worker (`auth-worker/`) only exchanges GitHub App login codes for user tokens. Browser code in pure, tested `src/lib/` modules builds a journal's files (`newJournal.ts`), commits through the GitHub Git Data API (`githubRepo.ts`) and manages the session (`session.ts`). Pages (`new.astro`, the home page, `Base.astro`) only wire forms and buttons to those modules.

**Tech Stack:** Astro 6, TypeScript strict, Vitest, browser `fetch`, Cloudflare Workers (deployed by hand with `npx wrangler`, not a dependency). No new npm dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-site-editor-design.md`

## Global Constraints

- Every task's acceptance includes `npm run check` passing. Tests never touch the network: `fetch` and storage are injected.
- No new npm dependencies; `package.json` is not edited.
- Repo constants: owner `bernardoCardoso21`, repo `TomeOfLotus`, branch `main`.
- Env: `PUBLIC_EDITOR_AUTH_URL`, `PUBLIC_EDITOR_CLIENT_ID`. Either empty means the editor is off; the build still passes.
- Storage keys: `localStorage['tol-github-token']`, `sessionStorage['tol-login-state']`, `sessionStorage['tol-can-edit']`.
- Editor controls carry class `editor-only` and show only under `html[data-editor='on']`; `reader-only` hides there.
- All user text reaches the DOM through `textContent` or attributes, never `innerHTML`.
- Commit messages from the editor: `feat: add <slug> journal`, `chore: remove <slug> journal`.
- Internal links from `import.meta.env.BASE_URL`.
- Each task adds the CSS for its own markup to `src/styles/global.css`, using the existing variables.

## Review Focus

1. A title with quotes, a colon or non-ASCII (`Aurora: "Lightning" ☆`) must give valid frontmatter and an ASCII slug. Test in 42.
2. A title whose slug is empty (`!!!`) or already used must fail on the title field, not commit. Test in 42.
3. `main` moving between read and write (non-fast-forward 422) must retry on the new head, not drop the other commit. Test in 41.
4. An expired or revoked token (401) must sign the user out with a message, not leave dead buttons. Test in 43.
5. A deck export with CRLF line endings, no FaBrary link, or a different hero must give field errors, not a broken deploy. Test in 42.

## Decisions taken in this plan (the spec left them to the builder)

1. The Worker carries `return_to` inside GitHub's `state` as base64url JSON `{ s, r }` and re-checks `r` against `ALLOWED_ORIGINS` at `/callback`.
2. Delete lists the folder's files from the recursive tree and deletes each path (`sha: null`) in one tree, rather than relying on deleting a directory entry.
3. `cards.ts` exports `loadDataset()` and `compactDataset()`; `src/pages/editor/cards.json.ts` serves the compact list, keeping only types `Hero`, `Young`, `Equipment`, `Weapon`.
4. Success and delete messages link to `https://github.com/bernardoCardoso21/TomeOfLotus/actions` rather than polling the deploy.
5. The README task (39) documents the project as it is; the docs task (46) adds the editor sections once the editor exists.

## Shared interfaces

```ts
// auth-worker/index.ts (40)
export interface AuthEnv { CLIENT_ID: string; CLIENT_SECRET: string; ALLOWED_ORIGINS: string }
export function handleRequest(request: Request, env: AuthEnv, fetchImpl?: typeof fetch): Promise<Response>;
export default { fetch: (request: Request, env: AuthEnv) => handleRequest(request, env) };

// src/lib/githubRepo.ts (41)
export interface RepoRef { owner: string; repo: string; branch: string }
export type FileChange = { path: string; content: string } | { path: string; delete: true };
export class GitHubError extends Error { status: number }
export function commitChanges(repo: RepoRef, token: string, changes: FileChange[], message: string, fetchImpl?: typeof fetch): Promise<{ sha: string }>;
export function listPaths(repo: RepoRef, token: string, prefix: string, fetchImpl?: typeof fetch): Promise<string[]>;
export function listArticleSlugs(repo: RepoRef, token: string, fetchImpl?: typeof fetch): Promise<string[]>;

// src/lib/newJournal.ts (42)
export type JournalField = 'title' | 'hero' | 'summary' | 'deck';
export class FieldError extends Error { field: JournalField }
export interface NewJournalInput { title: string; hero: string; summary: string; deckText: string; fabraryUrl?: string; date: string }
export interface NewJournal { slug: string; files: { path: string; content: string }[] }
export function slugify(title: string): string;
export function suggestFromDeck(deckText: string): { title?: string; hero?: string };
export function buildNewJournal(input: NewJournalInput, cards: CardIndex, existingSlugs: string[]): NewJournal;

// src/lib/cards.ts (42, additions)
export interface CompactCard { name: string; pitch: string; types: string[] }
export function loadDataset(): Promise<unknown[]>;
export function compactDataset(raw: unknown[]): CompactCard[];

// src/lib/editorConfig.ts (43)
export interface EditorConfig { authUrl: string; clientId: string; repo: RepoRef }
export function editorConfig(env: { PUBLIC_EDITOR_AUTH_URL?: string; PUBLIC_EDITOR_CLIENT_ID?: string }): EditorConfig | null;

// src/lib/session.ts (43)
export interface Stores { local: Storage; session: Storage }
export function loginUrl(config: EditorConfig, returnTo: string, stores: Stores, random?: () => string): string;
export function finishLogin(hash: string, stores: Stores): { ok: true } | { ok: false; error: string } | null;
export function getToken(stores: Stores): string | null;
export function signOut(stores: Stores): void;
export function canEdit(config: EditorConfig, stores: Stores, fetchImpl?: typeof fetch): Promise<'yes' | 'no' | 'expired' | 'signed-out'>;
```

## Tasks

| Id | Task | Deps | Files (main) |
|---|---|---|---|
| 39 | readme | none | `README.md` |
| 40 | auth-worker | none | `auth-worker/index.ts`, `auth-worker/wrangler.toml`, `tests/authWorker.test.ts` |
| 41 | github-repo | none | `src/lib/githubRepo.ts`, `tests/githubRepo.test.ts` |
| 42 | new-journal-model | none | `src/lib/newJournal.ts`, `src/lib/cards.ts`, `src/pages/editor/cards.json.ts`, tests |
| 43 | editor-session | 40, 41 | `src/lib/editorConfig.ts`, `src/lib/session.ts`, `Base.astro`, `deploy.yml`, `.gitignore`, tests |
| 44 | new-journal-page | 41, 42, 43 | `src/pages/new.astro` |
| 45 | delete-journal | 41, 43, 44 | `ArticleCard.astro`, `src/pages/index.astro` |
| 46 | editor-docs | 39, 44, 45 | `README.md`, `docs/SPEC.md`, `docs/DEVELOPMENT.md` |

First run: 39, 40, 41.

## Self-review

- Spec coverage: config (43), sign-in (40, 43), new journal (42, 44), delete (45), concurrency (41), empty state (45), setup and README (39, 46). Non-goal "edit text" is covered by the GitHub edit link (44).
- The one manual part, the GitHub App and Worker deploy, cannot be done by an agent; 46 documents it and the build passes without it.
