# Tome of Lotus

A static [Astro](https://astro.build) site of Flesh and Blood deck journals: dated entries about a deck, its versions, games played and sideboard plans, with stats computed from the logs. Live at https://bernardocardoso21.github.io/TomeOfLotus/. This is a fan site and is not affiliated with Legend Story Studios.

## Run it locally

You need Node 22.

```sh
npm ci
npm run dev     # http://localhost:4321/TomeOfLotus/
npm run check   # tests + type check + build; must pass before pushing
```

The first build downloads the card dataset into `.cache/`. It is not committed.

## Writing a journal

Each journal is one folder. Adding a journal never needs code changes. A journal can be started from the site (see [Editing on the site](#editing-on-the-site)); after that, later entries are written in its `article.md`, either in GitHub's web editor or locally.

```
src/content/articles/<slug>/
  article.md        frontmatter + dated sections
  decks/v1.txt      one FaBrary export per deck version
  decks/v2.txt
```

`article.md` starts with frontmatter:

```yaml
---
title: "Viserai: Runechants"
hero: Viserai
summary: "Runechant Viserai at the local Armory."
---
```

The body is a list of dated sections. A heading may end in `#tags`:

```md
## 2026-12-02 | First Armory #armory #deckbuilding
```

Inside a section, mention cards as `[[Nebula Blade]]` or, with a pitch, `[[Read the Runes (red)]]`. Three fenced blocks add structured content.

A deck marker shows the list from `decks/<version>.txt` (the block is empty):

````md
```deck v1
```
````

A games block logs games for the stats:

````md
```games
- opponent: Briar
  order: first      # first | second
  result: W         # W | L
  event: Armory
  note: "Optional note"
```
````

A sideboard block records a plan for a matchup. Cards coming `in` must be in the sideboard of the section's deck version, and cards going `out` in its main deck:

````md
```sideboard
- opponent: Briar
  in: [2x Arcanic Crackle (red)]
  out: [2x Sink Below (red)]
  note: "Optional note"
```
````

A deck file is the FaBrary text export with its URL on the first line:

```
Fabrary: https://fabrary.net/decks/<id>
Name: Viserai Runechants v1
Hero: Viserai, Rune Blood
Format: Classic Constructed

Arena cards
1x Nebula Blade

Deck cards
3x Read the Runes (red)
3x Sink Below (red)

Sideboard
2x Arcanic Crackle (red)
```

Bad content (an unknown card or hero, a missing deck file, an invalid game field) fails the build with a message naming the file. Nothing is skipped silently.

## Editing on the site

Editors are GitHub accounts with Write access to `bernardoCardoso21/TomeOfLotus`.

- Sign in with GitHub from the header.
- "New journal" on the home page opens a form: paste the FaBrary deck export, then fill in title, hero and summary. Errors show under each field before anything is saved.
- Each journal card has a Delete button. Type the journal's slug to confirm.

Every change is a commit to `main`. It is live after the rebuild, about 2 minutes later. Text added after the first entry is edited in `article.md` on GitHub or locally.

## Deploying

Push to `main`. GitHub Actions runs `npm run check` and publishes to GitHub Pages in about a minute.

## Setting up the editor

One-time setup by the repo owner. Without it the site still builds and works; the editor controls are just absent.

1. Create a GitHub App with callback URL `<worker URL>/callback`, repository permission Contents read and write, and no webhook. Install it on this repo and generate a client secret.
2. Deploy the token-exchange Worker:

   ```sh
   cd auth-worker
   npx wrangler deploy
   npx wrangler secret put CLIENT_SECRET
   ```

   Set `CLIENT_ID` (the GitHub App's client ID) as a var. `ALLOWED_ORIGINS` in `wrangler.toml` already lists the Pages origin and `http://localhost:4321`.
3. Add repository variables `EDITOR_AUTH_URL` (the Worker URL, no trailing slash) and `EDITOR_CLIENT_ID`.
4. For local development, create a git-ignored `.env`:

   ```sh
   PUBLIC_EDITOR_AUTH_URL=https://<worker URL>
   PUBLIC_EDITOR_CLIENT_ID=<client ID>
   ```

5. Add each friend as a collaborator with Write access. Collaborators can also push to the repo directly.

## Project layout

- `src/lib/`: parsers, stats and card lookup, one small module per concern.
- `src/pages/`: Astro pages; thin, they call `src/lib/`.
- `tests/`: Vitest tests, one file per `src/lib/` module.
- `docs/`: spec, development workflow and design notes.
- `brain/`: Obsidian vault with the backlog, task plans and notes for agents.

## How it's built

Features are designed in `docs/superpowers/` and split into plans in `brain/plans/`, then built by Noodle agents working from `brain/todos.md`. See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
