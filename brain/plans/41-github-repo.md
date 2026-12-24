# 41 GitHub repo client

## Goal

A browser-safe module that commits a set of file additions and deletions to `main` as one commit, lists files under a folder, and lists journal slugs, through the GitHub REST API. Spec: `docs/superpowers/specs/2026-12-23-site-editor-design.md` ("New journal", "Delete", "Concurrency").

## Files

- Create `src/lib/githubRepo.ts`
- Create `tests/githubRepo.test.ts`

## Depends on

none

## Mode

parallel

## Interfaces

Produces:

```ts
// src/lib/githubRepo.ts
export interface RepoRef { owner: string; repo: string; branch: string }
export type FileChange = { path: string; content: string } | { path: string; delete: true };
export class GitHubError extends Error { status: number } // message: `GitHub ${status}: ${body.message ?? statusText}`
export function commitChanges(repo: RepoRef, token: string, changes: FileChange[], message: string, fetchImpl?: typeof fetch): Promise<{ sha: string }>;
export function listPaths(repo: RepoRef, token: string, prefix: string, fetchImpl?: typeof fetch): Promise<string[]>;
export function listArticleSlugs(repo: RepoRef, token: string, fetchImpl?: typeof fetch): Promise<string[]>;
```

Rules:
- Base `https://api.github.com/repos/{owner}/{repo}`. Every request sends `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`. `fetchImpl` defaults to `globalThis.fetch` at call time.
- Any non-2xx response throws `GitHubError` with its status, except as below.
- `commitChanges`:
  1. `GET /git/ref/heads/{branch}` gives `object.sha` (head).
  2. `GET /git/commits/{head}` gives `tree.sha`.
  3. `POST /git/trees` `{ base_tree, tree }`, one entry per change: `{ path, mode: '100644', type: 'blob', content }` or `{ path, mode: '100644', type: 'blob', sha: null }`.
  4. `POST /git/commits` `{ message, tree: <new tree sha>, parents: [head] }`.
  5. `PATCH /git/refs/heads/{branch}` `{ sha: <new commit>, force: false }`.
  - A 422 on step 5 restarts from step 1; at most 3 attempts in total, then throw the last `GitHubError`.
  - Throws `Error('nothing to commit')` for an empty `changes`.
- `listPaths`: `GET /git/trees/{branch}?recursive=1`; returns the `path` of every `type: 'blob'` entry starting with `prefix` (prefix given with trailing `/`), sorted.
- `listArticleSlugs`: `GET /contents/src/content/articles?ref={branch}`; returns `name` of entries with `type: 'dir'`, sorted. A 404 returns `[]` (no articles folder yet).

## Steps

- [ ] Write `tests/githubRepo.test.ts` with a fake `fetchImpl` that routes by method + path and records calls:
  - `commits additions and deletions in one commit`: changes `[{ path: 'a/article.md', content: 'x' }, { path: 'b/old.txt', delete: true }]`; asserts the tree POST body has `base_tree` from the head commit and both entries (`content: 'x'`; `sha: null`), the commit POST has `parents: [head]` and the message, the PATCH has `force: false`, and the result is the new commit sha.
  - `sends the token and API headers`
  - `retries on a moved branch`: first PATCH returns 422, second ref GET returns a new head; the second commit's `parents` is the new head; result succeeds; exactly two PATCH calls.
  - `gives up after three non-fast-forward attempts`: PATCH always 422; rejects with `GitHubError` status 422; three PATCH calls.
  - `throws GitHubError on 401`: status 401 and message containing `Bad credentials` from the body.
  - `rejects an empty change list`
  - `listPaths filters blobs by prefix`: tree with `src/content/articles/x/article.md`, `src/content/articles/x/decks/v1.txt`, `src/content/articles/xy/article.md`, a `tree` entry; prefix `src/content/articles/x/` gives the first two.
  - `listArticleSlugs returns folders, and [] on 404`
- [ ] Run `npx vitest run tests/githubRepo.test.ts`. It fails.
- [ ] Implement `src/lib/githubRepo.ts`.
- [ ] Run `npx vitest run tests/githubRepo.test.ts`. It passes.
- [ ] Run `npm run check`. It passes.
- [ ] Commit: `feat: GitHub repo commit client (41 github-repo)`

## Acceptance

- The tests above pass; `npm run check` passes.
