# Tome of Lotus: hero pages plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development or superpowers:executing-plans to implement the current part task by task. Steps use checkbox (`- [ ]`) syntax.

Date: 2027-01-01. Status: **parts 1 to 4 accepted; part 5 waiting for the author's trial.**

**Goal:** every hero's article page has its own art and colours, articles start from a hero picker, the dashboard shows articles as hero art, and card images come only from Card Vault.

**Architecture:** the existing Next.js app, built in four parts. Each part is usable by hand and accepted before the next starts.

**Tech stack:** as in `docs/PLAN.md`; no new runtime dependencies in part 1.

**Spec:** "Decisions" below until a part starts. The first task of each part moves its decisions into `docs/REQUIREMENTS.md` and `docs/DESIGN.md`, which then win over this file.

## Start here in a new session

Paste this: `Read docs/PLAN-heroes.md and continue from the first unticked step.`

1. Read "Status", "Decisions" and the current part. Skip the finished parts.
2. Run `git status` and compare it with the ticked steps: work inside a part is not committed.
3. Tick each step here as soon as it is done. Add surprises to "Notes between sessions".
4. Stop at the end of a part for the author to try it. Commit only when the author asks.
5. A part without detailed tasks gets them written here, and approved by the author, before any code.

## Status

| Part | What the author can do at the demo                                                           | State    |
| ---- | -------------------------------------------------------------------------------------------- | -------- |
| 1    | See every card and hero image come from Card Vault                                           | accepted |
| 2    | Choose a format, then a hero from images; create without a deck                              | accepted |
| 3    | Open an article and see its hero's full art and colours                                      | accepted |
| 4    | Switch between my, public and friends' articles, shown as art panels                         | accepted |
| 5    | Choose among three formats and the playable heroes with art; One Lotus header; plain buttons | to try   |

## Decisions

Made by the author on 2027-01-01:

- **Order:** one part at a time. Rejected: the look first with placeholder images (tiles and hero grid would be redone), and everything together (hard to check).
- **Card images:** Card Vault only. Look a card up once and save the link. All other image hosts are removed.
- **New article:** format first, then the heroes legal in it as images with a name search, then title and visibility. The Fabrary deck is optional and can be added later.
- **Hero pages:** the same layout for every hero, with the hero's own art, colours and background mood. All 94 characters.
- **Full art:** searched for on the internet, from the artist or any other source, and saved in one folder.
- **Colours:** taken from the art, then corrected by hand where they look wrong.
- **Two-sided heroes:** the article's owner chooses which side of the hero shows.
- **Style of the hero pages:** B, the hero's picture blurred behind the writing. Viserai uses the picture of "the Forsaken".
- **Which picture:** the full art of exactly the hero chosen, matched by the full card name. Each version of a hero has its own picture. (Decided by the author after the trial; it replaces one picture per character.)
- **Artist's name:** shown with all full art, as on the official prints ("Illustration by ...").
- **Dashboard:** three tabs under the header, "My Articles", "Public Articles" and "Friend Articles", each a page of its own that shows only those articles. An article is a panel: the whole art on the left, and on the right, in the hero's colours, title, hero, format, record with diamonds. Two per row. (Chosen from pictures; it replaces one page with three lists.)

Proposed by Claude and not objected to; the author can still change them:

- One picture per character, shared by all versions of that hero.
- Art goes in `public/art/heroes/`, which git ignores because the repository is public.
- A card that Card Vault does not have shows its name without a picture.
- A hero without full art shows their card, as now, with colours taken from the card (part 3).

## Global constraints

- Requirement change: `REQUIREMENTS.md`, then the e2e test, then the code.
- Every article read and write goes through `src/server/access.ts`; unreadable means HTTP 404.
- If a URL or label in DESIGN.md's UI contract changes, its test changes with it.
- Tests never call the real Card Vault.
- Official art is never committed.
- Read the matching guide in `node_modules/next/dist/docs/` before using a Next.js API.
- No comments unless the reason is not evident. npm; Prettier.
- Run `npm test`, `npm run typecheck` and `npm run lint` at the same time. Run `npm run test:e2e` after them, because it also builds the app.

## Findings

Checked on 2027-01-01.

1. The search is `GET https://api.cardvault.fabtcg.com/carddb/api/v1/advanced-search/?q=<name>&page_size=60&page=1&orderby=relevance`. It needs no key. The median answer took about 0.4 s, the slowest 1.7 s.
2. **The first result is often another card.** Searching "Viserai" gives "Viserai, Usurper" first, and "Boom Grenade" gives the yellow one first. Match on `printed_name` and `printed_pitch`.
3. All 145 heroes, all 11 split cards and 80 random cards were searched: 224 of 236 matched exactly. The 11 split cards are written `Arcane Seeds||Life` there and `Arcane Seeds // Life` here. "Jarl Vetreiði" is found only when searched as "Jarl Vetreidi"; the result still has the `ð`.
4. Images are in `faces[].image.small | normal | large`. Large is 546 x 763, too small for full art.
5. The card data (v8.2.0) is the newest release of the-fab-cube, but lacks newer heroes such as "Viserai, the Forsaken" and "Viserai, Between Worlds", which Card Vault has. They cannot be picked until the card data has them. The `outbreak` branch has them; see part 2.
6. No official download of all hero art was found, and fabtcg.com refuses automated downloads. No clear rules for using the art on a website were found either.

---

# Part 1: images from Card Vault

## Design

`card.image_url` keeps its name but holds only Card Vault links. A new `card.image_checked_at` says when Card Vault last answered for that card.

`/api/cards/<id>/image` is the only way the pages get a card image:

1. Link saved: redirect to it.
2. No link, and Card Vault answered less than 7 days ago: 404.
3. Otherwise ask Card Vault. Save the link, or that there is none. If Card Vault fails or takes over 5 seconds, save nothing, answer 404 and pause searching (all cards) for 30 seconds, so a later view tries again; saved links still work.

At most 4 searches run at once, and two requests for the same card share one search, because a decklist asks for about 40 images together.

**Approaches:** looking up on first view was chosen. Looking up all 4,862 cards at import makes thousands of requests for cards nobody may open. Asking on every view is slow and breaks whenever Card Vault is down.

## Files

| Path                                                        | Responsibility                                            |
| ----------------------------------------------------------- | --------------------------------------------------------- |
| `src/server/card-vault.ts` (new)                            | Search Card Vault and pick the matching card              |
| `src/server/cards.ts`                                       | Saved link, 7-day rule, search limit                      |
| `src/app/api/cards/[id]/image/route.ts`                     | Redirect or 404                                           |
| `src/components/CardImage.tsx` (new)                        | `<img>` for a card id, with something to show when absent |
| `src/db/schema.ts`, `drizzle/`, `scripts/import-cards.ts`   | New column, old links cleared, import without images      |
| `src/server/access.ts`, `src/server/article-lists.ts`       | Give the hero's card id instead of an image address       |
| `HeroSide`, `ArticleCard`, `DecklistBlock`, `CardReference` | Use the route                                             |
| `e2e/fake-deck-source/server.mjs`, `playwright.config.ts`   | Fake Card Vault                                           |

## Review focus

1. Card Vault is down: the page still opens, names show, and images return once it is back. (Task 2)
2. The search returns only similar cards: no image, never the wrong one. (Task 1)
3. A decklist opens with 40 unknown cards: at most 4 searches at once. (Task 2)
4. Importing the cards again keeps the saved links. (Task 2)
5. Articles made before this change still show their hero. (Task 3)

### Task 1: Requirement and Card Vault search

**Files:** modify `docs/REQUIREMENTS.md`, `docs/DESIGN.md`; create `src/server/card-vault.ts`, `src/server/card-vault.test.ts`.

**Produces:**

- `type VaultCard = { printed_name: string; printed_pitch: number | null; faces: { layout_position: number; image: { normal: string } }[] }`
- `matchCard(results: VaultCard[], name: string, pitch: number | null): string | null`
- `type VaultAnswer = { ok: true; url: string | null } | { ok: false }`
- `findCardImage(name: string, pitch: number | null): Promise<VaultAnswer>`

- [x] **Step 1: Add R-70 to `REQUIREMENTS.md`**, under a new heading "Card images", with a traceability row (`e2e/card-images.spec.ts`, status "not started"):

```
R-70 Card images come from Card Vault
  Given a card or hero is shown anywhere in the app
  When the page opens
  Then its image comes from Card Vault, in the same name and pitch
  And a card that Card Vault does not have shows its name without an image
  And if Card Vault cannot be reached, the page still opens and shows the names
```

- [x] **Step 2: Update `DESIGN.md`**: "Card data" and the `card` table with the design above; the env var `CARD_VAULT_URL`, default `https://api.cardvault.fabtcg.com`.

- [x] **Step 3: Write the failing tests.** Stub `fetch`; `vault(name, pitch, file)` builds a `VaultCard`.

```ts
const boom = [
  vault('Boom Grenade', 2, 'yellow'),
  vault('Boom Grenade', 1, 'red'),
];
expect(matchCard(boom, 'Boom Grenade', 1)).toBe('https://vault.test/red.webp');
expect(matchCard(boom, 'Boom Grenade', 3)).toBeNull();
expect(
  matchCard([vault('Viserai, Usurper', null, 'u')], 'Viserai', null),
).toBeNull();
expect(
  matchCard(
    [vault('Arcane Seeds||Life', 1, 'seeds')],
    'Arcane Seeds // Life',
    1,
  ),
).toBe('https://vault.test/seeds.webp');
```

Also, one test each:

- a card with two faces gives the face with the lowest `layout_position`;
- `findCardImage('Jarl Vetreiði', null)` sends `q=Jarl Vetreidi` and matches the result named `Jarl Vetreiði`;
- no match gives `{ ok: true, url: null }`;
- HTTP 500, a rejected `fetch` and a body without `results` each give `{ ok: false }`.

- [x] **Step 4: Run** `npx vitest run src/server/card-vault.test.ts`. Expected: FAIL, module not found.
- [x] **Step 5: Implement.** Compare names ignoring case and treating `||` and `//` as the same. For the query, strip accents (NFKD) and replace `ð` with `d`. Use `AbortSignal.timeout(5000)`. Take the first match in the order given.
- [x] **Step 6: Run it again.** Expected: PASS.

### Task 2: Save the link

**Files:** modify `src/db/schema.ts`, `scripts/import-cards.ts`, `scripts/import-cards.test.ts`, `src/server/cards.ts`, `src/server/cards.test.ts`, `src/app/api/cards/[id]/image/route.ts`; create a migration in `drizzle/`.

**Consumes:** `findCardImage`, `VaultAnswer`.

**Produces:** `cardImageUrl(id: string, find?: typeof findCardImage): Promise<string | null>`; column `imageCheckedAt`.

- [x] **Step 1: Write the failing tests** in `cards.test.ts`, passing a `vi.fn()` as `find`:
  - a saved link is returned and `find` is not called;
  - a found link is returned and saved: the second call does not call `find`;
  - "no image" is remembered: the second call gives null without calling `find`; with `imageCheckedAt` 8 days ago, it calls `find` again;
  - `{ ok: false }` gives null and saves nothing: a call 30 seconds later calls `find` again;
  - after `{ ok: false }` or a rejected `find`, no card is searched for 30 seconds, queued searches included, and saved links are still returned;
  - two calls at once for one card call `find` once;
  - ten cards at once never have more than 4 `find` calls running, and all ten get their link, also after a failed search freed the slots;
  - an unknown id gives null without calling `find`.
- [x] **Step 2: Change the import tests.** Remove the two image tests and `printings`. Add one against the database: run the upsert twice with a saved `imageUrl` in between; the link is still there. Extract the upsert as `saveCards(db, rows: CardRow[]): Promise<void>` so the test needs no download.
- [x] **Step 3: Run** `npx vitest run src/server/cards.test.ts scripts/import-cards.test.ts`. Expected: FAIL.
- [x] **Step 4: Schema and migration.** Add `imageCheckedAt: timestamp('image_checked_at', { withTimezone: true })`, run `npm run db:generate`, and append `UPDATE "card" SET "image_url" = NULL;` to the new file.
- [x] **Step 5: Implement** `cardImageUrl`; drop images from `RawCard`, `toCardRow` and the upsert; drop `isNotNull(card.imageUrl)` from `findHero`, or no hero is found once the links are cleared.
- [x] **Step 6: Route.** Redirect (302) with `Cache-Control: public, max-age=86400`; 404 with `Cache-Control: no-store`.
- [x] **Step 7: Run the tests again.** Expected: PASS.

### Task 3: Every page uses the route

**Files:** create `src/components/CardImage.tsx`, `e2e/card-images.spec.ts`; modify `src/server/access.ts`, `src/server/article-lists.ts` and their tests, `HeroSide.tsx`, `ArticleCard.tsx`, `DecklistBlock.tsx`, `CardReference.tsx`, `e2e/fake-deck-source/server.mjs`, `e2e/support/global-setup.ts`, `playwright.config.ts`, `CLAUDE.md`.

**Consumes:** `/api/cards/<id>/image`.

**Produces:**

- `hero: { cardId: string; name: string }` in `ArticleView` and `ArticleSummary`.
- `CardImage({ cardId, alt, fallback, ...img }: { cardId: string; alt: string; fallback?: ReactNode } & ImgHTMLAttributes<HTMLImageElement>)`, a client component that shows `fallback`, or nothing, after a load error. It must also notice an image that failed before React attached (`complete && naturalWidth === 0` on mount), because article pages are rendered on the server.

- [x] **Step 1: Fake Card Vault.** In `server.mjs`, `GET /card-vault/carddb/api/v1/advanced-search/` answers one result per pitch (null, 1, 2, 3) named exactly `q`, with the image `http://localhost:4010/card-image.png`, a small PNG it also serves. For `q=Nimblism` it answers no results; for `q=Snatch`, HTTP 503. That pauses searching, so the card image tests run as their own Playwright project after the others, and R-70 adds the Snatch list only after the other links are saved. Set `CARD_VAULT_URL: 'http://localhost:4010/card-vault'` in `playwright.config.ts`.
- [x] **Step 2: Clear saved links between runs.** In `global-setup.ts`, set `image_url` and `image_checked_at` to null on `card`, which is not truncated.
- [x] **Step 3: Write the failing e2e test** `R-70 card images come from Card Vault`, with a registered deck holding Command and Conquer, Nimblism and Snatch in a decklist block:
  - the hero image has a `naturalWidth` above 0;
  - the image "Command and Conquer" has a `naturalWidth` above 0;
  - "Nimblism" and "Snatch" show as text, with no `img` of that name;
  - no request went to `storage.googleapis.com` or a `cloudfront.net` host (collect with `page.on('request')`).
- [x] **Step 4: Run** `npx playwright test e2e/card-images.spec.ts`. Expected: FAIL.
- [x] **Step 5: Implement** the components and the two queries. `HeroSide` keeps its blurred backdrop, also from the route, and shows neither picture when there is none. Remove `imageUrl` from the article types and their tests. Correct the lint comments that say card images come from several hosts.
- [x] **Step 6: Document `CARD_VAULT_URL`** in `CLAUDE.md`: leave it out of `.env.local` to use the real Card Vault.
- [x] **Step 7: Check for leftovers.** `grep -rnE "cloudfront|googleapis" src scripts e2e` finds only the R-70 test.
- [x] **Step 8: Run everything:** `npm test`, `npm run typecheck` and `npm run lint` together, then `npm run test:e2e`. Expected: all pass. Set R-70 to "green".

### Task 4: Demo

- [x] **Step 1:** Run `npm run db:prepare` on the author's database. It clears the old links; articles are not touched.
- [x] **Step 2:** With `npm run dev` and the real Card Vault, open an existing article with a decklist and a card reference. Check that the images show, and that a second view makes no new searches.
- [x] **Step 3:** The author tries it and accepts it. Set R-70 to "accepted" and part 1 to "accepted" above.

---

# Part 2: hero picker and optional deck

## Design

**Newer heroes first.** The author wants to write about Viserai, the Forsaken, whom release v8.2.0 lacks. The `outbreak` branch of the same card data has that hero and 24 other new ones. It is pinned to one commit, so the data changes only when we choose. All 4,862 present card ids are still in it, so articles keep working. Lists store card names, and five cards are renamed in it; a list with an old name loses only that card's picture.

**Legal heroes only**, confirmed by the author on 2027-01-01. Viserai, Rune Blood is retired from Classic Constructed and can be picked only in Living Legend. The sample article "Avião" uses that hero by mistake; it is left alone, and the author can delete it.

**Flip sides are not heroes to pick.** "Viserai, Usurper", "Min, Mad" and "Min, Half-Mad" are the backs of other heroes' cards. The import gives them no legal formats, so neither the picker nor the record offers them. A flip side that already has games is still listed.

**Its own page, `/articles/new`.** Up to 80 heroes do not fit in a form on the main page, and part 4 rebuilds that page. "Create article" becomes a link to it. The page shows one thing after another:

1. The five formats as radio buttons, none chosen.
2. The heroes legal in that format as picture buttons, with a "Find a hero" search.
3. Once a hero is picked, the grid closes and shows that hero with "Change hero", then title, visibility and the optional "Fabrary deck URL".

Changing the format keeps the hero if they are legal in the new one. Nothing typed is lost by changing format or hero, or by an error.

**The server checks again:** the hero must be legal in the format. A deck for another hero or format is refused, naming both, because the record would be about something else. Decklist blocks keep accepting any deck, as now.

**No deck:** no list is stored. The record says "No deck yet." The first decklist block becomes the current list (R-51).

**Approaches:** showing retired heroes in a group of their own was offered and not chosen. Adding missing heroes from Card Vault was considered, but it does not say in which formats a hero is legal.

## Files

| Path                                                                        | Responsibility                                           |
| --------------------------------------------------------------------------- | -------------------------------------------------------- |
| `scripts/import-cards.ts`                                                   | Newer card data, flip sides not legal                    |
| `src/lib/formats.ts` (new)                                                  | The five format names, shared by import, page and server |
| `src/server/cards.ts`                                                       | `listHeroes`, `findLegalHero`                            |
| `src/server/articles.ts`, `src/app/actions/articles.ts`                     | Create from a hero, deck optional                        |
| `src/server/record.ts`, `RecordTable.tsx`, `src/app/articles/[id]/page.tsx` | An article without a list                                |
| `src/app/articles/new/page.tsx` (new)                                       | The page; a signed-out visitor goes to `/`               |
| `src/components/HeroPicker.tsx` (new), `CreateArticle.tsx`                  | Format and hero; the rest of the form                    |
| `e2e/support/app.ts`, `e2e/fake-deck-source/fixtures.mjs`, `e2e/*.spec.ts`  | Tests through the new flow                               |

## Review focus

1. A deck for another hero or format is given: refused, nothing saved, everything typed is still there. (Tasks 2 and 3)
2. A tampered request names a retired hero, a card that is not a hero, or an unknown format: refused. (Task 2)
3. The only decklist block of an article without a first list is removed: the page and the main page still open. (Tasks 2 and 3)
4. The title is typed, then the format or hero is changed: the title stays. (Task 3)
5. The card data is imported again over a database with articles: every article still opens. (Task 1)

### Task 5: Newer card data

**Files:** modify `scripts/import-cards.ts`, `scripts/import-cards.test.ts`; create `src/lib/formats.ts`.

**Produces:** `formatNames = ['Classic Constructed', 'Blitz', 'Commoner', 'Living Legend', 'Silver Age'] as const`, `type FormatName`.

- [x] **Step 1: Write the failing tests.** `RawCard` gets `printings?: { double_sided_card_info?: { is_front: boolean; is_DFC: boolean }[] | null }[]`. With `types: ['Hero']` and `cc_legal: true`, `toCardRow(...).legalFormats` is:
  - `[]` when the only entry is `{ is_DFC: true, is_front: false }`;
  - `['Classic Constructed']` for `{ is_DFC: true, is_front: true }`;
  - `['Classic Constructed']` when both entries above are there (Mortimer, Living Virus is the two sides of one card);
  - `['Classic Constructed']` for `{ is_DFC: false, is_front: false }` (two cards printed back to back).
- [x] **Step 2: Run** `npx vitest run scripts/import-cards.test.ts`. Expected: the first case fails.
- [x] **Step 3: Implement.** A flip side is a hero with a double-faced back and no double-faced front; both of its format lists are empty. Replace `release` with commit `f30ed316a87721f16cdbf6c4dda539290d362f2d`, in the download address and the cache file name. Take the names from `formatNames`.
- [x] **Step 4: Run it again.** Expected: PASS.
- [x] **Step 5: Import into `tol_test`** with `DATABASE_URL` set to the address in `playwright.config.ts`: `npm run cards:import`. `db:prepare` imports only into an empty table, so this is needed once. Expected: `Imported 5418 cards`, and `select name from card where is_hero and 'Classic Constructed' = any(legal_formats) and name like 'Viserai%'` gives only "Viserai, the Forsaken".
- [x] **Step 6: Update `DESIGN.md`**, "Card data": the pinned commit and why, and the rule for flip sides.

### Task 6: Create from a hero, with or without a deck

**Files:** modify `docs/REQUIREMENTS.md`, `docs/DESIGN.md`, `src/server/cards.ts`, `src/server/articles.ts`, `src/server/record.ts`, their tests, `src/app/actions/articles.ts`, `src/components/RecordTable.tsx`, `src/app/articles/[id]/page.tsx`.

**Produces:**

- `type HeroChoice = { id: string; name: string; formats: string[] }`
- `listHeroes(): Promise<HeroChoice[]>`: heroes legal in at least one format, by name.
- `findLegalHero(id: string, format: string): Promise<{ id: string; name: string } | null>`
- `createArticle(ownerId, input: ArticleSettings & { heroId: string; format: string; url: string }, source): Promise<CreateResult>`; a blank `url` means no deck.
- `createArticleAction(_: CreateArticleState, form: FormData): Promise<CreateArticleState>` with `type CreateArticleState = { error?: string }` and the fields `format`, `hero`, `title`, `visibility`, `url`.

- [x] **Step 1: Change `REQUIREMENTS.md`.** Replace R-10 and R-11, add R-16 and R-17 after R-15, and set the four traceability rows to "not started". In "What it is", replace "An article is created from a Fabrary deck, shows the deck's record" with "An article is created for a hero in a format, shows its deck's record".

```
R-10 Create an article for a hero
  Given I am signed in on the main page
  When I click "Create article", choose a format and a hero, enter a title, choose a visibility,
    optionally paste a Fabrary deck URL, and submit
  Then the article opens with that hero's image, name and format
  And it appears under "My articles"
  And if I gave a deck, it is the article's first list, shown in the record table

R-11 Reject a deck that does not fit
  Given I am creating an article
  When I paste a URL that is not a readable Fabrary deck and submit
  Then I see an error saying the deck could not be read, and no article is created
  And a deck for another hero or format is refused with a message naming both, and no article is created
  And what I had entered is still there

R-16 Choose a hero from images
  Given I am creating an article
  When I choose a format
  Then I see the heroes legal in that format, each with image and name, and no others
  And typing part of a name leaves only the heroes that match
  And I can change the format or the hero before I submit, without losing the title I typed

R-17 An article without a deck
  Given I created an article without a deck
  When anyone allowed to see it opens it
  Then the record says there is no deck yet
  And when I add a decklist block, that list becomes the current list and its record shows
```

- [x] **Step 2: Write the failing tests.**
  - `cards.test.ts`: `listHeroes` leaves out cards that are not heroes and heroes legal nowhere; `findLegalHero` gives null for a hero retired from the format, for a card that is not a hero, and for an unknown id.
  - `articles.test.ts`: every present `createArticle` test passes `heroId` and `format`. New: `url: '  '` saves the article and no list, and never calls the source; each `findLegalHero` refusal gives `Choose a format and a hero who is legal in it.` and saves nothing; a deck for another hero, and one for another format, save nothing and give `That deck is for Kano in Silver Age, not Viserai, the Forsaken in Classic Constructed.` with the names of the case.
  - `record.test.ts`: `getRecords` gives `[]` for an article without lists, and for one whose only list is named by no block; `getCurrentTotals` gives null for both (or no entry for the first).
- [x] **Step 3: Run** `npx vitest run src/server`. Expected: the new tests fail.
- [x] **Step 4: Implement.** In `orderLists` the creation list may be missing. Check title and hero before reading the deck.
- [x] **Step 5: `RecordTable` without records** shows the heading "Record" and "No deck yet.", plus "Add a decklist to a section to see its record." for the owner. The page's `key` becomes `records[0]?.listId`.
- [x] **Step 6: Run it again.** Expected: PASS. Type check fails only if `CreateArticle.tsx` still uses the old state; Task 7 replaces it.

### Task 7: The page and its tests

**Files:** create `src/app/articles/new/page.tsx`, `src/components/HeroPicker.tsx`; modify `src/components/CreateArticle.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `docs/DESIGN.md`, `e2e/support/app.ts`, `e2e/fake-deck-source/fixtures.mjs`, `e2e/main-page.spec.ts`, `e2e/record.spec.ts`, `e2e/card-images.spec.ts`.

**Consumes:** `listHeroes`, `HeroChoice`, `createArticleAction`, `formatNames`, `CardImage`, `rankCards`.

**Produces:**

- `HeroPicker({ heroes, format, hero, onFormat, onHero }: { heroes: HeroChoice[]; format: string | null; hero: HeroChoice | null; onFormat: (format: string) => void; onHero: (hero: HeroChoice | null) => void })`
- `CreateArticle({ heroes }: { heroes: HeroChoice[] })`

- [x] **Step 1: Update `DESIGN.md`**: "Articles and the main page", and the UI contract: URL `/articles/new`; on the main page the link "Create article"; on the new page the radio group "Format", the field "Find a hero", one button per hero named exactly as the hero, "Change hero", "Title", "Visibility", "Fabrary deck URL (optional)", "Create" and the link "Cancel"; on an article "No deck yet.".
- [x] **Step 2: Move the fixtures to legal heroes.** `TOL-VISERAI-A` and `TOL-VISERAI-B` become decks of "Viserai, the Forsaken". `TOL-KANO-BLITZ` becomes `TOL-KANO-SILVER`, "Kano Silver Age Burn", format "Silver Age", because Kano is retired from Blitz. Change the same names in the specs that use them. Kano, Dracai of Aether stays the retired opponent.
- [x] **Step 3: Change `createArticle` in `e2e/support/app.ts`.** New options `hero` (default "Viserai, the Forsaken"), `format` (default "Classic Constructed") and `deckId: string | null` (default `TOL-VISERAI-A`; null leaves the field empty). Pick the hero with `exact: true`, because "Kano" is also the start of another name.
- [x] **Step 4: Write the failing e2e tests** in `main-page.spec.ts`, and R-17 in `record.spec.ts`:
  - `R-10 create an article for a hero`: the present R-10 checks with the new hero;
  - `R-11 reject a deck that does not fit`: the two present URLs, then `TOL-KANO-SILVER` for Viserai, the Forsaken: the alert contains both hero names and both formats, hero, title and URL are still there, and "My articles" has no such title;
  - `R-16 choose a hero from images`: Classic Constructed shows "Viserai, the Forsaken" with a loaded image, and no button "Viserai, Rune Blood", "Viserai, Usurper" or "Kano"; searching "forsak" leaves one hero; after picking and typing a title, choosing "Silver Age" closes the form and shows "Kano"; after picking Kano the title is still there;
  - `R-17 an article without a deck`: "No deck yet." for owner and reader, and "No results yet" on its card under "Public articles"; after a decklist block with `TOL-VISERAI-B`, "Current list: Viserai Aggro v2"; after its section is deleted, "No deck yet." again, also after a reload;
  - a signed-out visitor to `/articles/new` lands on the sign-in page.
- [x] **Step 5: Run** `npx playwright test e2e/main-page.spec.ts e2e/record.spec.ts`. Expected: FAIL.
- [x] **Step 6: Implement.**
  - `CreateArticle` holds format and hero. The picker is outside the `<form>`, so Enter in the search does not submit. The form has hidden inputs `format` and `hero`, and the `hidden` attribute until a hero is picked, so its fields keep their text.
  - Submit with `onSubmit`, `preventDefault` and the action inside `startTransition`. With `<form action>` React would empty the fields after an error.
  - Search with `rankCards(heroes, query, heroes.length)`; "No hero matches." when empty. Images use `CardImage` with `loading="lazy"` and an empty `alt`, as the button has the name; a hero without an image shows the name.
  - "Create article" is a link styled as the main button. The empty text becomes "No articles yet."
  - Look: as in `DESIGN.md`, "Look"; plain font, no ornament.
- [x] **Step 7: Run everything:** `npm test`, `npm run typecheck` and `npm run lint` together, then `npm run test:e2e`. Expected: all pass. Set R-10, R-11, R-16 and R-17 to "green".

### Task 8: Choose the side of a two-sided hero

Asked for by the author on 2027-01-01. The owner chooses; the choice is saved and everyone who can see the article sees it. Four heroes have a back: Viserai, the Forsaken; Viserai, Between Worlds; Min, Genius; Min, Half-Genius. One card, "Viserai, Usurper", is the back of both Viserais with different pictures, so a back is asked for through its front: `/api/cards/<front id>/image?side=back`.

**Files:** modify `docs/REQUIREMENTS.md`, `docs/DESIGN.md`, `scripts/import-cards.ts`, `src/db/schema.ts`, `src/server/card-vault.ts`, `src/server/cards.ts`, `src/app/api/cards/[id]/image/route.ts`, `src/server/access.ts`, `src/server/article-lists.ts`, `src/server/articles.ts`, `src/app/api/articles/[id]/route.ts`, `CardImage.tsx`, `HeroSide.tsx`, `ArticleCard.tsx`, `ArticleSettings.tsx`, the settings store it uses, their tests, `e2e/fake-deck-source/server.mjs`, `e2e/main-page.spec.ts`; create a migration.

**Produces:**

- `card.has_back boolean not null default false`, `card.back_image_url text`; `article.hero_side` enum `front | back`, not null, default `front`.
- `matchCard(results, name, pitch): { front: string | null; back: string | null }`; `VaultAnswer = { ok: true; front: string | null; back: string | null } | { ok: false }`.
- `cardImageUrl(id, side: 'front' | 'back' = 'front', find?)`; one search saves both links, and two requests for the two sides of a card share it.
- `hero: { cardId: string; name: string; hasBack: boolean; side: 'front' | 'back' }` in `ArticleView` and `ArticleSummary`; `ArticleSettings` gets `heroSide`.

- [x] **Step 1: Add R-18 to `REQUIREMENTS.md`** after R-17, with its traceability row:

```
R-18 Choose the side of a two-sided hero
  Given I own an article whose hero has a front and a back
  When I choose "Back" for the hero's side
  Then the article shows the back of the hero's card, also after I reload
  And readers, and the lists that show the article's hero, see the same side
  And an article whose hero has one side offers no choice
  And a new article starts with the front
```

- [x] **Step 2: Write the failing unit tests.**
  - Import: `hasBack` is true only for a hero with a double-faced front and no double-faced back, so not for Mortimer, Living Virus.
  - `matchCard`: two faces give both links; one face gives `back: null`. "Viserai, Usurper" gives the back face as its `front`, because that is the side with that name: in Card Vault its `card_id` is `viserai-the-forsaken--viserai-usurper`, and the name after `--` is the back's. Check this rule against a real flip card that is not a hero before relying on it, and note the result.
  - `cardImageUrl`: both sides after one `find`; a card without a back gives null for `back`; the 7-day rule and the pause hold for both sides.
  - `updateArticle`: saves the side; a side other than `front` or `back`, and `back` for a hero without one, are invalid; only the owner can.
- [x] **Step 3: Write the failing e2e test** `R-18 choose the side of a two-sided hero`. The fake Card Vault gives "Viserai, the Forsaken" a second face with its own image address. Check by the address the image was redirected to: front at first, back after choosing it and after a reload, back for a reader and on the card under "Public articles". An article for Kano has no "Hero side" field.
- [x] **Step 4: Implement.** The field is a select "Hero side" with "Front" and "Back" beside "Visibility", saved the same way. The picture changes when the page's data refreshes after the save. When large art exists and the back is chosen, show the back's card, because the art is of the front. Update `DESIGN.md`: card data, data model, look, UI contract.
- [x] **Step 5: Run everything** as in Task 7, step 7. Set R-18 to "green".

### Task 9: Review and demo

- [x] **Step 1:** One review of the whole part by a second agent; fix what is real.
- [x] **Step 2:** Run `npm run cards:import` on the author's database. Compare the articles and lists before and after: same number, all open.
- [x] **Step 3:** With `npm run dev` and the real Card Vault, open `/articles/new`, choose Classic Constructed and check that the hero images load. Check the first visit too, when about 46 images are looked up.
- [x] **Step 4:** The author creates an article for Viserai, the Forsaken, tries both sides of the card, and accepts it. Set the five requirements and part 2 to "accepted".

---

# Part 3: full art and hero colours

## Design

**Trial heroes**, chosen by the author on 2027-01-01: Viserai, Dromai, Dorinthea, Gravy Bones and Azalea. The author judges these five before the other 89 characters are done.

**Two stops before the trial is finished.** Nobody knows yet how much art can be found, and the style is the author's to choose. So the art search and three style pictures come first, and the app is changed only after the author has seen them.

**Art may be missing.** Web searches on 2027-01-01 found no open full art for these heroes, only shops and the artists' profiles. Where no art is found, the page shows the card, as now, but with the hero's colours and background taken from the card. So every hero gets their own look, with or without art. This replaces the outline's "heroes without art keep the present look".

**Colours.** Each character has three, in a committed file:

- `ground`: very dark, replaces the night blue behind the text;
- `accent`: section headings, main button, the line between the two sides;
- `link`: links and focus outlines.

Text, and the blue and orange of wins and losses, stay the same for every hero. A script fills the file from the art, or from the card. An entry with `"fixed": true` was corrected by hand, and the script leaves it alone. A hero not in the file keeps the present colours.

**Readable text.** The background is the hero's picture, blurred, under `ground` at 88 %. In the worst case the picture is white there, so the contrast rule is checked against `ground` with 12 % white over it: at least 4.5 to 1 for text, muted text, `accent` and `link`.

**One route for art.** `/hero-art/<file>` serves the art folder, `HERO_ART_DIR`, default `public/art/heroes`. Tests point it at pictures of their own, so they never depend on local art. It also lets art added after a build appear.

**Scope:** only the article page changes. Menus that open over it keep the night blue. The dashboard is part 4.

**Approaches:** writing all colours by hand was rejected (94 characters); working them out on every page view was rejected (slow, and cannot be corrected by hand).

## Files

| Path                                                                                   | Responsibility                                      |
| -------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `public/art/heroes/` (git-ignored)                                                     | The art, and `sources.json`                         |
| `src/lib/hero-slug.ts` (new)                                                           | File and colour name of a hero and side             |
| `src/lib/colour.ts` (new)                                                              | Contrast, and three colours from a picture's pixels |
| `src/lib/hero-colours.json` (new, committed), `src/server/hero-theme.ts` (new)         | The colours, and reading them                       |
| `scripts/hero-colours.ts` (new)                                                        | Fill the file; `npm run heroes:colours`             |
| `src/server/hero-art.ts`, `src/app/hero-art/[file]/route.ts` (new)                     | Find and serve art                                  |
| `HeroSide.tsx`, `src/app/articles/[id]/page.tsx`, `globals.css`                        | Show them                                           |
| `e2e/hero-pages.spec.ts` (new), `e2e/fixtures/hero-art/` (new), `playwright.config.ts` | Tests with pictures of our own                      |

## Review focus

1. A hero has no art and no colours: the page looks as it does now. (Task 13)
2. Very light, grey or one-coloured art, such as Dorinthea's white and gold: all text is still readable. (Task 12)
3. `/hero-art/../../.env.local`, also encoded, and a file that is not a picture: 404. (Task 13)
4. The back is chosen and only the front has art: the back's card shows, with the back's colours. (Task 13)
5. The colour script runs again after a correction by hand: the correction stays. (Task 12)

### Task 10: Find the art for the five heroes

**Files:** `public/art/heroes/` only. No code.

The heroes and artists, from Card Vault: Viserai, the Forsaken and its back Viserai, Usurper (Nathaniel Himawan); Dromai, Ash Artist (Kate Fox); Dorinthea Ironsong (Lius Lasahido); Gravy Bones, Shipwrecked Looter (Nathaniel Himawan); Azalea, Ace of Spades (Jessada Sutthi).

- [x] **Step 1: Search** the artist's own pages first, then publisher, press and fan pages. Spend at most about ten searches or pages per hero.
- [x] **Step 2: Save what is openly served**, without a sign-in, a block or a watermark, and never by getting around one. Upright or able to be cropped upright, at least 800 pixels high, 1,200 preferred. No card frame or text. Names: `viserai.jpg`, `viserai-back.jpg`, `dorinthea.jpg`, `gravy-bones.jpg`, `azalea.jpg`. `dromai.jpg` is there already (620 x 800); replace it only with a larger one of the same picture, and keep the old file as `dromai-old.jpg`.
- [x] **Step 3: Write `sources.json`**: for each file the hero, artist, page address, width and height. Look at every picture: it must be that hero.
- [x] **Step 4: List what was not found**, with the best page for the author to save it from by hand. Check that `git status` shows none of these files.

### Task 11: Three style pictures

**Files:** none in the repository; a page in the scratchpad.

- [x] **Step 1: Build a still copy of the article page** (1400 x 900) with the real layout, font and sample text, for three styles:
  - **A, quiet:** the background is `ground` alone; colour only in headings, buttons and the line.
  - **B, blurred art:** the design above.
  - **C, art across:** the art fades from the hero side into the writing side.
- [x] **Step 2: Take pictures** of each style with Viserai and Dorinthea, the darkest and the lightest. Where no art was found, use the card.
- [x] **Step 3: Stop.** The author sees the art found, saves missing art by hand if they want to, and chooses a style. Write the choice under "Decisions", and change this design if it is not B.

### Task 12: Colours from a picture

**Files:** modify `docs/REQUIREMENTS.md`, `docs/DESIGN.md`, `package.json`; create `src/lib/hero-slug.ts`, `src/lib/colour.ts`, `src/lib/hero-colours.json`, `src/server/hero-theme.ts`, `scripts/hero-colours.ts` and tests.

**Produces:**

- `type Side = 'front' | 'back'`; `heroSlug(hero: string, side?: Side): string`: `heroSlug('Gravy Bones, Shipwrecked Looter')` is `gravy-bones`, with `'back'` it is `gravy-bones-back`. `findHeroArt` has this rule today; move it.
- `type HeroColours = { ground: string; accent: string; link: string }`, as `#rrggbb`.
- `contrast(a: string, b: string): number` (WCAG); `coloursFrom(rgb: Uint8Array): HeroColours`.
- `heroTheme(hero: string, side: Side): HeroColours | null`; a back without an entry uses the front's.

- [x] **Step 1: Add R-71 to `REQUIREMENTS.md`** under a new heading "Hero pages", with its traceability row (`e2e/hero-pages.spec.ts`):

```
R-71 An article looks like its hero
  Given an article for a hero
  When anyone allowed to see it opens it
  Then the page uses that hero's own colours and background
  And if there is full art of the hero, it fills the hero side; if not, the hero's card shows
  And if the back is chosen, the picture and colours are those of the back
  And all text stays readable
```

- [x] **Step 2: Write the failing tests.** With worst = `ground` with 12 % white over it:
  - `contrast('#000000', '#ffffff')` is 21;
  - for pictures that are all white, all black, all grey, all yellow, half red and half blue, and random: `#ece9f4`, `#bcbdd6`, `accent` and `link` each have at least 4.5 against worst, and `ground` has at least 4.5 against `accent`, for the button's text;
  - a mostly purple picture with some pink gives a purple `ground` (hue within 30 degrees), and `accent` and `link` differ;
  - a grey picture gives the present colours `#14162f`, `#e3b678` and `#8fd0f2`;
  - `heroTheme` gives null for an unknown hero, and the front's colours for a back without an entry;
  - the script's merge keeps an entry with `fixed: true` and replaces one without.
- [x] **Step 3: Run** `npx vitest run src/lib/colour.test.ts src/lib/hero-slug.test.ts src/server/hero-theme.test.ts scripts/hero-colours.test.ts`. Expected: FAIL.
- [x] **Step 4: Implement.** Group pixels by hue, weighted by how strong the colour is. `ground` is the strongest group made very dark. `accent` is the brightest strong group and `link` the next, each made lighter until the contrast holds. The script shrinks pictures to 64 x 64 with `sharp`, which Next.js already installs; add that same version to `devDependencies`. For a card, use only its picture area, not the frame and text.
- [x] **Step 5: Script options.** `npm run heroes:colours -- viserai dromai` does only those characters; without names it does all. Without art it takes the card's picture through `cardImageUrl`, of the version that is legal in the most formats. It reads the author's database but changes only saved image links.
- [x] **Step 6: Run the tests again**, then the script for the five heroes. Expected: PASS, and five entries plus `viserai-back`.
- [x] **Step 7: Update `DESIGN.md`**, "Look".

### Task 13: The article page

**Files:** modify `src/server/hero-art.ts`, `HeroSide.tsx`, `src/app/articles/[id]/page.tsx`, `src/app/globals.css`, `playwright.config.ts`, `e2e/main-page.spec.ts`, `docs/DESIGN.md`, `CLAUDE.md`; create `src/app/hero-art/[file]/route.ts`, `e2e/hero-pages.spec.ts`, `e2e/fixtures/hero-art/`.

**Consumes:** `heroSlug`, `heroTheme`.

**Produces:** `findHeroArt(hero: string, side: Side, folder?: string): Promise<string | null>`, giving `/hero-art/<file>`. Changed on 2027-01-01: it gives `{ src, artist }`, with the artist from `sources.json` beside the art. The title covers the name printed on the picture, so the page shows it as text.

- [x] **Step 1: Write the failing tests.**
  - `findHeroArt`: front and back; no back art gives null.
  - The route: a picture with its type; 404 for review focus 3. It serves only names found by listing the folder.
  - `R-71 an article looks like its hero`, with a plain test picture `dorinthea.png` in `e2e/fixtures/hero-art/` and `HERO_ART_DIR` set in `playwright.config.ts`: Dorinthea Ironsong fills the hero side with that picture, and the page's `--ground` is the value in `hero-colours.json`; Viserai, the Forsaken shows the card, and `--ground` changes with "Hero side"; a hero without an entry has `--ground` `#14162f`; a reader sees the same.
- [x] **Step 2: Run** `npx vitest run src/server/hero-art.test.ts` and `npx playwright test e2e/hero-pages.spec.ts --no-deps`. Expected: FAIL.
- [x] **Step 3: Implement** the chosen style. Set `--ground`, `--accent` and `--link` on the article page, with the present colours as default. Inside it, `--night`, `--gold` and `--water` take those values, so most rules stay as they are. `#c98d45` and the fixed `rgb(20 22 47 …)` values of the hero side follow them.
- [x] **Step 4: Run everything** as in part 1, Task 3, step 8. Also run the e2e tests once with the real art in place: R-18 must pass. Set R-71 to "green".
- [x] **Step 5: Look at all five heroes** at 1400 x 900 and 900 wide with real pictures. Correct colours that look wrong, with `"fixed": true`. The hero's face must be visible; if the crop hides it, add `"position"` (a CSS `object-position`) to that entry.

### Task 14: Review and trial demo

- [x] **Step 1:** One review by a second agent; fix what is real.
- [x] **Step 2: Stop.** The author opens an article for each of the five heroes, and both sides of Viserai, and judges the art and colours. Changes to the style are made here, before the rest.

### Task 15: The other 89 characters

- [x] **Step 1: Colours for all** with `npm run heroes:colours`. Each character gets an entry, and Min also a back.
- [x] **Step 2: Art for the rest**, by the rules of Task 10, at most about three searches or pages per character, in groups by artist. Add to `sources.json`, and run the script again for those found.
- [x] **Step 3: Make a contact sheet** in the scratchpad: each hero side, small, with name and colours. Correct what looks wrong.
- [x] **Step 4:** Run everything again. The author looks at the sheet, tries a few heroes and accepts. Set R-71 and part 3 to "accepted", and list the characters without art here.

Before the app goes live: ask Legend Story Studios and the artists, or replace the art.

---

# Part 4: dashboard

## Design

- **Pages:** `/` is My Articles, `/public` is Public Articles, `/friends` is Friend Articles. Each has its own address, so the back button, reload and links work. The tabs are links in a `nav` named "Articles"; the open one has `aria-current="page"`. A signed-out visitor to `/public` or `/friends` goes to `/`, the sign-in page, as now.
- **Panel:** one component for all three pages and for `/u/<username>`, replacing `ArticleCard` and the plain list. Mine shows visibility and "Delete"; public and friends' articles show "by <author>"; a profile shows visibility, because its title names the author. The artist stands in the text, because on a small picture it would cover the printed hero name. A hero without full art shows the card; one without colours has the night blue.
- **Small pictures:** the art is up to 1 MB each, too much for a list. `/hero-art/<file>?size=small` gives it 600 pixels wide, made by `sharp`.
- **Lists:** `listMyArticles` goes; `listArticlesOf` with the viewer's own id gives mine. The access rules do not change.
- Region names become "My Articles", "Public Articles" and "Friend Articles". Filters and delete buttons keep their labels.

## Review focus

1. No private or friends' article on `/public`, and no stranger's on `/friends`.
2. Signed out on `/public` and `/friends`.
3. 160 articles on one page: one read of the art folder, not one per article; pictures load when scrolled to.
4. A long title, a hero without art, no results yet, and a narrow window.
5. `size` with any other value gives the whole picture, and the route still serves nothing outside the folder.

### Task 16: Requirements and failing tests

**Files:** `docs/REQUIREMENTS.md`, `docs/DESIGN.md`, `e2e/*.spec.ts`, `e2e/support/app.ts`.

- [x] **Step 1:** R-12, R-14 and R-15 say that each list is a page of its own behind a tab, and that an article shows its hero's art and colours. New R-19 "Switch between the lists": from any of the three pages the tabs open the others, only that list shows, and the open tab is marked.
- [x] **Step 2:** Tests: R-19 in `main-page.spec.ts`; R-12, R-14, R-15, R-18, R-50, R-70 and the visibility tests go to the page they mean. R-71 also checks the art on a panel.
- [x] **Step 3: Run** `npx playwright test e2e/main-page.spec.ts --no-deps`. Expected: R-12 (art), R-14, R-15 and R-19 FAIL.

### Task 17: Lists and small pictures

**Files:** `src/server/article-lists.ts`, `articles.ts`, `hero-art.ts`, `src/app/hero-art/[file]/route.ts` and tests.

- [x] **Step 1: Unit tests first:** my articles in every visibility and only mine, newest first, with hero and record; art for many heroes at once; a small picture is 600 wide, and a picture already smaller is not enlarged. Expected: FAIL.
- [x] **Step 2:** Implement, and run them again. Expected: PASS.

### Task 18: The pages

**Files:** `src/app/page.tsx`, `src/app/public/page.tsx`, `src/app/friends/page.tsx`, `src/app/u/[username]/page.tsx`, `src/components/ArticlePanel.tsx`, `ArticleListPage.tsx`, `PublicArticles.tsx`, `globals.css`; `ArticleCard.tsx` is deleted.

- [x] **Step 1:** Implement. The diamonds come from the record table's own code.
- [x] **Step 2: Run everything:** unit tests, type check and lint together, then all e2e tests. Expected: PASS.
- [x] **Step 3:** Photograph the three pages and a profile at 1400 and 800 wide, with the 162 test articles, and correct what looks wrong.

### Task 19: Review and demo

- [x] **Step 1:** Review by a second agent on "Review focus"; fix what it finds.
- [x] **Step 2: Stop.** Start the app. The author uses the three tabs and accepts. Then R-12, R-14, R-15, R-19 and part 4 become "accepted".

---

# Part 5: fewer choices, One Lotus header

Asked for by the author on 2027-01-02 (`docs/notes.txt`); header and buttons chosen from pictures.

- [x] Only Classic Constructed, Silver Age and Living Legend are offered (R-16).
- [x] Seven heroes that are not playable are gone from the choice and the record table (R-16, R-50).
- [x] The 20 heroes without full art cannot be chosen; `docs/MISSING-ART.md` lists them.
- [x] The main buttons are plain.
- [x] Every page has a slim header with the page links on the right, and the lists have a strip of the One Lotus water below it (R-72). This replaces the large One Lotus header.
- [ ] The author tries it and accepts.

---

# Notes between sessions

- 2027-01-01: plan written. No code changed.
- 2027-01-01: part 1, tasks 1 to 3 done. Task 4 not started: the database `tol` is not migrated, so card images fail under `npm run dev` until `npm run db:prepare`.
- Card Vault image links point at `legendstory-production-s3-public.s3.amazonaws.com`.
- "My articles" shows no hero picture (until part 4), so the R-70 test checks the list "Public Articles". A second R-70 test covers a picture that failed before the page was ready.
- 2027-01-01: review fixes. A failed card search pauses searching for 30 seconds, so `card-images.spec.ts` runs after the other e2e tests; run it alone with `--no-deps`.
- 2027-01-01: part 1 accepted. The newer card data has 94 hero characters instead of 83, so part 3 covers more heroes.
- 2027-01-01: part 2, tasks 5 to 8. Task 9 not started; the database `tol` is untouched. For Task 9 it needs `npm run db:prepare` (migrations: 0009 adds `hero_side`, `has_back`, `back_image_url` and clears every saved image link) and then `npm run cards:import` (newer data, flip sides, `has_back`). Until the migration, `npm run dev` fails on the missing columns; until the import, no hero has a back.
- 0009 clears the links because links saved before it have no back, and part 1 could save the front's picture for a card named after a back, such as "Inner Chi".
- Card Vault flip rule checked on a card that is not a hero: `mistcloak-gully--inner-chi-3`, face `_BACK`, is named "Inner Chi", with the front first in `faces`. `VaultCard` therefore also has `card_id`.
- Screenshots and e2e use stand-in pictures; the hero grid has 44 heroes in Classic Constructed.
- Step 2 of Tasks 7 and 8: the e2e tests were run red only for Task 7, where the build itself failed on the old form; R-18 was not run before the code.
- 2027-01-01: part 2 review fixes: the picked hero and the server's message follow the chosen format, a missing back is asked for again after 7 days, and the text on renamed cards is corrected.
- 2027-01-01: part 2 accepted. Parts 1 and 2 share many files, so they are one commit.
- 2027-01-01: part 3 approved; Task 10 done. `https://legendarystories.net` ("with the blessing of Legend Story Studios") has a page per hero, `/heroes-of-rathe/<hero>-about.html`, most with a 4000 x 1800 video of the full art at `https://d2hl7maqck52px.cloudfront.net/heroes-of-rathe/<hero>.mp4`. An upright cut of 1350 x 1800 from one frame gives Azalea, Dorinthea, Gravy Bones and Viserai. This should also cover most of Task 15. Only installed Chrome (`channel: 'chrome'`) plays the videos; the first frame is black.
- Not found: full art of Viserai, Usurper, so his back keeps the card. Best place to save it by hand: the artist's ArtStation page (Nathaniel Himawan). ArtStation answers 403 to automated requests. `dromai.jpg` stays; its video shows another picture of her.
- `viserai-option-2.jpg` is Viserai, Between Worlds, 1836 x 2560, as an alternative.
- The header's links are hard to read over Dorinthea's light art. Task 13 must darken the top of the hero side more.
- The author saved Viserai, Usurper as `viserai, usurper.jpg`; `viserai-back.jpg` is made from it. They prefer such official prints for every hero. `https://fabtcg.com/digital-assets/hd-assets/` probably has them, but answers 403 to automated requests, so they must be saved by hand.
- Artists found by comparing with the cards: Azalea is Maxim Kostin, Gravy Bones and both Viserais are Nathaniel Himawan. Not known: the pictures of Dorinthea and Dromai.
- After Task 15 every hero has colours, so the R-71 test's hero without an entry (Kano) must then be replaced.
- Tasks 12 and 13 done: 368 unit and 81 e2e tests pass. Nine heroes carry another name before the comma than their character ("Dorinthea Ironsong", "Ser Boltyn"); `hero-slug.ts` lists them. Dorinthea's link colour was corrected by hand (it came out green).
- R-18 is not run against real art: the e2e tests now always use `e2e/fixtures/hero-art`.
- Review of part 3: nothing critical. Fixed: one failed card image lost the whole colour run; art names in another case; a back took the front's crop. Left: `sources.json` containing only `null`, or a folder named like a picture, gives an error page. If `heroes:colours` lists heroes without a picture, run it again with those names: a failed Card Vault search pauses searching for 30 seconds.
- Trial: the author rejected all trial pictures (wrong versions, close-ups) and asked for full art matched by full card name, for every hero. `hero-slug.ts` became `hero-name.ts`; files, `sources.json` and `hero-colours.json` go by card name.
- Art found for 139 of 161 names: legendarystories.net `heroes-of-rathe/full-hero-art` (mostly 466 x 650), and the backs of full-art printings in the card data (`..._BACK.webp`, 546 x 763, with the hero's name at the bottom). Artists come from the card data.
- No full art found, for the author to add: Babaza; Babaza, Bloodbeat Heartfather; Blaze, Firemind; Brutus, Summa Rudis; Ira, Crimson Haze; Katsu; Maxx Nitro; Min, Genius; Min, Mad; Min, Half-Genius; Min, Half-Mad; Prism, Advent of Thrones; Ruu'di, Gem Keeper; Teklovossen, Esteemed Magnate; The Librarian, Magister of History; Theryon, Magister of Justice; Viserai; Vynnset; Zane, Broadly Beloved; Zuul; Zuul, Clubcaste; α-01, First Cogwarden. Run `npm run heroes:colours` after adding them.
- Second trial: the author wanted better quality and the whole picture without fades. The picture now stands alone on the hero side; menu, title and facts are beside it. The 134 small pictures were enlarged four times with Real-ESRGAN (`realesrgan-x4plus`, run once by hand, not part of the project); official prints can still replace them under the same name. `position` in `hero-colours.json` is gone, since nothing is cropped.
- 2027-01-01: part 4, tasks 16 to 19 step 1. `sharp` keeps its own cache by file name, so a replaced picture stayed the old one; it is off in `hero-art.ts`. The review found no access leak; its findings are fixed.
