# Tome of Lotus: slice plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development or superpowers:executing-plans to implement slice 1 task by task. Steps use checkbox (`- [ ]`) syntax.

Date: 2026-12-31. Status: approved by the author on 2026-12-31 (Phase 4 gate in `docs/PROCESS.md`).

**Goal:** build 33 of the 34 requirements as seven slices (R-02 is postponed), each usable by hand in the browser.

**Architecture:** one Next.js app over Postgres, as in `docs/DESIGN.md`. Pages read through server modules that apply the access rules; autosave goes through a route handler; decks come through `DeckSource`.

**Tech stack:** Next.js 16.5, React 19.3, Drizzle + `pg`, Better Auth 1.7, BlockNote 0.59, Vitest, Playwright.

**Spec:** `docs/REQUIREMENTS.md` (what), `docs/DESIGN.md` (how, and the UI contract).

## Slices

| #   | Slice              | What the author can do at the demo                                                                     | Requirements                                         | Tests |
| --- | ------------------ | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ----- |
| 1   | Write in a journal | Sign up, create an article from a deck, add dated sections, write, reload, and find it all still there | R-01, R-03, R-11, R-12, R-24, R-40, R-41, R-44, R-49 | 9     |
| 2   | Full sections      | Delete, collapse, add images, reference cards, reorder blocks                                          | R-42, R-43, R-45, R-46, R-48                         | 5     |
| 3   | Deck record        | See the record against every hero and refresh it                                                       | R-10, R-50, R-53                                     | 3     |
| 4   | Several decklists  | Add a decklist block and switch the record between lists                                               | R-47, R-51, R-52                                     | 3     |
| 5   | Password reset     | Reset a password by email                                                                              | R-04                                                 | 1     |
| 6   | Share and manage   | Change title and visibility, delete, browse public articles and profiles                               | R-05, R-13, R-14, R-20, R-21                         | 5     |
| 7   | Friends            | Request, accept, decline, remove; share with friends                                                   | R-15, R-22, R-23, R-30, R-31, R-32, R-33             | 7     |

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

# Slice 2: full sections (accepted 2026-12-31)

Status: approved by the author on 2026-12-31. Build it as slice 1 was built: in the session with superpowers:executing-plans, starting at Task 8, with one fresh reviewer at the end and no commits until the author asks.

**At the demo the author can:** delete and collapse sections, add images with captions, reference cards with `[[`, and move or delete blocks.

**Requirements:** R-42, R-43, R-45, R-46, R-48. R-48's test already passes, because moving and deleting blocks come with the editor; here it is only checked by hand.

## Findings

Checked on 2026-12-31 in BlockNote 0.59.0 and card data v8.2.0.

1. **R-45's test must click the image before "Edit caption".** After an insert, the cursor moves to the next text block, and the caption button shows only while the image is selected. What the test checks stays the same.
2. **A section deleted in another tab now matters.** Saves to it get 404, which today shows "Save failed. Retrying…" forever. It gets its own state and message.
3. **4862 cards share 3103 names**, one card per pitch. The search lists each name once. Seven names have accents ("Potion of Déjà Vu"), so typing without them must match.
4. **A card reference stores the card's id and name, never an image address.** A stored address could be pointed at any site, which readers would then load.

## Decisions

- **Upload only.** The "Embed" tab, which takes any web address, is left out: R-45 asks for uploads.
- **Removing an image block keeps its file**, so undo works. Deleting the section removes the files that no other section of the owner's articles uses. Slice 6 removes the rest with the article.
- **`image.owner_id` is dropped from the design.** The article already has the owner.

## Review focus (slice 2)

1. The author deletes a section while its last edit is unsaved: the edit is dropped, with no error and no retry. (Task 8)
2. A file is renamed to `.png`, or is an SVG, or is over 10 MB: refused with a message that says what is allowed. (Tasks 10, 11)
3. A stranger opens the address of an image in a private article: 404, the same as an image that does not exist. (Task 10)
4. The author reloads while an image is uploading: the browser asks first. (Task 11)
5. The author searches with accents left out, a curly apostrophe or `%`: matches are by plain text. (Task 12)

**Not covered:** an image pasted from one article into another follows the first article's visibility, so readers of the second may not see it. Leaving the article for another page of the app during an upload loses that image.

## Files

| Path                                                                                            | Responsibility                                          |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `src/components/ConfirmDialog.tsx`                                                              | Dialog with "Cancel" and "Delete"; slice 6 reuses it    |
| `src/components/SectionFrame.tsx`                                                               | Section header, date and collapse, for owner and reader |
| `src/server/storage.ts`                                                                         | `Storage` interface and the local-disk version          |
| `src/server/images.ts`, `src/server/image-type.ts`                                              | Save, read and delete images; type from bytes           |
| `src/app/api/articles/[id]/images/route.ts`, `src/app/images/[id]/route.ts`                     | Upload; serve                                           |
| `src/lib/card-search.ts`, `src/app/api/cards/route.ts`, `src/app/api/cards/[id]/image/route.ts` | Rank names; search; card image                          |
| `src/components/CardReference.tsx`                                                              | Inline reference with hover image                       |
| `src/components/SectionEditor.tsx`                                                              | Gains the image block, upload and `[[` menu             |

### Task 8: Delete a section (R-42)

**Files:** create `ConfirmDialog`; modify `src/server/sections.ts`, `src/app/actions/sections.ts`, `src/lib/autosave.ts`, `src/lib/section-store.ts`, `SaveStatus`, `EditableSections`.

**Produces:**

```ts
deleteSection(viewer: Viewer, id: string): Promise<boolean>
deleteSectionAction(id: string): Promise<boolean>
type SaveOutcome = /* existing */ | 'deleted';
// on the autosaver:
stop(): void
// on the stores registry:
remove(sectionId: string): void
ConfirmDialog(props: { question: string; onConfirm: () => void; onCancel: () => void })
```

- [x] **Step 1:** Write failing tests:
  - `deleteSection` by the owner removes the row and leaves the article's other sections. A stranger, a signed-out visitor, an unknown id and `not-a-uuid` give `false` and remove nothing.
  - Autosaver: after `stop()`, a waiting change is never saved, and a save in flight that fails is not retried. A `deleted` outcome stops saving and keeps the text.
  - Store: a 404 gives `deleted` (the existing case expects `failed`; change it). After `remove(id)` with unsaved text, `isSafeToLeave()` is true, no request follows, and nothing is left in storage.
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Implement. In `severity`, `deleted` ranks with `conflict`. Its text: `This section was deleted in another tab. Copy your text to keep it.`
- [x] **Step 4:** Add a "Delete section" button to the owner's section header. It opens `ConfirmDialog`, a native `<dialog>` opened with `showModal()`, asking `Delete "<title>" and everything in it?`. On success call `remove(id)`, then the action's `refresh()` updates the page. On failure the section stays, with an alert.
- [x] **Step 5:** Run `npm test`, and `npx playwright test -g "R-42"`. Expected: PASS.

### Task 9: Collapse and expand (R-43)

**Files:** create `SectionFrame`; modify `EditableSections`, `ReadOnlySections`.

**Produces:** `SectionFrame(props: { name: string; createdOn: string; title: ReactNode; actions?: ReactNode; children: ReactNode; onBlur?: () => void })`, holding the collapsed state.

- [x] **Step 1:** Add an e2e test, `R-43 a reader collapses a section, and it is open again after a reload`, and check that it and R-43 fail.
- [x] **Step 2:** Build `SectionFrame` and use it in both lists. The toggle button is named "Collapse" or "Expand" and has `aria-expanded`. Clicking the header outside the title field and buttons toggles too. The body is hidden with the `hidden` attribute, not unmounted, so the editor keeps its text and undo history.
- [x] **Step 3:** Run `npx playwright test -g "R-(24|40|41|43) "`. Expected: PASS.

### Task 10: Store and serve images

**Files:** create `src/server/storage.ts`, `image-type.ts`, `images.ts`, the two image routes, a migration; modify `src/db/schema.ts`, `src/server/sections.ts`, `playwright.config.ts`, `docs/DESIGN.md`.

**Produces:**

```ts
interface Storage {
  put(key: string, bytes: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
}
localStorage(directory: string): Storage          // UPLOAD_DIR, default 'uploads'
imageType(bytes: Uint8Array): 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif' | null
saveImage(viewer: Viewer, articleId: string, bytes: Uint8Array, storage: Storage):
  Promise<{ ok: true; id: string } | { ok: false; reason: 'not-found' | 'type' | 'size' }>
readImage(viewer: Viewer, id: string, storage: Storage): Promise<{ mime: string; bytes: Uint8Array } | null>
imageIdsIn(content: Block[]): string[]            // ids in '/images/<id>' urls, at any depth
```

Table `image`: `id`, `article_id` (cascade), `mime`, `bytes` (integer size), `created_at`. The id is also the storage key.

- [x] **Step 1:** Write failing tests:
  - `imageType` recognises the first bytes of each of the four types; gives `null` for an SVG, HTML, an empty file and a RIFF file that is not WebP.
  - Local storage returns what was put, `null` for an unknown key, and refuses a key that is not a UUID, so no key can leave the directory.
  - `saveImage` by the owner stores the bytes and a row. A non-owner gets `not-found`, an SVG `type`, 10 MB plus one byte `size`; none of them stores a file or a row.
  - `readImage` follows the article: a public one for anyone; a private one for its owner and `null` for a stranger; `null` for an unknown id.
  - `deleteSection` deletes the files and rows of images only that section uses, and keeps one that another section also uses.
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Implement. Write the file before the row, and delete the file if the row fails.
- [x] **Step 4:** Build the routes. `POST /api/articles/<id>/images` takes form field `file` and answers 201 `{ url: '/images/<id>' }`, 401, 404, 413 or 415; refuse a `content-length` over 11 MB before reading the body. `GET /images/<id>` sends the stored type, `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-cache`; `null` is 404.
- [x] **Step 5:** Set `UPLOAD_DIR: 'test-results/uploads'` in `playwright.config.ts`. Update the `image` table in DESIGN.md.
- [x] **Step 6:** Run `npm test` and `npm run db:prepare`. Expected: PASS.

### Task 11: Image block (R-45)

**Files:** modify `SectionEditor`, `EditableSections`, `src/lib/section-store.ts`, `e2e/sections.spec.ts`.

**Consumes:** `POST /api/articles/<id>/images`.

**Produces:** `track<T>(work: Promise<T>): Promise<T>` on the stores registry; `SectionEditor` gains `upload?: (file: File) => Promise<string>`.

- [x] **Step 1:** In R-45, click the image before "Edit caption". Add an e2e test, `R-45 a file that is not an image is refused`: upload a text file named `fake.png`, expect `Upload failed. Use a PNG, JPEG, WebP or GIF up to 10 MB.` and no image.
- [x] **Step 2:** Write failing store tests for `track`: while work is pending `state()` is `saving` and `isSafeToLeave()` is false; both clear when it ends, also when it fails; `settle()` waits for it.
- [x] **Step 3:** Run `npm test`. Expected: FAIL.
- [x] **Step 4:** Implement `track`. Add `image` to the editor's schema, `uploadFile` wrapped in `track`, a `FilePanelController` whose only tab is upload, and the message above as the dictionary's `upload_error`.
- [x] **Step 5:** Run `npm test`, and `npx playwright test -g "R-45"`. Expected: PASS.

### Task 12: Card references (R-46)

**Files:** create `src/lib/card-search.ts`, the two card routes, `CardReference`; modify `src/server/cards.ts`, `SectionEditor`.

**Produces:**

```ts
type CardName = { id: string; name: string };
rankCards(cards: CardName[], query: string, limit?: number): CardName[]   // limit 10
searchCards(query: string): Promise<CardName[]>
cardImageUrl(id: string): Promise<string | null>
```

Inline content `cardReference` with props `cardId` and `name`, and no content of its own.

- [x] **Step 1:** Write failing tests:
  - `rankCards`: names starting with the query come first, then names with a word starting with it, then names containing it; alphabetical within each. `deja vu` finds `Potion of Déjà Vu`; a curly apostrophe finds a straight one; `%` finds nothing unless a name has it. An empty query gives the first ten names.
  - `searchCards` lists a name printed in three pitches once, with the id of its lowest pitch.
  - `cardImageUrl` gives `null` for an unknown id and for a card without an image.
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Implement. Compare text after `normalize('NFD')`, with combining marks removed, lower case and straight apostrophes. `GET /api/cards?q=` answers `CardName[]`; `GET /api/cards/<id>/image` redirects to the image, or 404. Card data is public, so neither needs a sign-in.
- [x] **Step 4:** Add a `SuggestionMenuController` with `triggerCharacter="[["`. Picking a card inserts the reference and a space. `CardReference` shows the name; on hover and keyboard focus it shows the image with the name as alt text, in a portal kept inside the window. If the image fails to load, only the name shows.
- [x] **Step 5:** Run `npm test`, and `npx playwright test -g "R-46"`. Expected: PASS.

### Task 13: Check and demo

- [x] **Step 1:** Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` together, then `npm run test:e2e`. Expected: every slice 1 and slice 2 test passes; only tests of slices 3 to 7 fail.
- [x] **Step 2:** One fresh reviewer checks the slice against this plan. Fix what matters, each with a test that failed first.
- [x] **Step 3:** Set the five requirements to `green` in REQUIREMENTS.md.
- [x] **Step 4:** The author does this by hand:
  1. Delete a section: cancel first, then confirm. Reload.
  2. Collapse and expand by the button and by the header.
  3. Type `/image`, upload a screenshot, add a caption. Try a file that is not an image. Reload.
  4. Type `[[` and part of a card name, pick it, and hover over it.
  5. Move a block with Ctrl+Shift+Up, by dragging, and delete one from its menu. Reload.
  6. Open the public article in a private window: images and card hovers work, with nothing to edit.
- [x] **Step 5:** On acceptance, set the five to `accepted`. Commit when the author asks.

---

# Slice 3: deck record (accepted 2026-12-31)

Status: written on 2026-12-31 and built straight after, at the author's request. Build it as slices 1 and 2 were built: in the session, one fresh reviewer at the end, no commits until the author asks.

**At the demo the author can:** see the deck's wins and losses against every legal hero, and refresh them.

**Requirements:** R-10, R-50, R-53. All of it runs against the fake deck source; the real one is still undecided.

## Findings

Checked on 2026-12-31 in card data v8.2.0 and the local database.

1. **Classic Constructed has 44 legal heroes**, so the full table would push the sections far down the page. No two heroes share a name, so results can be matched by name.
2. **"No games" and "never fetched" look the same in the design's tables.** Articles from slice 1, and any article whose results fail to load, would show 0-0 everywhere as if that were the record. The list has to remember when its results were fetched.

## Decisions

- **`decklist.results_fetched_at` replaces `result.fetched_at`.** Empty means never fetched, and the page says "Results have not been fetched yet."
- **A deck whose results fail to load still creates the article.** R-11 refuses only decks that cannot be read; the owner can refresh later.
- **Heroes with games come first**, most games first, then the rest by name. The table scrolls inside its own box.
- **Any hero with games is listed**, not only retired ones. A hero banned after the games were played would otherwise vanish with them.
- **A refresh does not change the article's last-updated date.** Nothing was written, and R-14 sorts by that date.
- **No list selector yet.** It belongs to R-52, in slice 4. Until then the current list is the creation list.

## Review focus (slice 3)

1. The source is down during a refresh: the old results stay and the page says so. (Tasks 15, 16)
2. The source has the deck but not its results: the article is created, and the page says the results are missing. (Task 15)
3. An opponent disappears from the source: the refresh removes the old row too. (Task 15)
4. The same opponent comes twice in one answer: the games are added up. (Task 15)
5. "Refresh results" is clicked in two tabs at once: both work, with no error. (Task 15)

**Not covered:** games against a hero name that is not in the card data are left out of the table, with a warning in the server log only. How the real source spells names is not known yet; look at this again when it is chosen.

## Files

| Path                                                    | Responsibility                                |
| ------------------------------------------------------- | --------------------------------------------- |
| `src/db/schema.ts`, `drizzle/`                          | `result` table; `decklist.results_fetched_at` |
| `src/server/deck-source.ts`                             | Gains `getResults`                            |
| `src/server/record.ts`                                  | Save, refresh and read a list's record        |
| `src/server/articles.ts`                                | Fetches results when an article is created    |
| `src/app/actions/record.ts`                             | Refresh action                                |
| `src/components/RecordTable.tsx`, `RefreshResults.tsx`  | Table for everyone; button for the owner      |
| `e2e/fake-deck-source/server.mjs`, `e2e/support/app.ts` | A way to make the results fail                |

### Task 14: Results from the deck source

**Files:** modify `src/server/deck-source.ts`, `src/server/deck-source.test.ts`, `src/server/articles.test.ts`.

**Produces:**

```ts
type HeroResult = { opponentHero: string; wins: number; losses: number };
type ResultsResult = { ok: true; results: HeroResult[] } | { ok: false };
// on DeckSource:
getResults(deckId: string): Promise<ResultsResult>
```

- [x] **Step 1:** Write failing tests: `getResults('A')` gives `{ ok: true, results }` from `/decks/A/results`; an unknown deck and an unreachable source give `{ ok: false }`.
- [x] **Step 2:** Run `npm test`. Expected: FAIL, `getResults` is not a function.
- [x] **Step 3:** Implement, sharing the fetch with `getDeck`.
- [x] **Step 4:** Run `npm test`. Expected: PASS.

### Task 15: Store and read the record

**Files:** create `src/server/record.ts`, `src/server/record.test.ts`, a migration; modify `src/db/schema.ts`, `src/server/articles.ts`, `src/server/articles.test.ts`, `docs/DESIGN.md`.

**Consumes:** `DeckSource.getResults`, `getEditableArticle`.

**Produces:**

```ts
type RecordRow = { heroId: string; hero: string; wins: number; losses: number };
type RecordView = { listId: string; listName: string; isFetched: boolean; rows: RecordRow[] };
saveResults(tx: Transaction, listId: string, results: HeroResult[]): Promise<void>
getRecord(article: { id: string; format: string }): Promise<RecordView>
refreshResults(viewer: Viewer, listId: string, source: DeckSource): Promise<boolean>
```

Table `result`: `decklist_id` (cascade), `opponent_hero_card_id`, `wins`, `losses`; primary key on the first two.

- [x] **Step 1:** Write failing tests:
  - `getRecord`: a legal hero with games shows them; one without shows 0-0; a retired hero and a hero of another format are absent without games and present with them; a card that is not a hero is absent. Heroes with games come first, most games first, then by name.
  - `getRecord` on a list never fetched gives `isFetched: false`; after a fetch with no games, `true`.
  - `refreshResults` by the owner replaces the results, and an opponent no longer in the answer goes back to 0-0. The same opponent twice is added up. An unknown hero name is skipped and the others are saved.
  - A failing source gives `false` and keeps the old results. A stranger, a signed-out visitor, an unknown id and `not-a-uuid` give `false`, and the source is not asked.
  - Two refreshes at once both give `true`. A refresh leaves `article.updated_at` as it was.
  - `createArticle` saves the deck's results; with a source whose results fail it still creates the article, with `isFetched: false`.
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Change the schema and run `npm run db:generate`.
- [x] **Step 4:** Implement. `saveResults` updates the `decklist` row first, so two refreshes wait for each other, then deletes and inserts. `getRecord` is one query: heroes left-joined to the list's results. Fetch from the source before opening a transaction.
- [x] **Step 5:** Update the data model and "Decklists and the record table" in DESIGN.md.
- [x] **Step 6:** Run `npm test` and `npm run db:prepare`. Expected: PASS.

### Task 16: Record table and refresh button (R-10, R-50, R-53)

**Files:** create `src/app/actions/record.ts`, `RecordTable`, `RefreshResults`; modify the article page, `globals.css`, `e2e/fake-deck-source/server.mjs`, `e2e/support/app.ts`, `e2e/record.spec.ts`.

**Consumes:** `getRecord`, `refreshResults`.

**Produces:** `refreshResultsAction(listId: string): Promise<boolean>`; `RecordTable(props: { record: RecordView; canRefresh: boolean })`; `RefreshResults(props: { listId: string })`; `failResults(deckId: string): Promise<void>` in `e2e/support/app.ts`.

- [x] **Step 1:** Add an e2e test, `R-53 a failed refresh keeps the old results`: register a deck with a 1-0, create a public article, make the results fail, refresh, and expect the alert and still `1-0`. A reader of the same article sees the table and no "Refresh results". The fake source answers 503 for results set to `null`.
- [x] **Step 2:** Build the table between the article head and the sections: heading "Record", text `Current list: <deck name>`, and a table named "Record" with columns "Hero" and "W-L", the hero as the row header.
- [x] **Step 3:** Build the button, for the owner only and disabled while it works. On failure an alert says `The results could not be refreshed. Try again later.`
- [x] **Step 4:** Run `npx playwright test -g "R-(10|50|53) "`. Expected: PASS.

### Task 17: Check and demo

- [x] **Step 1:** Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`, then `npm run test:e2e` alone. Expected: every test of slices 1 to 3 passes; only tests of slices 4 to 7 fail.
- [x] **Step 2:** One fresh reviewer checks the slice against this plan. Fix what matters, each with a test that failed first.
- [x] **Step 3:** Set the three requirements to `green` in REQUIREMENTS.md.
- [x] **Step 4:** The author does this by hand:
  1. Open the article from slice 1: the page says its results have not been fetched. Click "Refresh results".
  2. Create an article from `https://fabrary.net/decks/TOL-VISERAI-A`: Dorinthea 3-1 and Bravo 1-2 come first, everyone else is 0-0.
  3. Create one from `https://fabrary.net/decks/TOL-VISERAI-B`: Kano, a retired hero, is listed at 0-2.
  4. Stop the deck source and refresh: an error shows and the results stay. Start it again and refresh.
  5. Open the public article in a private window: the table is there, the button is not.
- [x] **Step 5:** On acceptance, set the three to `accepted`. Commit when the author asks.

---

# Slice 4: several decklists (accepted 2026-12-31)

Status: written on 2026-12-31 and built straight after, at the author's request. Build it as slices 1 to 3 were built: in the session, one fresh reviewer at the end, no commits until the author asks.

**At the demo the author can:** add a decklist block to a section, see its cards, and switch the record between lists.

**Requirements:** R-47, R-51, R-52. All of it runs against the fake deck source; the real one is still undecided.

## Findings

Checked on 2026-12-31 against the code of slice 3 and BlockNote 0.59.

1. **Deleting a list's row when its block goes would break undo.** Autosave runs 800 ms after a deletion, so Ctrl+Z would bring back a block whose cards are gone. Cutting a block and pasting it into another section has the same problem.
2. **A stored `section_id` and `block_id` cannot describe a copied block**, which is in two places. The section content already says where each list is.
3. **R-52's `getByLabel('List')` also matches the group "Decklist …"**, because Playwright matches part of a label. The locator becomes exact; what it checks does not change.
4. **R-51's test reloads right after clicking "Add decklist"**, before the deck can have been read. The helper `addDecklistBlock` has to wait for the deck or an error.

## Decisions

- **The content decides which lists an article has.** A decklist block holds a list id. The article's lists are its creation list plus every list named in its sections. `decklist.section_id` and `block_id` go; `is_creation_list` marks the first one. This changes DESIGN.md.
- **A removed list keeps its row** until the article is deleted, so undo and cut-and-paste work. Readers are never sent it.
- **Every list's record is sent with the page**, so switching needs no request. A record is about 45 short rows.
- **The browser refreshes the page's data after a save that changed the lists**, so the record follows adding, moving, removing and undoing.
- **"Refresh results" refreshes the list being shown.** A new current list switches the table back to the current one.
- **Cards with a colour go under their pitch**, even when they are equipment. The rest go under "Equipment and weapons", or "Other" when they are neither.
- **A deck of another hero or format is accepted.** The requirements do not forbid it; the table keeps the heroes of the article's format.

## Review focus (slice 4)

1. A decklist block is removed and the removal undone: its cards and record come back. (Task 21)
2. The same deck is added again after changes, under the same name: the selector tells the two apart by section title. (Task 19)
3. A block is copied into another article: its owner gets the form with the URL filled in; readers see nothing. (Task 21)
4. A removed list is not sent to readers, in the cards or in the record. (Tasks 18, 19)
5. The deck is readable but its results are not: the list is added and the page says the results are missing. (Task 18)

**Not covered:** two lists with the same name in the same section, or in sections with the same title, look the same in the selector. After a section is renamed, the selector shows its old title until the page is loaded again.

## Files

| Path                                                | Responsibility                                         |
| --------------------------------------------------- | ------------------------------------------------------ |
| `src/lib/list-ids.ts`                               | Which lists the content names, in order                |
| `src/lib/deck-groups.ts`                            | Group a deck's cards for display                       |
| `src/server/decklists.ts`                           | Read a deck from the source, store it, list it         |
| `src/server/record.ts`                              | Records of all lists, newest first                     |
| `src/app/actions/decklists.ts`                      | Add action                                             |
| `src/components/DecklistBlock.tsx`, `Decklists.tsx` | The block with its form; the lists the blocks can show |
| `src/components/RecordTable.tsx`                    | Gains the selector                                     |
| `src/lib/section-store.ts`, `SaveStatus`            | Say when a save changed the lists; refresh the page    |

### Task 18: Lists on the server

**Files:** create `src/lib/list-ids.ts`, `src/lib/deck-groups.ts`, `src/server/decklists.ts`, a test beside each, `src/app/actions/decklists.ts`, a migration; modify `src/db/schema.ts`, `src/server/articles.ts`, `src/test/db.ts`, `docs/DESIGN.md`.

**Consumes:** `DeckSource`, `findHero`, `saveResults`, `getEditableArticle`.

**Produces:**

```ts
// src/lib/list-ids.ts: document order, nested blocks included, invalid ids left out
listIdsIn(content: Block[]): string[]
// src/lib/deck-groups.ts
type DeckGroup = { title: string; cards: { name: string; quantity: number; cardId: string | null }[] };
groupCards(cards: DeckCard[], known: { id: string; name: string; pitch: number | null; types: string[] }[]): DeckGroup[]
// src/server/decklists.ts
type DecklistView = { id: string; name: string; url: string; groups: DeckGroup[] };
type ReadDeck = { url: string; deck: Deck; heroId: string; results: ResultsResult };
const unreadableDeck = 'That deck could not be read. Check the Fabrary URL.';
readDeck(url: string, source: DeckSource): Promise<ReadDeck | null>
insertList(tx: Transaction, articleId: string, read: ReadDeck, isCreationList: boolean): Promise<string>
type AddDecklistResult = { ok: true; list: DecklistView } | { ok: false; reason: 'unreadable' | 'not-allowed' };
addDecklist(viewer: Viewer, articleId: string, url: string, source: DeckSource): Promise<AddDecklistResult>
listDecklists(articleId: string): Promise<DecklistView[]>
// src/app/actions/decklists.ts
addDecklistAction(articleId: string, url: string): Promise<AddDecklistResult>
```

- [x] **Step 1:** Write failing tests:
  - `listIdsIn`: two blocks give their ids in order; a nested block counts; an empty id, `not-a-uuid`, and a `listId` on another block type do not.
  - `groupCards`: titles in the order `Equipment and weapons`, `Red`, `Yellow`, `Blue`, `Other`, empty groups left out; each colour gets the card of its own pitch; equipment with a colour goes under the colour; an unknown card keeps its name with `cardId: null`.
  - `addDecklist` by the owner stores the list with `isCreationList: false` and its results. A failing `getResults` still adds it. An unreadable deck, an unknown hero, a stranger and a signed-out visitor give `ok: false` and store nothing; the last two never reach the source.
  - `listDecklists` gives only the lists of that article.
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Change the schema and run `npm run db:generate`. Edit the migration so existing rows get `is_creation_list = true`: before this slice every row is a creation list.
- [x] **Step 4:** Implement; `createArticle` uses `readDeck` and `insertList`. Update DESIGN.md.
- [x] **Step 5:** Run `npm test`. Expected: PASS.

### Task 19: Records of all lists (R-51, R-52)

**Files:** modify `src/server/record.ts`, `src/server/record.test.ts`, `src/server/articles.test.ts`.

**Consumes:** `listIdsIn`, `SectionView`.

**Produces:**

```ts
type ListRecord = { listId: string; name: string; label: string; isFetched: boolean; rows: RecordRow[] };
// newest first: [0] is the current list, the creation list is last
getRecords(article: { id: string; format: string }, sections: Pick<SectionView, 'title' | 'content'>[]): Promise<ListRecord[]>
```

It replaces `getRecord` and `RecordView`.

- [x] **Step 1:** Move the `getRecord` tests to `getRecords(...)[0]`, and write failing ones:
  - no blocks: only the creation list; list B in section 4 of 4: B first; blocks in sections 1 and 3: section 3's first; two in one section: the lower one first.
  - a list in two places counts once, at its last place. A list no block names, and a list of another article, are absent.
  - each list has its own rows: a retired hero shows only on the list with games against that hero.
  - `label` is the name; when two lists share a name it is `<name> · <section title>`, and `<name> · first list` for the creation list.
- [x] **Step 2:** Run `npm test`. Expected: FAIL.
- [x] **Step 3:** Implement with three queries: the lists, the heroes that are legal or have results on them, and the results.
- [x] **Step 4:** Run `npm test`. Expected: PASS.

### Task 20: Selector (R-52)

**Files:** modify `RecordTable`, `RefreshResults`, the article page, `globals.css`, `e2e/record.spec.ts`.

**Produces:** `RecordTable(props: { records: ListRecord[]; canRefresh: boolean })`, a client component.

- [x] **Step 1:** Build the "List" selector, shown when there is more than one list; the first option ends in ` (current)`. `Current list: <deck name>` always names the current list. The page gives the table `key={records[0].listId}`, so a new current list resets the choice.
- [x] **Step 2:** Make R-52's locator `getByLabel('List', { exact: true })`.

### Task 21: Decklist block (R-47)

**Files:** create `DecklistBlock`, `Decklists`; modify `SectionEditor`, `EditableSections`, `ReadOnlySections`, the article page, `src/lib/section-store.ts`, `src/lib/section-store.test.ts`, `SaveStatus`, `globals.css`, `e2e/support/app.ts`, `e2e/sections.spec.ts`.

**Consumes:** `addDecklistAction`, `listDecklists`, `listIdsIn`.

**Produces:** `subscribeToLists(listener: () => void): () => void` on the stores registry; `DecklistsProvider(props: { lists: DecklistView[]; articleId?: string; children: ReactNode })`, where `articleId` allows adding.

Block type `decklist`, no content, props `listId` and `url`, both `''` by default.

- [x] **Step 1:** Write failing store tests: a save that adds, removes or reorders list ids calls the listener once, after the save lands; a save of text or title does not; a failed save does not until it succeeds; an unsent draft with a new list does after a reload.
- [x] **Step 2:** Implement it; `SaveStatus` calls `router.refresh()`. Run `npm test`. Expected: PASS.
- [x] **Step 3:** Write e2e tests:
  - `R-47 a removed decklist comes back with undo`: remove the block, expect the creation list as current, undo, expect the cards and the list back, without a reload.
  - `R-47 a reader sees the decklist and no form`: with one filled block and one left empty, a reader sees the group and no "Fabrary deck URL".
  - `R-47 a decklist copied to another article asks for the deck again`: the form shows with the URL filled in.
  - `addDecklistBlock` waits until the group or an alert shows.
- [x] **Step 4:** Build the block. Filled: a group named `Decklist <deck name>`, a link "Open on Fabrary", and one heading and list per group with images and counts. Not filled, for the owner: the form with "Fabrary deck URL" and "Add decklist", disabled while it works; on failure an alert with the `unreadableDeck` text. Not filled, for a reader: nothing. Adding goes through `browserStores.track`. The slash menu gains "Decklist" and puts the cursor in the URL field.
- [x] **Step 5:** `forReader` in `src/server/decklists.ts` gives readers only the lists the sections name, and empties blocks that name any other; the owner gets all of them, for undo.
- [x] **Step 6:** Run `npx playwright test -g "R-(47|50|51|52|53) "`. Expected: PASS.

### Task 22: Check and demo

- [x] **Step 1:** Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`, one after the other, then `npm run test:e2e` alone. Expected: every test of slices 1 to 4 passes; only tests of slices 5 to 7 fail.
- [x] **Step 2:** One fresh reviewer checks the slice against this plan. Fix what matters, each with a test that failed first.
- [x] **Step 3:** Set the three requirements to `green` in REQUIREMENTS.md. Run `npm run db:prepare` for the local database.
- [x] **Step 4:** The author does this by hand:
  1. Open an article made from `https://fabrary.net/decks/TOL-VISERAI-A`. In a section type `/decklist`, press Enter, paste `https://fabrary.net/decks/TOL-VISERAI-B` and click "Add decklist". The cards show by pitch, and the record switches to Viserai Aggro v2.
  2. Pick "Viserai Arcane Midrange" under "List": Dorinthea goes from 5-0 to 3-1. Switch back.
  3. Delete the block with its side menu: the record goes back to the first list. Press Ctrl+Z: both return.
  4. Add a decklist with `https://fabrary.net/decks/NOPE`: an error shows and the current list stays.
  5. Reload, then open the public article in a private window: cards and selector are there, the form and the refresh button are not.
- [x] **Step 5:** On acceptance, set the three to `accepted`. Commit when the author asks.

---

# Slice 5: password reset (accepted 2026-12-31)

Status: written and built on 2026-12-31, at the author's request, in the session with one fresh reviewer at the end. No commits until the author asks. It first included sign-in with Google (R-02); the author postponed that on the same day and it was removed.

**At the demo the author can:** reset a forgotten password from an email.

**Requirements:** R-04. Locally, mail goes to Mailpit.

## Findings

1. **R-04's test opened another page right after clicking "Reset password"**, before the server could have answered. It waits for the confirmation.
2. **The sign-in page also has an "Email" field**, so a test that types too early fills the wrong one. The helper waits for the new page.
3. **Better Auth ends only the reset link that was used.** Links from earlier emails have to be ended by us.

## Decisions

- **A reset ends every open session** of the account and the links of earlier emails, so someone who knew the old password is out.
- **"Forgot password" gives the same answer, equally fast, for any email.** The mail is sent after the response, so a mail failure shows only in the server log; the page says to try again if nothing arrives.
- **Nodemailer** is the one new dependency.

## Review focus (slice 5)

1. A reset link is opened twice, or after an hour: the page says so and offers a new one. (Task 24)
2. Two links were asked for: using one ends the other. (Task 24)
3. A password reset while another browser is signed in: that browser is signed out. (Task 24)

**Not covered:** no test opens an expired link; it takes the same path as a used one.

## Files

| Path                                                                                             | Responsibility                            |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `src/server/auth.ts`, `src/server/mail.ts`                                                       | Reset rules; send one text mail over SMTP |
| `src/lib/auth-errors.ts`                                                                         | Messages for the forms                    |
| `src/components/SingleFieldForm.tsx`                                                             | One field, its error and a button         |
| `ForgotPasswordForm`, `ResetPasswordForm`, `src/app/forgot-password/`, `src/app/reset-password/` | The two pages                             |

### Task 23: Messages and the shared form

**Produces:**

```ts
// src/lib/auth-errors.ts: the message to show, or undefined when it worked; a lost connection is an error too
authError(request: Promise<{ error: { code?: string } | null }>): Promise<string | undefined>
// src/components/SingleFieldForm.tsx
SingleFieldForm(props: { label: string; type: 'text' | 'email' | 'password'; autoComplete: string; button: string; submit: (value: string) => Promise<string | undefined> })
```

- [x] **Step 1:** Write failing tests for `authError` and for the messages of `INVALID_TOKEN` and `PASSWORD_TOO_LONG`.
- [x] **Step 2:** Implement; `AuthForm` uses `authError`.

### Task 24: Password reset (R-04)

**Produces:** `sendMail(mail: { to: string; subject: string; text: string }): Promise<void>`, from `SMTP_HOST` and `SMTP_PORT`.

- [x] **Step 1:** Write e2e tests beside R-04's: an unknown email gets the same answer and no mail; a link works once; a reset ends the links of earlier emails; a reset signs out other browsers.
- [x] **Step 2:** Configure `sendResetPassword` (sent with `after`), `revokeSessionsOnPasswordReset` and `onPasswordReset`.
- [x] **Step 3:** Build the pages with the labels of the UI contract, and update DESIGN.md.

### Task 25: Check and demo

- [x] **Step 1:** Run the unit tests, type check, lint, build and the full e2e suite. Expected: only tests of slices 6 and 7 fail.
- [x] **Step 2:** One fresh reviewer checks the slice.
- [x] **Step 3:** Set R-04 to `green` in REQUIREMENTS.md.
- [x] **Step 4:** The author does this by hand:
  1. Sign up with an email and password, and sign out.
  2. Click "Forgot password", enter that email, open http://localhost:8025, follow the link and set a new password. The old one no longer works, the new one does.
  3. Follow the same link again: it no longer works.
- [x] **Step 5:** On acceptance, set R-04 to `accepted`. Commit when the author asks.

---

# Slice 6: share and manage (accepted 2026-12-31)

Status: written on 2026-12-31 and built straight after, at the author's request, in the session with one fresh reviewer at the end. No commits until the author asks.

**At the demo the author can:** rename an article and change who sees it, delete it, browse and filter public articles, and open a profile without signing in.

**Requirements:** R-05, R-13, R-14, R-20, R-21.

## Findings

1. **An image block can be copied into another article** of the same owner, but the image belongs to the first. Deleting the first with everything it owns would take a picture out of the second.
2. **Which list is current is decided from section content** (slice 4), in `findLists`. A second version of that rule in SQL for the public cards would drift from it.
3. **R-43's mouse test failed now and then** because `page.mouse` does not scroll: with the section below the window the press missed the title. The test scrolls first; the app was right.

## Decisions

- **Title and visibility save like sections do**, through the same registry: same status, retries, flush on leaving, and draft across a reload. Two tabs do not conflict: the last save wins, because a title is not text one can lose much of. `article.settings_updated_at` keeps a draft from an earlier visit from undoing a later save.
- **A visibility change is sent at once**; a title after the usual pause. An empty title is not saved, and the old one returns on leaving the field.
- **After such a save the page's data is refreshed**, so lists and cached pages do not show the old title.
- **Deleting an article moves images that the owner's other articles still show** to one of those articles, and removes the rest with their files. This changes DESIGN.md.
- **All public articles are sent with the main page and filtered in the browser.** The filters offer the heroes and formats that occur. Paging is not in the requirements.
- **A card shows the current list's total**, or "No results yet" when they were never fetched.
- **A profile shows its owner everything they own**, with the visibility on whatever is not public. The username in the header links to it.
- **Titles have at most 200 characters** at creation too, as section titles do.

## Review focus (slice 6)

1. The title is cleared and left: the old title returns, and a visibility change still saves. (Task 28)
2. A title is typed and the page reloaded, or left for the main page, at once: the new title shows. (Task 28)
3. A deleted article's image is also used in another article: it still shows there. (Task 26)
4. The current list comes from a decklist block, or was never fetched: the card follows it. (Task 27)
5. A profile URL is typed in capitals, or for nobody: it opens, or is a 404. (Tasks 27, 29)

**Not covered:** with a save still failing or in conflict, deleting that article from the main page leaves the save warning up until the page is reloaded. An image copied from another article still follows that article's visibility, so making the first private hides it from readers of the second.

## Files

| Path                                                                | Responsibility                                       |
| ------------------------------------------------------------------- | ---------------------------------------------------- |
| `src/lib/title.ts`                                                  | The rule for titles, shared by articles and sections |
| `src/server/access.ts`                                              | Gains the read rule as SQL                           |
| `src/server/articles.ts`                                            | Gains update and delete                              |
| `src/server/article-lists.ts`                                       | Public and profile lists, with records               |
| `src/server/record.ts`                                              | Gains the totals of current lists                    |
| `src/server/users.ts`                                               | Find a user by username                              |
| `src/app/api/articles/[id]/route.ts`, `src/app/actions/articles.ts` | Save settings; delete                                |
| `src/lib/section-store.ts`                                          | Gains a store for an article's settings              |
| `ArticleSettings`, `DeleteArticle`, `ArticleCard`, `PublicArticles` | The controls and the lists                           |
| `src/app/u/[username]/page.tsx`                                     | Profile page                                         |

### Task 26: Change and delete on the server (R-13, R-20)

**Produces:**

```ts
// src/lib/title.ts
maxTitleLength = 200
parseTitle(title: string): string | null            // trimmed; null when blank or too long
// src/server/articles.ts
type ArticleSettings = { title: string; visibility: Visibility }
updateArticle(viewer: Viewer, id: string, patch: Partial<ArticleSettings>): Promise<{ status: 'saved'; settingsUpdatedAt: Date } | { status: 'not-found' | 'invalid' }>
deleteArticle(viewer: Viewer, id: string, storage: Storage): Promise<boolean>
// src/app/actions/articles.ts
deleteArticleAction(id: string): Promise<boolean>
```

`PUT /api/articles/<id>` takes `{ title?, visibility? }`: 200, or 400, 401, 404.

- [x] **Step 1:** Write failing tests: a patch changes only what it names and moves `updatedAt`; blank and over-long titles are `invalid`; anyone but the owner gets `not-found` and changes nothing; delete removes the article, its sections, lists, images and files; delete by anyone else removes nothing; an image used in another article of the owner moves there and keeps its file; a file that cannot be removed does not fail the delete.
- [x] **Step 2:** Implement, with the route and the action. Run `npm test`. Expected: PASS.

### Task 27: Lists and records on the server (R-14, R-21)

**Produces:**

```ts
// src/server/access.ts
readableBy(viewer: Viewer): SQL
// src/server/record.ts: null when the current list's results were never fetched
getCurrentTotals(articleIds: string[]): Promise<Map<string, { wins: number; losses: number } | null>>
// src/server/article-lists.ts, both newest update first
type ArticleSummary = { id: string; title: string; visibility: Visibility; format: string; hero: { name: string; imageUrl: string | null }; author: string; updatedOn: string; record: { wins: number; losses: number } | null }
listPublicArticles(): Promise<ArticleSummary[]>
listArticlesOf(viewer: Viewer, ownerId: string): Promise<ArticleSummary[]>
// src/server/users.ts
findUser(username: string): Promise<{ id: string; username: string } | null>
```

- [x] **Step 1:** Write failing tests: `listArticlesOf` gives each viewer exactly what `canRead` allows, for the owner, a stranger and a visitor and all three visibilities; the public list holds only public articles of all users, newest update first; totals add up the current list only, follow a decklist block (also a nested one), ignore a block naming another article's list, and are null when never fetched; `findUser` ignores case and gives null for nobody.
- [x] **Step 2:** Implement. `findLists` and `getCurrentTotals` share one function that orders lists. Run `npm test`. Expected: PASS.

### Task 28: Title and visibility on the page (R-20)

**Produces:** on the registry, `articleStoreFor(fromServer)` with `change(patch)`, `flush()`, `unsent()` and `settings(fromServer)`, which shows a saved change over a page read before it; `subscribeToLists` becomes `subscribeToPageChanges`.

- [x] **Step 1:** Write failing store tests: a change is sent to `/api/articles/<id>` and counts in the registry's state; page listeners are called after it is saved; an unsent change survives `persist` and is sent by the next page; `clear` drops it.
- [x] **Step 2:** Write failing e2e tests for review focus 1 and 2.
- [x] **Step 3:** Implement the store and `ArticleSettings`: a hidden level-1 heading, "Article title" and "Visibility".

### Task 29: Main page and profile (R-05, R-13, R-14, R-21)

- [x] **Step 1:** Write a failing e2e test `R-05 an unknown profile is not found`.
- [x] **Step 2:** Build `DeleteArticle`, `PublicArticles`, `ArticleCard` and the profile page with the labels of the UI contract.

### Task 30: Check and demo

- [x] **Step 1:** Run the unit tests, type check, lint, build and the full e2e suite. Expected: only tests of slice 7 fail.
- [x] **Step 2:** One fresh reviewer checks the slice. Fix what matters, each with a test that failed first.
- [x] **Step 3:** Update DESIGN.md, and set the five requirements to `green` in REQUIREMENTS.md.
- [x] **Step 4:** The author does this by hand:
  1. Open an article, change its title, and go to the main page: the new title is there.
  2. Set it to Private and reload: it still is. In a private window its URL says "Not found". Set it back to Public: it opens there.
  3. In that window open `/u/<your username>`: the profile lists the public article.
  4. On the main page, filter "Public articles" by hero and by format.
  5. Click "Delete" beside an article, cancel, then confirm: it is gone, and so is its URL.
- [x] **Step 5:** On acceptance, set the five to `accepted`. Commit when the author asks.

---

# Slice 7: friends (accepted 2026-12-31)

Status: written on 2026-12-31 and built straight after, at the author's request. No commits until the author asks.

**At the demo the author can:** send a friend request from a profile, accept or decline one in Settings, share an article with friends, and remove a friend.

**Requirements:** R-15, R-22, R-23, R-30, R-31, R-32, R-33.

## Findings

1. **Deleting an article can hide an image from public readers.** An image that a friends article and a public article both show moves to the friends one, against DESIGN.md. It did not show while friends articles were as good as private.

## Decisions

- **Two people who ask each other become friends.** "Add friend" on the profile of someone whose request is waiting accepts it, also when both click at the same moment.
- **A profile shows where you stand:** "Add friend", "Request sent" (disabled), "Accept request" when they asked you, or "You are friends". Nothing on your own profile or when signed out.
- **"Friends' articles" lists only articles with visibility "friends"** (R-15). Friends' public articles are in "Public articles" already.
- **A declined request leaves no trace**, so the same person can ask again.
- **Remove acts at once**, without a confirmation: R-33 asks for none, and nothing written is lost.
- **Each change names the state it expects.** Declining from an old page cannot end a friendship, and nobody can accept their own request.

## Review focus (slice 7)

1. Both ask each other, also at the same moment: one friendship, no error. (Task 31)
2. The sender tries to accept their own request: nothing changes. (Task 31)
3. A page left open is out of date (already accepted, declined or removed): the click does no harm and the page catches up. (Tasks 31, 33)
4. An image in a friends article is readable by friends and no one else. (Task 32)
5. The list query and `canRead` agree for a friend, a pending request in either direction, and a stranger. (Task 32)

**Not covered:** a sent request cannot be withdrawn; the requirements do not ask for it.

## Files

| Path                                        | Responsibility                       |
| ------------------------------------------- | ------------------------------------ |
| `src/db/schema.ts`, `drizzle/`              | `friendship` table                   |
| `src/server/friends.ts`                     | Friendship reads and transitions     |
| `src/server/access.ts`                      | Lets friends read friends articles   |
| `src/server/article-lists.ts`               | Gains the friends' list              |
| `src/app/actions/friends.ts`                | Actions for the four buttons         |
| `src/components/FriendAction.tsx`           | A button that runs one of them       |
| `src/app/settings/page.tsx`                 | Requests and friends                 |
| `src/app/page.tsx`, `src/app/u/[username]/` | "Friends' articles"; where you stand |

### Task 31: Friendships on the server (R-31, R-32, R-33)

**Produces:**

```ts
// src/server/friends.ts
type FriendState = 'none' | 'sent' | 'received' | 'friends'
type Person = { id: string; username: string }
requestFriend(viewerId: string, otherId: string): Promise<void>
acceptRequest(viewerId: string, requesterId: string): Promise<void>
declineRequest(viewerId: string, requesterId: string): Promise<void>
removeFriend(viewerId: string, friendId: string): Promise<void>
getFriendState(viewerId: string, otherId: string): Promise<FriendState>
listFriends(viewerId: string): Promise<{ requests: Person[]; friends: Person[] }>
friendshipWith(viewerId: string, other: string | Column): SQL   // accepted, either direction
```

- [x] **Step 1:** Write failing tests for each transition and for review focus 1 to 3.
- [x] **Step 2:** Add the table (`npm run db:generate`) and implement. Run `npm test`. Expected: PASS.

### Task 32: Friends read (R-15, R-22, R-23, R-30)

**Produces:** `listFriendsArticles(viewer: { id: string }): Promise<ArticleSummary[]>`.

- [x] **Step 1:** Write failing tests: a friend, in either direction, gets a friends article and its image, and never a private one; a pending request gives nothing; `listArticlesOf` agrees with `canRead` for a friend; the friends' list holds friends' "friends" articles only, not public ones, nor my own; an image shown by a friends and a public article moves to the public one.
- [x] **Step 2:** Implement in `access.ts`, `article-lists.ts` and `articles.ts`. Run `npm test`. Expected: PASS.

### Task 33: Pages (R-15, R-30 to R-33)

- [x] **Step 1:** Write failing e2e tests: two people who ask each other become friends; Settings sends a signed-out visitor to sign in.
- [x] **Step 2:** Build the actions, `FriendAction`, Settings, its link in the header, the profile and the main page.

### Task 34: Check and demo

- [x] **Step 1:** Run the unit tests, type check, lint, build and the full e2e suite. Expected: all pass.
- [x] **Step 2:** Review the slice against the review focus. Fix what matters, each with a test that failed first.
- [x] **Step 3:** Update DESIGN.md, and set the seven requirements to `green` in REQUIREMENTS.md.
- [x] **Step 4:** The author does this by hand, with a second user in a private window:
  1. As the second user, open `/u/<your username>` and click "Add friend": it says "Request sent", also after a reload.
  2. As yourself, open Settings and accept: the second user moves to "Friends".
  3. Set an article to Friends. The second user sees it under "Friends' articles" and on your profile, and can open it. Signed out, its URL says "Not found".
  4. Set it to Private: the second user gets "Not found". Set it back to Friends.
  5. In Settings, remove the second user: the article's URL says "Not found" for them.
  6. Let them ask again, and decline: they see "Add friend" again.
- [x] **Step 5:** On acceptance, set the seven to `accepted`. Commit when the author asks.
