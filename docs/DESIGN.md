# Tome of Lotus: design

Date: 2026-12-30. Status: approved by the author on 2026-12-30 (Phase 2 gate in `docs/PROCESS.md`).
Requirements: `docs/REQUIREMENTS.md` (approved 2026-12-25). Requirement IDs below refer to it.

## Intent

A multi-user journal app for Flesh and Blood decks, built so that every requirement is a flow the author can perform in the browser and that a Playwright test performs too. The design favours one codebase, one place for access rules, and a swappable source for deck and results data, because that source is still unknown.

## Approaches considered

|     | Approach                                                      | Trade-off                                                                                                                                                                      | Decision                               |
| --- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| A   | One TypeScript app: Next.js, Postgres, Better Auth, BlockNote | One codebase and language end to end; we own the access-rule code                                                                                                              | **Chosen** by the author on 2026-12-30 |
| B   | Go or C# API plus a separate React front end                  | Uses the author's main languages for the backend, but two codebases, a contract between them, and auth and password reset wired by hand; the editor forces TypeScript anyway   | Rejected                               |
| C   | Supabase (auth, database, storage) plus React                 | Auth, reset emails and storage built in; access rules as database policies; about twelve local containers, rules harder to read and test, and tied to Supabase when going live | Rejected                               |

## Architecture

```
Browser (desktop)
  Next.js app (App Router, React, TypeScript)
    pages: sign-in, main, article, profile, settings
    BlockNote editor (sections), autosave
  Next.js server (server actions + route handlers)
    auth (Better Auth)  access rules (canRead / canEdit)  articles, sections, friends
    DeckSource module  -> Fabrary / results source (TBD, see below)
    card data (imported from the-fab-cube)
    image storage (local disk, behind an interface)
  Postgres (Docker)
  Mailpit (Docker, local SMTP catcher for password-reset emails)
```

Everything runs locally: `docker compose up` starts Postgres and Mailpit; `npm run dev` starts the app. Nothing here rules out hosting later (any Node host plus managed Postgres and object storage).

## Decisions

### Stack

- Next.js (current stable, App Router), React, TypeScript, npm.
- Postgres 17 in Docker. Drizzle ORM with SQL migrations checked into the repo.
- Vitest for unit tests, Playwright for e2e.
- `cacheComponents` stays off, and article and profile routes have no `loading.tsx`: with either, Next.js answers 200 before the page can decide on a 404.
- Prettier and ESLint with defaults (2-space indent, single quotes).

### Sign-in (R-01 to R-05)

- Better Auth with email and password, and its username plugin (unique usernames, R-03).
- Password reset sends an email through SMTP; locally that goes to Mailpit, whose web UI and API let the author and the e2e tests open the reset link (R-04). The answer is the same for an email without an account. A link works once, for an hour, and a reset also ends the links of earlier emails. A reset ends every open session.
- Sign-in with Google is postponed (R-02). For when it returns: emails are never confirmed at sign-up, so a Google sign-in must not open an existing password account until its owner has proven the email, for example with a password reset.
- Signed-out visitors get the sign-in page at `/`; article and profile URLs render for them when the content is public (R-05, R-21).

### Access rules (R-20 to R-24, R-30, R-15)

- One server module holds `canRead(viewer, article)` and `canEdit(viewer, article)`. Every page, server action, route handler and image request goes through it.
  - `canEdit`: viewer is the owner.
  - `canRead`: owner; or visibility `public`; or visibility `friends` and an accepted friendship exists.
- Anything a viewer cannot read returns 404, not 403 (R-22, R-23).
- List queries (Public, Friends', profile) filter with the same rules expressed in SQL; unit tests cover both the function and the queries against the same cases.
- Edit controls are not rendered for non-owners, and every write action re-checks `canEdit` on the server (R-24).

### Friends (R-15, R-30 to R-33)

- One row per pair of users, whoever asked. Asking someone whose request is already waiting accepts it, so two people who ask each other become friends.
- Accept and decline act only on a request waiting for the viewer, and remove only on an accepted friendship. A button on an out-of-date page therefore does no harm.
- A declined request leaves no trace, so it can be sent again. A sent request cannot be withdrawn; the requirements do not ask for it.
- Friends are managed in Settings; a profile shows the viewer where they stand with that user.

### Articles and the main page (R-10 to R-15)

- "Create article" on the main page leads to its own page, `/articles/new`, because up to 70 heroes do not fit in a form. It shows one thing after another: the three formats, none chosen; then the heroes legal in the format as picture buttons with a name search (R-16); then, once a hero is picked, the grid closes and shows that hero with "Change hero", followed by title, visibility and the optional Fabrary deck URL. Changing the format keeps the hero if they are legal in the new one, and nothing typed is lost by changing either, or by an error. A signed-out visitor goes to `/`.
- The server checks again that the hero is legal in the format. A given deck is read through `DeckSource` and refused when it is for another hero or format, naming both, because the record would be about something else; decklist blocks keep accepting any deck. On failure nothing is saved and the page shows the error (R-11).
- A deck given there is the article's first list (`is_creation_list`). Without one no list is stored, and the first decklist block is the current list (R-17, R-51).
- The lists are three pages linked from the header (R-19): My Articles, Public Articles (filters for hero and format) and Friend Articles (only those with visibility "friends"; friends' public articles are in the public list), each newest first by last update. They and the profile show articles as panels (`ArticlePanel`): the picture with its credit, and beside it the facts on the hero's `ground`. The box of the picture has the proportions of a card for every hero, and the picture fills it. Panels ask for `/hero-art/<file>?size=small`, 600 pixels wide, because the art is up to 1 MB each.
- Public articles are all sent with the page and filtered in the browser; the filters offer the heroes and formats that occur. A card shows the total of the article's latest list, or "No results yet" when its results were never fetched.
- Delete is a hard delete with a confirmation dialog; sections, lists, results and images go with it (R-13). An image that another article of the owner also shows moves to that article instead, to a public one when there is one.
- The title, visibility and hero side are saved like sections (see Autosave) but two tabs do not conflict: the last save wins. `settings_updated_at` tells a draft kept across a reload whether something was saved after it, and then it is dropped. After such a save the browser refreshes the page's data, so lists show the new title and the picture shows the chosen side.
- A profile shows its owner all their articles, with the visibility on each.

### Sections and the editor (R-40 to R-49)

- Each section is a row: title, fixed creation date, position, and its content as BlockNote JSON in a `jsonb` column.
- New sections are appended at the bottom (highest position). All sections render expanded; collapse state lives only in the page, not the database (R-43).
- Each section renders its own BlockNote editor for the owner and a read-only renderer for readers.
- Blocks:
  - text: BlockNote's built-in paragraph, heading, list and link support, with bold and italic (R-44).
  - image: BlockNote's image block with an upload handler that stores the file through the image storage interface; caption included (R-45).
  - card reference: a custom inline content type. Typing `[[` opens a suggestion menu searching card names; the inline node stores the card id and shows the card image on hover (R-46).
  - decklist: a custom block holding a list id and its Fabrary URL. When the author adds the URL, the server resolves it through `DeckSource`, stores the list, and the block renders name, Fabrary link, equipment and weapons, then cards grouped by pitch with images and counts (R-47). Cards with a colour go under their pitch even when they are equipment; cards that fit nowhere go under "Other". A block whose list does not belong to the article (one copied from another article) shows the form again with the URL filled in; readers see nothing there.
  - Moving and deleting blocks uses BlockNote's block side menu (R-48).
- Autosave: edits are sent about 800 ms after the last change, and on blur or page hide, as one save per section. The server checks `canEdit` and the section's article. Each save carries the section's `version`; a save based on an older version is refused unless the same tab made the last save (`last_writer`), so a stale tab cannot overwrite newer text and a retry is never mistaken for one. Text not yet saved is kept in `sessionStorage` across a reload. The page shows a small saved/saving state (R-49).

### Decklists and the record table (R-47, R-50 to R-53)

- "Latest list" is the last decklist block in the section with the highest position that has one; if no section has one, the creation list (R-51). The section content is the only record of which lists an article has and in what order; the `decklist` rows do not repeat it.
- A list whose block was removed keeps its row until the article is deleted, so undo and cut-and-paste bring it back. Only the owner's page receives such lists; readers never do.
- An article can have no list: the record then says "No deck yet.", and its card on the main page "No results yet".
- The page carries the record of every list, so switching needs no request. After a save that changed the lists, the browser refreshes the page's data. "Refresh results" refreshes the list being shown.
- When lists share a name, the selector adds the section title ("first list" for the creation list).
- The record table lists every hero legal in the article's format (from card data), with wins and losses for the selected list; heroes with no games show 0-0. Living Legend heroes are not legal, so they are listed only when the list has games against them (R-50); so is any other hero not legal in the format. Heroes with games come first, most games first, then the rest by name. A selector picks an older list (R-52).
- Results are stored per list and opponent hero; the list keeps the time they were fetched. They are fetched when a list is added and when the owner clicks "Refresh results", never on page views (R-53).
- When results cannot be fetched, a new list is still added and the page says "Results have not been fetched yet."; a refresh keeps the old results and shows an error.

### DeckSource: the open question

All Fabrary and results access goes through one interface:

```
DeckSource
  getDeck(url) -> { deckId, name, hero, format, cards[] } or a "could not read" error
  getResults(deckId) -> [{ opponentHero, wins, losses }] or an error
```

- The real implementation is not decided. The author is asking the Fabrary, Talishar and Fablazing developers whether an official endpoint exists. Findings so far (2026-12-30): Fabrary shows per-deck results but has no public API; its private GraphQL API needs a signed-in user's token and none of its known queries return results; the third-party Talishar data download has no link from games to Fabrary decks.
- Until it is decided, tests and local development use a fake `DeckSource`, a small local HTTP server with fixture decks and results, selected by env var. Slices that do not need real Fabrary data can be built and accepted against it.
- When an endpoint is confirmed, only the real implementation of this interface is written; if none exists, R-10, R-47 and R-50 to R-53 go back to the author before they are built for real.

### Card data

- A script imports the-fab-cube `flesh-and-blood-cards` English JSON into a `cards` table: id, name, types, pitch, hero flag, legal formats. It is run at setup and can be re-run on new data; it takes no images from that data and keeps the saved links.
- The data is the `outbreak` branch pinned to commit `f30ed316a87721f16cdbf6c4dda539290d362f2d`, because release v8.2.0 lacks newer heroes such as "Viserai, the Forsaken". It changes only when the pin does, and it keeps every card id of v8.2.0, so articles keep working. Lists store card names, and five cards are renamed in the newer data; a list with an old name loses only that card's picture.
- A two-sided hero whose front is saved without its back is asked for again after 7 days. The saved front is given meanwhile, also when that search fails, and is never replaced by nothing.
- `has_back` is true for a hero that is the front of a double-faced card and never its back. Its article's owner can choose which side shows (R-18); a back is asked for through its front, because "Viserai, Usurper" is the back of two Viserais with different pictures.
- The back of a hero's double-faced card, such as "Viserai, Usurper", is not a hero to pick: a hero with a double-faced back and no double-faced front is legal in no format. It is still listed in a record that has games against it.
- Card and hero images come only from Card Vault (R-70). Pages get them through `/api/cards/<id>/image` and nowhere else:
  1. Link saved: redirect to it.
  2. No link, and Card Vault answered less than 7 days ago: 404.
  3. Otherwise ask Card Vault. Save the links, or that there are none. If Card Vault fails or takes over 5 seconds, save nothing, answer 404 and search for no card for the next 30 seconds; saved links still work. A later view tries again.
- The search is `GET <CARD_VAULT_URL>/carddb/api/v1/advanced-search/?q=<name>`, and only a result with the same name and pitch counts. A double-faced card gives two faces, and one search saves the links of both; `?side=back` asks for the back. Each face is a result of its own with the same faces and the same `card_id`, `<front>--<back>`, so a card named after the part behind `--` shows the second face. `CARD_VAULT_URL` defaults to `https://api.cardvault.fabtcg.com`.
- At most 4 searches run at once, and two requests for the same card share one search, because a decklist asks for about 40 images together. A search still waiting its turn when another fails is not made: 40 hanging requests would hold the browser's connections and delay autosave.
- Looking up on first view was chosen. Looking up every card at import makes thousands of requests for cards nobody may open; asking on every view is slow and breaks whenever Card Vault is down.

### Images

- Uploads are stored on local disk under a directory mounted from the project (git-ignored), behind a `Storage` interface (`put`, `get`, `delete`) so object storage can replace it at launch.
- Images are served by a route that checks `canRead` on the owning article. Types limited to PNG, JPEG, WebP, GIF; size limit 10 MB.

### Look

Chosen by the author from mockups on 2026-12-31, after the art of the set One Lotus.

- Dark throughout: night blue pages over the set's blue water, gold (`--gold`) for section headings and the main button, pale text. The colours are the variables at the top of `src/app/globals.css`. One plain font for everything, Source Sans 3.
- The article page has two sides. The hero side is the picture alone, in its own proportions, with nothing over it but the credit; it stays in view. It fills the height of the window, so in a window too narrow for that it loses a little at its sides. The menu, title, hero, format, visibility, record and sections are beside it and scroll. A thin gold line divides them. In a narrow window the writing goes below the hero.
- The article page takes the colours of its hero and side from `src/lib/hero-colours.json`: `ground` (the dark background), `accent` (headings, main button, dividing line) and `link`. The hero's picture, blurred, lies under `ground` at 88 % behind the writing. All text has a contrast of at least 4.5 to 1 there, even where the picture is white. A hero without an entry has the present colours over the water. Menus keep the night blue.
- `npm run heroes:colours` fills that file from the art, or from the card where there is no art; entries are named after the card, and names after `--` limit it, such as `-- "Dromai, Ash Artist"`. Run it after adding art. It leaves an entry with `"fixed": true` alone, which marks a correction by hand.
- The hero side shows full art when the art folder has it, named after the full card name: `Dromai, Ash Artist.jpg` (also png or webp). Capitals, spaces and punctuation do not matter, so "Dash I/O" can be `Dash IO.jpg`. Art of another version of the hero is not used. A back has the name of its own card, `Viserai, Usurper.jpg` (`src/lib/hero-name.ts` lists the backs). Otherwise it shows the card over a blur of its own colours. The folder is `HERO_ART_DIR`, by default `public/art/heroes`, served by `/hero-art/<file>`, so new art appears without a build; the address has the file's time, so a replaced picture shows at once. A file that is no picture counts as no art. `sources.json` in it has the source and artist by card name; a known artist is shown as "Illustration by ..." at the bottom of the picture, beside the logo in `public/art/fab-logo.png`. Pictures have no text of their own: the name and class printed on the card backs, and the credits printed on two others, were painted out on 2027-01-02. The files as they were are in `public/art/originals`. Do the same with new art that has text on it.
- `public/art/`, with the water in `water.jpg`, belongs to Legend Story Studios and is git-ignored, because the repository is public. Without the files the pages are plain night blue. Their rules must be checked before going live.
- Every page has the same slim header (R-72), after fablazing.com: the app's name on the left, the three list links and the account on the right. The three lists have a strip of art below it, as wide as the window: the lotus water of the One Lotus logo picture, in `public/art/strip.jpg`. That file is the bottom of a 720 x 405 picture from the author, with the tip of the logo painted out and enlarged four times with Real-ESRGAN; its artist is not known, so there is no credit. Replace it if a clean original turns up. On an article the header stays in view, and the hero side fills the height below it. "Create article" is above the list. Main buttons (`.primary`) are plain gold rectangles.
- In the record, each game is a diamond: blue for a win, orange for a loss. Above 20 games there are 20, in the same proportion.

### Formats and heroes offered

- `src/lib/formats.ts` has the formats an article can be created for. The card data keeps every format, so adding one back is one line there.
- `src/lib/left-out-heroes.ts` names the heroes that cannot be chosen: `notPlayable`, which are also left out of the record table unless there are games against them, and `missingArt`, which `docs/MISSING-ART.md` explains. The server refuses them too. An article that already has such a hero or format stays as it is.

## Data model

```
user, session, account, verification   (Better Auth tables; user has unique username)

friendship
  id, requester_id -> user, addressee_id -> user,
  status: pending | accepted, created_at
  unique (least(requester, addressee), greatest(requester, addressee)), requester <> addressee
  declined requests and removed friends are deleted rows

article
  id, owner_id -> user, title, visibility: public | private | friends,
  hero_card_id, format, hero_side: front | back, created_at, updated_at,
  settings_updated_at (last change of title, visibility or hero side)

section
  id, article_id -> article, position, title, created_on (date), content (jsonb), version, last_writer, updated_at

decklist
  id, article_id -> article,
  is_creation_list (the others are named by decklist blocks in section.content),
  source_url, source_deck_id, name, hero_card_id, format, cards (jsonb), fetched_at,
  results_fetched_at (null until the results are fetched for the first time)

result
  decklist_id -> decklist, opponent_hero_card_id, wins, losses
  primary key (decklist_id, opponent_hero_card_id)

image
  id (also the storage key), article_id -> article, mime, bytes (size), created_at

card
  id, name, types (text[]), pitch, is_hero, has_back, legal_formats (text[]), living_legend_formats (text[]),
  image_url, back_image_url (Card Vault links; null when not looked up or Card Vault has none),
  image_checked_at (when Card Vault last answered for this card)
```

Deleting an article cascades to its sections, decklists, results and images (files removed through `Storage`), except images moved to another article that shows them. Removing a decklist block or its section keeps the decklist row (see "Decklists and the record table").

## Testing

- Unit (Vitest): access rules, latest-list choice, record table assembly, section ordering, autosave payload handling, card search.
- e2e (Playwright), one test per requirement, named with its ID. They run against the app with Postgres, Mailpit and the fake `DeckSource`; the database is reset once per run, because tests run in parallel; each test makes its own users and titles.
- The card image tests run after the others (a Playwright project of their own), because a failed card search pauses searching for the whole app.
- Done for a slice: its e2e tests pass, the full suite, type check and build pass, and the author accepts it by hand.

## UI contract used by the e2e tests

Fixed in Phase 3 so the tests can be written before the code. Changing any of these means changing the tests in the same change.

- URLs: `/` (sign-in when signed out, My Articles when signed in), `/public`, `/friends`, `/articles/new`, `/articles/<id>`, `/u/<username>`, `/settings`, `/forgot-password`, `/reset-password`. Unreadable articles return HTTP 404 with a "Not found" heading.
- The lists are three pages. The header of every page has, for a signed-in user, a navigation "Articles" of three links: "My Articles" (`/`), "Public Articles" (`/public`, with "Hero" and "Format" filters) and "Friend Articles" (`/friends`). The open one has `aria-current="page"`. Each page has one region with the name of its link, and each entry is an `article` element. "Create article" is a link to `/articles/new`. Delete buttons are named "Delete <title>" and open a dialog with "Cancel" and "Delete".
- New article page: a radio group "Format", a field "Find a hero", one button per hero named exactly as the hero, then "Change hero", "Title", "Visibility", "Fabrary deck URL (optional)", a "Create" button and a "Cancel" link.
- Article page: the title is the level-1 heading; for the owner, "Article title" and "Visibility" fields, a "Hero side" field ("Front", "Back") when the hero has a back, and a status element showing "Saved".
- Sections are regions named by their title, showing the date as `30 Dec 2026`. Owner controls: "Add section" with a "New section title" field, "Section title" field, "Delete section", and "Collapse" / "Expand" toggles for everyone.
- Blocks are inserted with the BlockNote slash menu (`/image`, `/decklist`). A decklist block is a group named "Decklist <deck name>" with a "Fabrary deck URL" field and "Add decklist" button before it is filled. Card references open a suggestion list after `[[`.
- Record table: a table named "Record", one row per legal hero with `W-L`; a "List" selector whose current option ends in "(current)"; text "Current list: <deck name>"; owner button "Refresh results"; without a list, the text "No deck yet.".
- Friends: profile button "Add friend", then "Request sent"; "Accept request" when that user asked first; text "You are friends". Settings, linked from the header, has regions "Friend requests" ("Accept <username>", "Decline <username>") and "Friends" ("Remove <username>"). The visible labels are Accept, Decline and Remove. `/settings` sends a signed-out visitor to `/`.
- Sign-in: "Sign in", "Sign up" link, "Forgot password" link, "Send reset link", "New password", "Reset password". Texts: "Check your email", "Your password has been changed.", "This link no longer works". Errors: "That username is taken", "Invalid email or password"; deck errors contain "could not be read".

Selector details inside third-party widgets (BlockNote menus, image upload, caption) may be adjusted in Phase 5 when the real editor is in place; the behaviour each test checks may not.

## Project CLAUDE.md

Written in Phase 3, once the commands exist. It holds the project goal, pointers to `REQUIREMENTS.md` and `PROCESS.md`, the definition of done, the commands (run, test, e2e, build, containers), and the few order-dependent rules with their reasons. No style rules beyond what the formatter config enforces.

## Left to the builder

- File and folder layout, component structure, naming.
- Exact Drizzle schema syntax and indexes.
- The details of the visual design within "Look".
