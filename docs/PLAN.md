# Tome of Lotus: slice plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development or superpowers:executing-plans to implement slice 1 task by task. Steps use checkbox (`- [ ]`) syntax.

Date: 2026-12-31. Status: approved by the author on 2026-12-31 (Phase 4 gate in `docs/PROCESS.md`).

**Goal:** build the 34 requirements as seven slices, each usable by hand in the browser.

**Architecture:** one Next.js app over Postgres, as in `docs/DESIGN.md`. Pages read through server modules that apply the access rules; autosave goes through a route handler; decks come through `DeckSource`.

**Tech stack:** Next.js 16.5, React 19.3, Drizzle + `pg`, Better Auth 1.7, BlockNote 0.59, Vitest, Playwright.

**Spec:** `docs/REQUIREMENTS.md` (what), `docs/DESIGN.md` (how, and the UI contract).

## Slices

| #   | Slice                     | What the author can do at the demo                                                                     | Requirements                                         | Tests |
| --- | ------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ----- |
| 1   | Write in a journal        | Sign up, create an article from a deck, add dated sections, write, reload, and find it all still there | R-01, R-03, R-11, R-12, R-24, R-40, R-41, R-44, R-49 | 9     |
| 2   | Full sections             | Delete, collapse, add images, reference cards, reorder blocks                                          | R-42, R-43, R-45, R-46, R-48                         | 5     |
| 3   | Deck record               | See the record against every hero and refresh it                                                       | R-10, R-50, R-53                                     | 3     |
| 4   | Several decklists         | Add a decklist block and switch the record between lists                                               | R-47, R-51, R-52                                     | 3     |
| 5   | Google and password reset | Sign in with Google; reset a password by email                                                         | R-02, R-04                                           | 2     |
| 6   | Share and manage          | Change title and visibility, delete, browse public articles and profiles                               | R-05, R-13, R-14, R-20, R-21                         | 5     |
| 7   | Friends                   | Request, accept, decline, remove; share with friends                                                   | R-15, R-22, R-23, R-30, R-31, R-32, R-33             | 7     |

Why this order:

- Slice 1 is the flow v1 could not do, so it goes first. It carries the foundation it needs and nothing else.
- Slices 3 and 4 depend on the unanswered Fabrary question. They are built and accepted against the fake source, and come after slice 2 to give the developers time to answer.
- Slice 6 follows 3 because public article cards show the record (R-14).
- Private and friends articles return 404 to everyone but the owner from slice 1. Slice 7 opens friends articles to friends.

Each later slice gets its detailed tasks in this file, and the author's approval, before it is built.

## Global constraints

- Requirement change: `REQUIREMENTS.md`, then the e2e test, then the code.
- Every article read and write goes through `src/server/access.ts`; unreadable means HTTP 404.
- URLs and labels are exactly those in DESIGN.md, "UI contract used by the e2e tests".
- Do not render controls for features of a later slice.
- Read the matching guide in `node_modules/next/dist/docs/` before using a Next.js API.
- npm; Prettier with single quotes; no comments unless the reason is not evident.
- No commits inside a slice. The author accepts the slice, then asks for the commit.

## Findings that change the design or tests

Checked on 2026-12-31 against the installed Next.js docs, BlockNote 0.59.0 and card data v8.2.0.

1. **`cacheComponents` must be off.** With it on, Next.js sends 200 before the page runs, so an unreadable article could never return 404 (`loading.md`, "Status codes"). For the same reason, article and profile routes have no `loading.tsx` and do their access check outside any `<Suspense>`.
2. **R-41's test contradicts R-49's.** R-41 looks the section up by its old name after typing a new one; R-49 looks it up by the new name before saving. The name updates live, so R-41's locator changes. The behaviour it checks does not.
3. **R-44's list selector cannot match.** BlockNote renders bullets as `<p>` inside `[data-content-type="bulletListItem"]`, not as `listitem`.
4. **The database cannot be reset between tests** that run in parallel. It is reset once per run; tests already use unique users and titles.
5. **Two dev servers cannot share `.next`.** The e2e app gets its own build folder, so the author can keep `npm run dev` open.
6. **"Legal hero" was ambiguous.** Kano, Dracai of Aether has Living Legend status, so is retired from Classic Constructed, but R-50's test expects a 0-0 row for that hero. Counting retired heroes gives 62 rows; leaving them out gives 44. Decided by the author on 2026-12-31: list the legal heroes, plus any retired hero the list has games against.

## Review focus (slice 1)

Cases the e2e tests do not reach, most likely first. Each has a test in the task named.

1. A save fails (server stopped, session expired): the text stays, the page says "Save failed", and it retries. (Task 6)
2. The same section is open in two tabs: the older tab must not silently overwrite the newer text. (Tasks 5, 6)
3. The page is closed within 800 ms of typing: the last edit is still sent. (Task 6)
4. A section added late in the evening gets the author's local date, not the UTC date. (Task 5)
5. A malformed article URL is a 404, not a server error; a stored link cannot run script. (Tasks 4, 5)

---

# Slice 1: write in a journal (accepted 2026-12-31)

## Files

| Path                                                                                                      | Responsibility                                                     |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `src/db/schema.ts`, `src/db/auth-schema.ts`, `src/db/client.ts`, `drizzle/`                               | Tables, connection, SQL migrations                                 |
| `scripts/prepare-db.ts`, `scripts/import-cards.ts`                                                        | Migrate; import cards                                              |
| `src/server/auth.ts`, `src/server/viewer.ts`, `src/lib/auth-client.ts`                                    | Better Auth; current viewer                                        |
| `src/server/cards.ts`, `src/server/deck-source.ts`                                                        | Card lookup; deck source                                           |
| `src/server/access.ts`, `src/server/articles.ts`                                                          | Access rules; article reads and writes                             |
| `src/server/sections.ts`, `src/server/section-content.ts`                                                 | Section reads and writes; content validation                       |
| `src/lib/dates.ts`, `src/lib/autosave.ts`                                                                 | Local date and format; save scheduling                             |
| `src/app/page.tsx`, `src/app/sign-up/page.tsx`, `src/app/articles/[id]/page.tsx`, `src/app/not-found.tsx` | Pages                                                              |
| `src/app/api/auth/[...all]/route.ts`, `src/app/api/sections/[id]/route.ts`                                | Auth and autosave endpoints                                        |
| `src/components/`                                                                                         | Forms, `SectionList`, `SectionCard`, `SectionEditor`, `SaveStatus` |

Unit tests sit beside the code as `*.test.ts`.

### Task 1: Foundation and card data

**Files:** create `src/db/*`, `drizzle.config.ts`, `scripts/*`, `vitest.config.ts`, `src/test/db.ts`; modify `package.json`, `next.config.ts`, `playwright.config.ts`, `e2e/support/global-setup.ts`, `.gitignore`, `eslint.config.mjs`, `docs/DESIGN.md`, `CLAUDE.md`.

**Produces:**

- `db` from `src/db/client.ts`, using `DATABASE_URL`.
- Tables `card`, `article`, `decklist`, `section` as in DESIGN.md, plus `section.version integer not null default 1` and `card.living_legend_formats text[]`. `result`, `image` and `friendship` wait for their slices.
- `toCardRow(raw: RawCard): CardRow` in `scripts/import-cards.ts`.
- `resetDb(): Promise<void>` in `src/test/db.ts`, for unit tests that use the database `tol_unit`.
- Scripts: `test`, `db:generate`, `db:prepare` (migrate, then import cards if the table is empty), `cards:import`, `dev:deck-source`.

- [x] **Step 1:** Install `drizzle-orm pg better-auth @blocknote/core @blocknote/react @blocknote/mantine @mantine/core @mantine/hooks`, and as dev dependencies `drizzle-kit @types/pg vitest tsx`.
- [x] **Step 2:** Write failing tests for `toCardRow`:
  - `id` is `unique_id`; `pitch` `"1"` becomes `1` and `""` becomes `null`; `isHero` is true when `types` contains `Hero`; `imageUrl` is the first printing whose `image_url` is not null.
  - `cc_legal: true, cc_living_legend: true` gives `legalFormats: []`, `livingLegendFormats: ['Classic Constructed']`.
  - `cc_legal: true` with `cc_banned` or `cc_suspended` puts the format in neither list.
  - Format names: `Classic Constructed`, `Blitz`, `Commoner`, `Living Legend`, `Silver Age`.
- [x] **Step 3:** Run `npm test`. Expected: FAIL, `toCardRow` is not defined.
- [x] **Step 4:** Implement the schema, migration, `toCardRow` and the scripts. Import from `https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards/v8.2.0/json/english/card.json`, cached in `.cache/` (git-ignored) because it is 23 MB. Upsert by `id` so a re-run keeps article references.
- [x] **Step 5:** Vitest's global setup creates `tol_unit` if missing and migrates it. Playwright's global setup runs `db:prepare` against `tol_test`, then empties every table except `card`.
- [x] **Step 6:** In `next.config.ts` remove `cacheComponents` and `partialPrefetching`; set `distDir: process.env.NEXT_DIST_DIR ?? '.next'`. Set `NEXT_DIST_DIR: '.next-e2e'` in `playwright.config.ts`, and ignore that folder in git and ESLint.
- [x] **Step 7:** Create `.env.local` (git-ignored) for `npm run dev`: the variables in `playwright.config.ts`, with database `tol`, `APP_URL=http://localhost:3000` and a random `BETTER_AUTH_SECRET`. Leave the v1 `.env` alone. List the variables in CLAUDE.md.
- [x] **Step 8:** Update DESIGN.md with findings 1 and 4, `section.version` and `card.living_legend_formats`; update the commands in CLAUDE.md.
- [x] **Step 9:** Run `npm test` and `npm run db:prepare`. Expected: PASS; `select count(*) from card` gives 4862, and 145 with `is_hero`.

### Task 2: Accounts (R-01, R-03)

**Files:** create `src/server/auth.ts`, `src/server/viewer.ts`, `src/lib/auth-client.ts`, the auth route, `src/app/sign-up/page.tsx`, `SignInForm`, `SignUpForm`, `SignOutButton`; modify `src/app/page.tsx`.

**Produces:** `getViewer(): Promise<{ id: string; username: string } | null>`; `authErrorMessage(code: string | undefined): string` in `src/lib/auth-client.ts`.

- [x] **Step 1:** Write failing tests for `authErrorMessage`: `USERNAME_IS_ALREADY_TAKEN` gives `That username is taken`; `INVALID_EMAIL_OR_PASSWORD` gives `Invalid email or password`; `USERNAME_TOO_SHORT` gives `Usernames need at least 3 characters`; `undefined` gives `Something went wrong. Try again.`
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Configure Better Auth with the Drizzle adapter, email and password, and the username plugin; `baseURL` from `APP_URL`. Generate `auth-schema.ts` with Better Auth's CLI, then a migration.
- [x] **Step 4:** Build the pages. `/` shows the sign-in form when signed out; when signed in, a "My articles" region and a "Sign out" button. Errors keep what was typed and show in an element with `role="alert"`.
- [x] **Step 5:** Run `npm test`, and `npx playwright test -g "R-01|R-03"`. Expected: PASS.

### Task 3: Deck source and create article (R-11, R-12)

**Files:** create `src/server/deck-source.ts`, `src/server/cards.ts`, `src/server/articles.ts`, `src/app/actions/articles.ts`, `CreateArticle`; modify `src/app/page.tsx`.

**Consumes:** `db`, `getViewer`.

**Produces:**

```ts
type Deck = { deckId: string; name: string; hero: string; format: string;
  cards: { name: string; color?: 'Red' | 'Yellow' | 'Blue'; quantity: number }[] };
interface DeckSource { getDeck(url: string): Promise<{ ok: true; deck: Deck } | { ok: false }> }
type Visibility = 'public' | 'private' | 'friends';

parseDeckId(url: string): string | null
getDeckSource(): DeckSource
findHero(name: string): Promise<{ id: string; name: string; imageUrl: string } | null>
createArticle(ownerId: string, input: { url: string; title: string; visibility: Visibility }, source: DeckSource):
  Promise<{ ok: true; id: string } | { ok: false; error: string }>
listMyArticles(ownerId: string): Promise<{ id: string; title: string; visibility: Visibility }[]>
```

- [x] **Step 1:** Write failing tests:
  - `parseDeckId('https://fabrary.net/decks/TOL-VISERAI-A')` gives `TOL-VISERAI-A`, also with a query string or trailing slash. `https://example.com/not-a-deck`, `https://fabrary.net.evil.test/decks/A`, `https://fabrary.net/decks/../x` and `not a url` give `null`.
  - `createArticle` with a good deck saves one article and one decklist with `section_id` null. A source returning `{ ok: false }`, and a deck whose hero is not in `card`, both return an error containing `could not be read` and save no rows. A blank title returns `Enter a title` and saves no rows.
  - `listMyArticles` returns all three visibilities for the owner and nothing of another user's.
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Implement. With `DECK_SOURCE=fake` the source calls `FAKE_DECK_SOURCE_URL/decks/<id>`; a network error is `{ ok: false }`. Any other `DECK_SOURCE` value throws, as no real source exists yet. Save article and decklist in one transaction.
- [x] **Step 4:** Build the form with the contract's labels; options are labelled `Public`, `Private`, `Friends` with lowercase values. The open form replaces the "Create article" button, because the tests match "Create" as a substring. Success redirects to `/articles/<id>`.
- [x] **Step 5:** Run `npm test`, and `npx playwright test -g "R-11"`. Expected: PASS. R-12 passes after Task 5.

### Task 4: Access rules and the article page

**Files:** create `src/server/access.ts`, `src/app/articles/[id]/page.tsx`, `src/app/not-found.tsx`; modify `src/server/articles.ts`.

**Produces:**

```ts
type Viewer = { id: string } | null;
type ArticleAccess = { ownerId: string; visibility: Visibility };
canEdit(viewer: Viewer, article: ArticleAccess): boolean
canRead(viewer: Viewer, article: ArticleAccess, isFriend: boolean): boolean
getReadableArticle(viewer: Viewer, id: string): Promise<ArticleView | null>
getEditableArticle(viewer: Viewer, id: string): Promise<ArticleView | null>
type ArticleView = ArticleAccess & { id: string; title: string; format: string;
  hero: { name: string; imageUrl: string } };
```

- [x] **Step 1:** Write failing tests:
  - A table over viewer (owner, friend, stranger, signed out) and visibility. The owner reads and edits all three; a friend reads public and friends; a stranger and a signed-out visitor read public only; nobody but the owner edits.
  - `getReadableArticle` gives `null` for a stranger on a private article, for an unknown id, and for `not-a-uuid`.
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Implement. Until slice 7, `getReadableArticle` passes `isFriend: false`.
- [x] **Step 4:** Build the page: title as the level-1 heading, hero image with the hero's name as alt text, and format. A `null` article calls `notFound()`; `not-found.tsx` has the heading "Not found".
- [x] **Step 5:** Run `npm test`. With the app running, `curl -o /dev/null -w "%{http_code}"` on `/articles/not-a-uuid` and on a private article. Expected: PASS, and 404 for both.

### Task 5: Sections on the server (R-40)

**Files:** create `src/lib/dates.ts`, `src/server/section-content.ts`, `src/server/sections.ts`, `src/app/actions/sections.ts`, `src/app/api/sections/[id]/route.ts`, `SectionList`, `SectionCard`; modify the article page.

**Consumes:** `getReadableArticle`, `getEditableArticle`, `getViewer`.

**Produces:**

```ts
localDate(now: Date): string            // '2026-12-30', in the server's time zone
formatDate(date: string): string        // '30 Dec 2026'
parseContent(input: unknown): Block[] | null
type SectionView = { id: string; title: string; createdOn: string; content: Block[]; version: number };
listSections(articleId: string): Promise<SectionView[]>
addSection(viewer: Viewer, articleId: string, title: string, now: Date): Promise<SectionView | null>
saveSection(viewer: Viewer, id: string, patch: { title?: string; content?: Block[]; version: number }):
  Promise<{ status: 'saved'; version: number } | { status: 'conflict' | 'not-found' | 'invalid' }>
```

`PUT /api/sections/<id>` takes `patch` as JSON and answers 200 `{ version }`, 409, 404 or 400.

- [x] **Step 1:** Write failing tests:
  - With `TZ=America/Sao_Paulo`, `localDate(new Date('2026-12-31T01:30:00Z'))` is `2026-12-30`. `formatDate('2026-12-30')` is `30 Dec 2026` in any time zone.
  - `parseContent` accepts a paragraph with a `https:` link; rejects a non-array, a `javascript:` link at any depth, and content over 1 MB.
  - Two `addSection` calls list in the order added. A non-owner gets `null` and no row is saved.
  - `saveSection` with the current version saves and returns version + 1; with an older version returns `conflict` and changes nothing; for a non-owner returns `not-found`; with a blank title returns `invalid`. A rename keeps `createdOn`.
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Implement. Check the version in the `UPDATE ... WHERE id AND version` itself, so two saves cannot both win. `formatDate` uses `toLocaleDateString('en-GB', ...)`, as the tests do.
- [x] **Step 4:** Build the list. Each section is a `<section aria-label={title}>` with the title as a level-2 heading and its date. The owner sees "Add section" below the last one; it opens a "New section title" field, and Enter submits.
- [x] **Step 5:** Run `npm test`, and `npx playwright test -g "R-12|R-40"`. Expected: PASS.

### Task 6: Editor and autosave (R-24, R-41, R-44, R-49)

**Files:** create `src/lib/autosave.ts`, `SectionEditor`, `SaveStatus`; modify `SectionCard`, `SectionList`, `e2e/sections.spec.ts`.

**Consumes:** `PUT /api/sections/<id>`, `SectionView`.

**Produces:**

```ts
type SaveState = 'idle' | 'saving' | 'saved' | 'failed' | 'conflict';
createAutosaver<T>(opts: {
  save: (patch: Partial<T>, o: { keepalive: boolean }) => Promise<'saved' | 'failed' | 'conflict'>;
  onState: (s: SaveState) => void; delayMs?: number; retryMs?: number;
}): { change(patch: Partial<T>): void; flush(o?: { keepalive: boolean }): void }
```

- [x] **Step 1:** Change the two e2e locators (findings 2 and 3): in R-41 use `page.getByLabel('Section title', { exact: true })` for the fill and the blur; in R-44 use `saved.locator('[data-content-type="bulletListItem"]')`.
- [x] **Step 2:** Write failing tests with fake timers, `delayMs` 800 and `retryMs` 3000:
  - Three changes within 800 ms make one save with the merged patch.
  - The state is `saving` as soon as `change` is called, not after the delay.
  - A change during a save starts a second save only after the first ends, and the state is not `saved` in between.
  - A failed save gives `failed`, keeps the patch, and retries after 3000 ms merged with newer changes.
  - A conflict gives `conflict` and stops saving.
  - `flush({ keepalive: true })` saves pending changes at once and passes `keepalive`; with nothing pending it does nothing.
- [x] **Step 3:** Run `npm test`. Expected: FAIL.
- [x] **Step 4:** Implement `createAutosaver`. Flush on blur, and with `keepalive` on `pagehide`. Browsers refuse `keepalive` bodies over 64 KB, so send larger ones without it.
- [x] **Step 5:** Build one `SaveStatus` per page with `role="status"`, showing the worst state across sections. Text: `Saving…`, `Saved`, `Save failed. Retrying…`, `Changed in another tab. Copy your text, then reload.` Nothing when idle. No text but the second may contain "saved", because the tests match it ignoring case.
- [x] **Step 6:** Build `SectionEditor` with `BlockNoteView`, loaded without server rendering. Readers get the same component with `editable={false}`. For the owner, a "Section title" input sits beside a visually hidden heading, and the region's name follows the input as it is typed. A blank title is not sent, and the last title returns on blur.
- [x] **Step 7:** Run `npm test`, and `npx playwright test -g "R-24|R-41|R-44|R-49"`. Expected: PASS.

### Task 7: Check and demo

- [x] **Step 1:** Run at the same time: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:e2e`. Expected: the first four pass; the nine slice 1 tests pass. Other tests may still fail, as their slices are not built.
- [x] **Step 2:** Set those nine to `green` in the REQUIREMENTS.md traceability table.
- [x] **Step 3:** Start `npm run dev:deck-source` and `npm run dev`. The author does this by hand:
  1. Sign up, sign out, sign in.
  2. Create an article from `https://fabrary.net/decks/TOL-VISERAI-A`; try a bad URL too.
  3. Add two sections, rename one, and write with bold, a heading, a list and a link.
  4. Type, close the tab at once, reopen: the text is there.
  5. Stop the app while typing, see "Save failed", start it again, and see "Saved".
  6. Open the public article in a private window: readable, with nothing to edit.
- [x] **Step 4:** On acceptance, set the nine to `accepted`. Commit when the author asks.

---

# Slices 2 to 7: task outline

**2. Full sections.** `Storage` interface with a local-disk version (put, get, delete). Upload: type taken from the file's bytes, 10 MB limit. `/images/<id>` route behind `canRead`. Delete section with its images and a pending save discarded. Collapse state in the page only, with the editor kept mounted. Card search and ranking; `[[` inline content with hover image, loaded for readers too. `[[` stores the card id. Block moves and deletes come from BlockNote; confirm its side menu and image panel match the test selectors.

**3. Deck record.** `result` table; `getResults` on `DeckSource`. Table assembly from legal heroes and results, 0-0 for the rest. Results fetched on create and on refresh only; a failed refresh keeps the old results and says so. Articles from slice 1 have no results until refreshed.

**4. Several decklists.** Custom decklist block with its form and error. Group cards by equipment and weapons, then pitch. Latest-list choice. Decklist rows follow blocks on save, including removal. List selector; the record updates without a reload.

**5. Google and password reset.** Google provider from the discovery URL, username step before anything else, and what happens when the Google email already has a password account. SMTP mail and reset pages; the same answer whether or not the email exists.

**6. Share and manage.** Title and visibility autosave. Delete with files. Public list query, newest first, with hero and format filters and the record. Profile page with public articles. Unit tests run `canRead` and the list queries against the same cases.

**7. Friends.** `friendship` table and its transitions, including two people requesting each other. `isFriend` passed into `canRead`. Friends' list and profile queries. Settings page.
