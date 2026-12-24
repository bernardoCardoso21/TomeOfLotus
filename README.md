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
  decks/v1.txt      one FaBrary card list per deck version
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

A deck file is the text from FaBrary's Copy card list button, pasted as is. The hero comes from the `Hero:` line, and the deck's FaBrary link must appear somewhere in the text:

```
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

Made with love at the FaBrary
See the full deck @ https://fabrary.net/decks/<id>
```

Bad content (an unknown card or hero, a missing deck file, an invalid game field) fails the build with a message naming the file. Nothing is skipped silently.

## Editing on the site

Editors are GitHub accounts with Write access to `bernardoCardoso21/TomeOfLotus`.

- Sign in with GitHub from the header.
- "New journal" on the home page opens a form: paste the deck from FaBrary (Copy card list on the deck page), then add a title and summary. The hero, cards and FaBrary link come from that text, and a line under it shows what was read. Errors show under each field before anything is saved.
- Each journal card has a Delete button. Type the journal's slug to confirm.

Every change is a commit to `main`. It is live after the rebuild, about 2 minutes later. Text added after the first entry is edited in `article.md` on GitHub or locally.

## Deploying

Push to `main`. GitHub Actions runs `npm run check` and publishes to GitHub Pages in about a minute.

## Setting up the editor

The repo owner does this once. Without it the site still builds and works, but the Sign in link and editor buttons don't appear.

The site is static, so it can't hold the secret GitHub needs to sign people in. A small free Cloudflare Worker (`auth-worker/`) holds that secret and swaps GitHub's login code for a token. The GitHub App is what people sign in to; its tokens can only reach this repo's files and expire after 8 hours.

The App needs the Worker's URL and the Worker needs the App's keys, so do the steps in this order.

### 1. Deploy the Worker

You need a free Cloudflare account ([dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up)). Wrangler, Cloudflare's CLI, runs through `npx` and isn't a project dependency.

```sh
cd auth-worker
npx wrangler login     # opens the browser to authorize Wrangler
npx wrangler deploy
```

On your first deploy Wrangler asks you to pick a `workers.dev` subdomain. When it finishes it prints the Worker URL, for example `https://tome-of-lotus-auth.<your-subdomain>.workers.dev`. Keep it for the next steps. Sign-in won't work until step 3.

### 2. Create the GitHub App

On GitHub, click your profile picture > **Settings** > **Developer settings** (bottom of the left sidebar) > **GitHub Apps** > **New GitHub App**. Pick **GitHub Apps**, not OAuth Apps; it's a different form.

Fill in the form from top to bottom:

| Field | Value |
|---|---|
| GitHub App name | Any unused name, e.g. `Tome of Lotus editor` |
| Homepage URL | `https://bernardocardoso21.github.io/TomeOfLotus/` |
| Callback URL | `<Worker URL>/callback`, e.g. `https://tome-of-lotus-auth.<your-subdomain>.workers.dev/callback`. It comes right after Homepage URL. |
| Expire user authorization tokens | Leave checked |
| Request user authorization (OAuth) during installation | Leave unchecked |
| Enable Device Flow | Leave unchecked |
| Setup URL | Leave empty |
| Webhook > Active | **Uncheck** (the Webhook URL field then disappears) |
| Permissions > Repository permissions > Contents | **Read and write** (Metadata becomes Read-only by itself) |
| Where can this GitHub App be installed? | Only on this account |

Click **Create GitHub App**. On the app's settings page that opens:

1. Copy the **Client ID** (starts with `Iv`), not the App ID.
2. Under **Client secrets**, click **Generate a new client secret** and copy it now. GitHub shows it only once.
3. In the left sidebar click **Install App**, then **Install** next to your account. Choose **Only select repositories**, select `TomeOfLotus`, and click **Install**.

### 3. Give the keys to the Worker

From `auth-worker/`, run these two commands exactly as written. `CLIENT_ID` and `CLIENT_SECRET` are the names of the secrets, so type them as shown. Paste the value only at the `Enter a secret value` prompt, never in the command itself:

```sh
npx wrangler secret put CLIENT_ID       # the Client ID from step 2
npx wrangler secret put CLIENT_SECRET   # the client secret from step 2
```

The Worker uses them right away; you don't need to redeploy. `ALLOWED_ORIGINS` in `wrangler.toml` already lists the Pages site and `http://localhost:4321`.

### 4. Turn the editor on for the live site

In the GitHub repo go to **Settings** > **Secrets and variables** > **Actions**, open the **Variables** tab (not Secrets), and click **New repository variable** twice:

| Name | Value |
|---|---|
| `EDITOR_AUTH_URL` | The Worker URL, with no trailing slash |
| `EDITOR_CLIENT_ID` | The Client ID |

The values go into the site at build time, so push a commit or re-run the latest **Deploy** workflow from the **Actions** tab. When it finishes, **Sign in** appears in the header.

### 5. Turn the editor on locally (optional)

Create `.env` in the project root (it's git-ignored) and restart `npm run dev`:

```sh
PUBLIC_EDITOR_AUTH_URL=https://tome-of-lotus-auth.<your-subdomain>.workers.dev
PUBLIC_EDITOR_CLIENT_ID=<Client ID>
```

### 6. Add editors

Under the repo's **Settings** > **Collaborators**, add each friend with Write access. They just click **Sign in** on the site and don't need any setup. Collaborators can also push to the repo directly.

### If sign-in fails

- **`invalid return_to`** from the Worker: you're signing in from an origin that isn't in `ALLOWED_ORIGINS`. Add it to `auth-worker/wrangler.toml` and run `npx wrangler deploy`.
- **GitHub says the redirect URI isn't associated with this application**: the Callback URL in the App doesn't exactly match `<Worker URL>/callback`.
- **"Your GitHub account can't edit this site"**: that account isn't a collaborator with Write access.

## Project layout

- `src/lib/`: parsers, stats and card lookup, one small module per concern.
- `src/pages/`: Astro pages; thin, they call `src/lib/`.
- `tests/`: Vitest tests, one file per `src/lib/` module.
- `docs/`: spec, development workflow and design notes.
- `brain/`: Obsidian vault with the backlog, task plans and notes for agents.

## How it's built

Features are designed in `docs/superpowers/` and split into plans in `brain/plans/`, then built by Noodle agents working from `brain/todos.md`. See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
