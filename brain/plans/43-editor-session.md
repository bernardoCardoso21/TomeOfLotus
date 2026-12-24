# 43 Editor session

## Goal

Editors sign in with GitHub from the header on any page; the site learns whether they can push to the repo and turns on editor controls. With the editor not configured, nothing changes for anyone. Spec: `docs/superpowers/specs/2026-12-23-site-editor-design.md` ("Configuration", "Sign-in").

## Files

- Create `src/lib/editorConfig.ts`, `src/lib/session.ts`
- Create `tests/editorConfig.test.ts`, `tests/session.test.ts`
- Modify `src/layouts/Base.astro`, `src/styles/global.css`
- Modify `.github/workflows/deploy.yml` (env on the `npm run check` step)
- Modify `.gitignore` (add `.env`)

## Depends on

40 auth-worker (protocol), 41 github-repo (`RepoRef`).

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/githubRepo.ts (41)
export interface RepoRef { owner: string; repo: string; branch: string }
// auth-worker protocol (40): GET <authUrl>/login?return_to=<url>&state=<s>
//   returns to `<return_to>#token=<t>&state=<s>` or `<return_to>#error=<msg>&state=<s>`
```

Produces:

```ts
// src/lib/editorConfig.ts
export interface EditorConfig { authUrl: string; clientId: string; repo: RepoRef }
export const REPO: RepoRef; // { owner: 'bernardoCardoso21', repo: 'TomeOfLotus', branch: 'main' }
export function editorConfig(env: { PUBLIC_EDITOR_AUTH_URL?: string; PUBLIC_EDITOR_CLIENT_ID?: string }): EditorConfig | null;
// null when either is empty/whitespace; authUrl without trailing slash.

// src/lib/session.ts
export interface Stores { local: Storage; session: Storage }
export function loginUrl(config: EditorConfig, returnTo: string, stores: Stores, random?: () => string): string;
export function finishLogin(hash: string, stores: Stores): { ok: true } | { ok: false; error: string } | null;
export function getToken(stores: Stores): string | null;
export function signOut(stores: Stores): void;
export function canEdit(config: EditorConfig, stores: Stores, fetchImpl?: typeof fetch): Promise<'yes' | 'no' | 'expired' | 'signed-out'>;
```

Rules:
- Keys: `localStorage['tol-github-token']`, `sessionStorage['tol-login-state']`, `sessionStorage['tol-can-edit']` (`'yes'` or `'no'`).
- `loginUrl`: `random` defaults to `crypto.randomUUID`; stores the state; returns `${authUrl}/login?return_to=<enc>&state=<enc>`.
- `finishLogin(hash)`: `null` when the hash has neither `token` nor `error`. Otherwise reads and clears the stored state; a missing or different `state` gives `{ ok: false, error: 'Sign-in failed: state mismatch. Try again.' }`; `error` gives `{ ok: false, error: 'Sign-in failed: <error>' }`; a token is stored and clears `tol-can-edit`, giving `{ ok: true }`.
- `signOut` removes all three keys.
- `canEdit`: no token gives `'signed-out'` without a request. A cached `tol-can-edit` is returned without a request. Else `GET https://api.github.com/repos/{owner}/{repo}` with the token headers; 401 signs out and gives `'expired'`; `permissions.push === true` gives `'yes'`, otherwise `'no'`; the result is cached.
- `Base.astro`:
  - `<html data-editor-config={config ? 'on' : 'off'}>`, with `config = editorConfig(import.meta.env)`.
  - In `.site-nav`, after Search: `<span id="editor-session" data-auth-url data-client-id …>` holding `<a id="editor-sign-in" href="#">Sign in</a>`, `<span id="editor-user" hidden></span>` and `<button id="editor-sign-out" type="button" hidden>Sign out</button>`. Rendered only when `config` is set.
  - `<p id="editor-notice" role="status" hidden></p>` at the top of `<main>`.
  - A bundled `<script>` that, when configured: runs `finishLogin(location.hash, …)` and on a result removes the fragment with `history.replaceState`, showing errors in `#editor-notice`; wires Sign in to `location.href = loginUrl(config, location.href without hash, …)` and Sign out to `signOut` + reload; calls `canEdit`, setting `document.documentElement.dataset.editor = 'on'` for `'yes'`; `'no'` shows `Your GitHub account can't edit this site. Ask the owner to add you as a collaborator.`; `'expired'` shows `Your session expired. Sign in again.`. Sign in is hidden while a token exists; Sign out shown.
  - The script reads config from the `data-` attributes (built from `import.meta.env` at build time), never from `localStorage`.
- CSS: `.editor-only { display: none }`, `html[data-editor='on'] .editor-only { display: revert }`, `html[data-editor='on'] .reader-only { display: none }`; header session styling to match `.site-nav` links; `#editor-notice` as a muted banner.
- `deploy.yml`: on the `npm run check` step, `env: PUBLIC_EDITOR_AUTH_URL: ${{ vars.EDITOR_AUTH_URL }}` and `PUBLIC_EDITOR_CLIENT_ID: ${{ vars.EDITOR_CLIENT_ID }}`.
- `.gitignore`: add `.env`.

## Steps

- [ ] Write `tests/editorConfig.test.ts`: `null when either value is missing or blank`; `trims a trailing slash from the auth URL`; `uses the repo constants`.
- [ ] Write `tests/session.test.ts` with in-memory `Storage` fakes and a fake `fetchImpl`:
  - `loginUrl stores the state and builds the worker URL`: random `() => 's1'`; URL equals `https://auth.example/login?return_to=https%3A%2F%2Fsite.example%2FTomeOfLotus%2F&state=s1`.
  - `finishLogin stores the token when the state matches`
  - `finishLogin rejects a state mismatch` and stores no token.
  - `finishLogin reports worker errors`
  - `finishLogin ignores unrelated hashes` (`#entry-2026-12-02` gives `null`).
  - `canEdit is signed-out without a token` and makes no request.
  - `canEdit yes when permissions.push`; asserts the `Authorization: Bearer` header and the cache.
  - `canEdit no without push`
  - `canEdit expired on 401` and the token is gone.
- [ ] Run `npx vitest run tests/editorConfig.test.ts tests/session.test.ts`. They fail.
- [ ] Implement both modules, `Base.astro`, CSS, `deploy.yml`, `.gitignore`.
- [ ] Run `npx vitest run`. It passes.
- [ ] Run `npm run check` with no `PUBLIC_EDITOR_*` set. It passes and `grep -c editor-session dist/index.html` prints `0`.
- [ ] Run `PUBLIC_EDITOR_AUTH_URL=https://auth.example PUBLIC_EDITOR_CLIENT_ID=x npm run build`. `dist/index.html` contains `editor-sign-in`. Run `npm run build` again without them before committing.
- [ ] Run `grep -n innerHTML src/layouts/Base.astro`. It finds nothing.
- [ ] Commit: `feat: GitHub sign-in for editors (43 editor-session)`

## Acceptance

- The tests and checks above pass; `npm run check` passes.
