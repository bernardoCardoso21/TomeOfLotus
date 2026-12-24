# The editor commits to GitHub, not to disk

`/new` (and the other editor actions) write through the GitHub API to `main`. A journal saved from `npm run dev` lands on GitHub, not in the local `src/content/articles/`, so the local dev server 404s on it until `git pull`.

The page checks the deck against the card list of the server that serves it. Run locally, that is the working tree's code and dataset pin; CI builds the committed code. Uncommitted changes to `cards.ts` or `deck.ts` let the local editor accept a deck that then fails the deploy (first Viserai journal: "unknown hero" because the [[card-dataset-pin]] was uncommitted).
