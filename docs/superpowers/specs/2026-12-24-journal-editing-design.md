# Journal editing on the site: design

Date: 2026-12-24

Lets a journal's owner add, edit and delete sections from the journal's own page on the live site, like a blog. Adds per-journal ownership. Supersedes the "Editing an existing journal's text, sections, games or deck versions in the browser" and "per-journal ownership" non-goals in `docs/superpowers/specs/2026-12-23-site-editor-design.md`, and the "Editing journal text in the browser" non-goal in `docs/SPEC.md`.

## Intent

The site can start and delete a journal but not write in one. Updating a journal means editing `article.md` on GitHub by hand, typing YAML for games. The author found this does not fit the purpose of the app: a running log per deck, kept while testing it.

As a user: open my journal; see every earlier section with everything in it (notes, ideas, games, record, decklist); add a new section and put that session's ideas, games, reports and deck changes in it. Everyone can read every journal; only its owner can change it.

## Goals

- On a journal's page, its owner sees "Add section", and Edit and Delete on each section.
- A section form, not raw markdown: date, title, tags, notes, games, optional new deck version, sideboard plans.
- After saving, the owner's page shows the change at once. Other readers see it after the usual rebuild (about 2 minutes).
- A save can never break the deploy: the browser runs the same checks the build runs on the whole resulting journal before committing, and shows errors next to the field.
- Each journal has an owner (a GitHub username). Only the owner sees edit controls for it, including Delete journal on the home page.
- New journals record their creator as owner.

## Non-goals

- Enforced ownership. Editors stay repo collaborators with Write access, who can change any file on GitHub directly. Ownership is a rule the site follows, enough for a few trusted friends (author's decision).
- Any override for the repo owner on other people's journals.
- Instant updates for readers other than the person who saved.
- Editing a journal's title, summary or hero in the browser.
- Editing deck versions other than through the section that introduces them.
- Undo beyond git history.

## Anti-goals

- A server or database holding content. `article.md` plus `decks/*.txt` stay the source of truth; "adding an article is adding a folder" still holds.
- Any hosting cost.
- Typing YAML or fenced blocks to log a game.
- New npm dependencies.
- Building HTML from user text with `innerHTML` without escaping.
- A save that commits a journal the build would reject.

## Constraints

- GitHub Pages static build; commits through the GitHub API (`src/lib/githubRepo.ts` `commitChanges`, one commit, retry when `main` moves).
- Browser code imports only browser-safe modules from `src/lib/`. The card list reaches the browser as `editor/cards.json` (`buildCardIndex`), as `/new/` does.
- Markdown rendering at build time goes through remark plugins (`remarkEntries`, `remarkJournal`, `remarkCardMentions`); there is no markdown renderer in the browser and none may be added as a dependency.
- Internal links from `import.meta.env.BASE_URL`.
- Bad content still fails the build naming the file.

## Approaches

| Decision | Options considered | Chosen |
|---|---|---|
| What "real time" means | Owner's own view instant; every reader instant (needs live content serving); preview while typing only | **Owner's view instant**, readers after the rebuild (author) |
| Who edits | Invited friends, ownership as a site rule; invited friends, ownership enforced by the Worker committing for them; any GitHub user | **Invited friends, site rule** (author) |
| What can be done to saved sections | Edit and delete; add only; edit only | **Edit and delete** (author) |
| Where sections live | Edit one section's slice of `article.md`; one file per section; raw markdown box with preview | **Slice of `article.md`** (author). No format change, no migration, build and parsers untouched. One file per section changes the loader and migrates journals for a benefit only heavy concurrent editing needs. A markdown box keeps the YAML friction. |

## How it works

### Ownership

- `articleSchema` gains a required `owner: string` (GitHub login). `src/content/articles/viserai/article.md` gets `owner: bernardoCardoso21`. A journal without `owner` fails the build naming the file.
- After sign-in the page fetches `GET /user` once per tab and caches the login next to the existing `canEdit` result in `sessionStorage`.
- A user may edit a journal when `canEdit` is `yes` (push permission) and their login equals the journal's `owner`, compared case-insensitively. The article page and each home-page card carry the owner in a data attribute.
- `/new/` writes `owner: <login>` into the new journal's frontmatter.
- Home page: the delete button shows only on journals the signed-in user owns.

### Editing on the article page

- The owner sees an "Add section" button above the sections and Edit / Delete on each section heading. Readers and signed-out visitors see nothing new.
- The form opens inline in place of the section (or at the top for a new one). Fields:
  - Date (defaults to today), title, tags (`a-z 0-9 -`, as today).
  - Notes: textarea; markdown and `[[Card Name]]` / `[[Card Name (red)]]` mentions allowed.
  - Games: rows of opponent (hero list), first/second, W/L, event, note. Add / remove row. Game date defaults to the section date and is not shown unless it differs.
  - Deck: "same deck" or "new version: paste FaBrary export" (link field when the export has none, as in `/new/`).
  - Sideboard plans: rows of opponent, cards in, cards out, note.
- Before editing, the page reads the current `article.md` and `decks/` from `main` through the API, so it edits the latest text, not the possibly stale built page.

### Reading and writing a section

- A section is the text from its `## YYYY-MM-DD | title #tags` heading to the next `##` heading or the end of the file, in file order.
- Opening a section for editing splits its body into: notes (everything outside journal fences), the `deck` marker, the `games` block(s), the `sideboard` block(s). Several blocks of one kind merge into one list.
- Saving writes the section back in a fixed layout: heading, notes, deck marker, games block, sideboard block. A hand-written section with blocks between paragraphs gets this layout the first time it is saved from the site.
- New sections are appended at the end of the file; display order already sorts by date.
- Games and sideboards are written as YAML with the `yaml` package already used by the parsers, using the keys of today's format (`docs/SPEC.md`), omitting defaults (`date` equal to the section date, `deck`).
- A new deck version takes the next free `vN`, writes `decks/vN.txt`, and puts ```` ```deck vN ```` in the section. Editing that section can replace the export (rewrites `vN.txt`) or switch back to "same deck".
- Deleting a section removes its slice. If it introduced a version, `decks/vN.txt` is deleted too.
- At save time the page re-reads `article.md`, finds the section by its original heading text and occurrence, and refuses with "This section changed since you opened it. Reload to see the latest." if it is gone or its text differs.

### Checks before committing

The browser builds the whole resulting journal with `buildJournal` (heroes, cards, games, sideboards, deck versions, explicit `deck:` references) and checks every `[[mention]]` resolves, using the card index from `editor/cards.json`. Any error shows next to the field it came from (or above the form when it comes from another section) and nothing is committed. Mention checking moves into a browser-safe function shared with `remarkCardMentions`.

### Commit

One commit per save with every changed file: `feat: add <date> section to <slug>`, `fix: edit <date> section of <slug>`, `chore: remove <date> section from <slug>`.

### The owner's instant view

- After a successful commit the page shows the saved section in place, rendered in the browser: heading, tags, notes (paragraphs, line breaks, links, bold/italic, lists, card mentions; anything else shown as plain text), and the deck, games and sideboard with the existing `journalHtml` functions. A deleted section disappears.
- A banner reads "Saved. Stats and full formatting update when the site rebuilds (about 2 minutes)." The stats header and charts stay as built until then.
- The pending change is kept in `localStorage` per journal, so a reload within those minutes still shows it. The built page carries a hash of its `article.md`; when it matches the saved text's hash, the pending copy is dropped.

## Docs to update

`docs/SPEC.md` (non-goal, content model gets `owner`), `docs/superpowers/specs/2026-12-23-site-editor-design.md` (point to this design), `README.md` (editing journals, ownership), `CLAUDE.md` (frontmatter has `owner`).

## Left to the builder

Markup and styling of the form, rows and banner within the existing dark style; how the notes subset is rendered in the instant view; the hash function; module boundaries in `src/lib/` (one small module per concern, each with Vitest tests: section split/serialize, ownership check, pending overlay).

## Calls made by the designer (check these)

- `owner` is required, and Viserai is migrated to you.
- No admin override for the repo owner.
- Title, summary and hero stay uneditable in the browser.
- In the instant view the stats header and charts wait for the rebuild; only the sections update at once.
- Editing a hand-written section re-lays out its blocks.
- Deleting a section that introduced a deck version deletes that version's file.
