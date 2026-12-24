# 40 Auth worker

## Goal

A Cloudflare Worker that exchanges a GitHub App login code for a user token, so the static site can sign editors in without holding a secret. Spec: `docs/superpowers/specs/2026-12-23-site-editor-design.md` ("Sign-in", "One-time setup").

## Files

- Create `auth-worker/index.ts`, `auth-worker/wrangler.toml`
- Create `tests/authWorker.test.ts`

## Depends on

none

## Mode

parallel

## Interfaces

Produces:

```ts
// auth-worker/index.ts
export interface AuthEnv { CLIENT_ID: string; CLIENT_SECRET: string; ALLOWED_ORIGINS: string } // comma-separated origins
export function handleRequest(request: Request, env: AuthEnv, fetchImpl?: typeof fetch): Promise<Response>;
export default { fetch: (request: Request, env: AuthEnv) => handleRequest(request, env) };
```

Protocol:
- `GET /login?return_to=<url>&state=<s>`:
  - 400 `invalid return_to` unless `return_to` parses as a URL whose `origin` is in `ALLOWED_ORIGINS` (trimmed, exact match).
  - 400 `missing state` when `state` is empty.
  - Else 302 to `https://github.com/login/oauth/authorize?client_id=<CLIENT_ID>&redirect_uri=<request origin>/callback&state=<base64url(JSON {s, r})>`.
- `GET /callback?code=<c>&state=<packed>`:
  - Decode `state`; 400 `invalid state` if it does not decode to `{ s: string, r: string }`, 400 `invalid return_to` if `r` fails the origin check.
  - `POST https://github.com/login/oauth/access_token`, headers `Accept: application/json`, `Content-Type: application/json`, body `{ client_id, client_secret, code }`.
  - JSON with `access_token`: 302 to `${r}#token=${encodeURIComponent(token)}&state=${encodeURIComponent(s)}`.
  - Otherwise (an `error` field or non-200): 302 to `${r}#error=${encodeURIComponent(error_description ?? error ?? 'login failed')}&state=…`.
- Anything else: 404.
- No CORS headers, no cookies, nothing logged.

`wrangler.toml`: `name = "tome-of-lotus-auth"`, `main = "index.ts"`, `compatibility_date = "2026-12-01"`, `[vars] ALLOWED_ORIGINS = "https://bernardocardoso21.github.io,http://localhost:4321"`; a comment line naming `CLIENT_ID` (var) and `CLIENT_SECRET` (secret: `npx wrangler secret put CLIENT_SECRET`). Wrangler is not added to `package.json`.

Typing: only standard `Request`/`Response`/`URL`/`fetch`/`btoa`/`atob` (DOM lib from the Astro tsconfig); no Workers types package.

## Steps

- [ ] Write `tests/authWorker.test.ts` (env `{ CLIENT_ID: 'cid', CLIENT_SECRET: 'sec', ALLOWED_ORIGINS: 'https://site.example, http://localhost:4321' }`, fake `fetchImpl` recording calls):
  - `login redirects to GitHub with packed state`: `/login?return_to=https://site.example/TomeOfLotus/&state=abc` gives 302; `Location` starts with `https://github.com/login/oauth/authorize?client_id=cid`, has `redirect_uri=https://auth.example/callback`, and its `state` decodes to `{ s: 'abc', r: 'https://site.example/TomeOfLotus/' }`.
  - `login rejects a return_to on another origin`: `https://evil.example/` gives 400; so does `https://site.example.evil.example/` and a non-URL.
  - `login rejects missing state`
  - `callback exchanges the code and returns the token in the fragment`: fake returns `{ access_token: 'ghu_x' }`; asserts the POST body `{ client_id: 'cid', client_secret: 'sec', code: 'c1' }` and `Location === 'https://site.example/TomeOfLotus/#token=ghu_x&state=abc'`.
  - `callback reports GitHub errors in the fragment`: fake returns `{ error: 'bad_verification_code', error_description: 'The code is incorrect' }`; `Location` ends with `#error=The%20code%20is%20incorrect&state=abc`.
  - `callback rejects a tampered state`: state packing `r: 'https://evil.example/'` gives 400 and `fetchImpl` is never called.
  - `unknown path is 404`
- [ ] Run `npx vitest run tests/authWorker.test.ts`. It fails.
- [ ] Implement `auth-worker/index.ts` and write `auth-worker/wrangler.toml`.
- [ ] Run `npx vitest run tests/authWorker.test.ts`. It passes.
- [ ] Run `npm run check`. It passes (the worker is type-checked by `astro check`).
- [ ] Commit: `feat: GitHub login token exchange worker (40 auth-worker)`

## Acceptance

- The tests above pass; `npm run check` passes.
