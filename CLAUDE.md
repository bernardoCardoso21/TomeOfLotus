# Tome of Lotus

A multi-user journal app for Flesh and Blood decks. What it does is defined only in `docs/REQUIREMENTS.md`; how it is built is in `docs/DESIGN.md`; how we work is in `docs/PROCESS.md`. Read the requirement and the design section for whatever you touch. The v1 code (tag `legacy-v1`) is not a source of requirements or code.

## Done

A requirement is done when its e2e test passes (`e2e/*.spec.ts`, test named with the requirement ID), the full suite, type check, lint and build pass, and the author has used the slice by hand and accepted it. Passing tests alone is not done: v1 passed every check and still could not do what the author wanted.

## Commands

- `docker compose up -d`: Postgres (port 5433, databases `tol` and `tol_test`) and Mailpit (SMTP 1025, UI 8025). Needed for dev and e2e.
- `npm run db:prepare`: migrate the database and import the card data if there is none. `npm run cards:import` imports again. After changing `src/db/schema.ts`, run `npm run db:generate` first.
- `npm run heroes:colours`: fill `src/lib/hero-colours.json` from the hero art or cards (DESIGN.md, "Look"). It uses the database in `.env.local`.
- `npm run dev`: the app on http://localhost:3000. It needs `npm run dev:deck-source` running and a `.env.local` with the variables listed in `playwright.config.ts`, pointing at database `tol` and `APP_URL=http://localhost:3000`. Leave `CARD_VAULT_URL` out of `.env.local` to use the real Card Vault.
- `npm test`: Vitest, against the database `tol_unit`, which it creates.
- `npm run test:e2e`: Playwright. It starts the fake deck source (port 4010) and a production build of the app on port 3100 against `tol_test`, with the env in `playwright.config.ts`.
- `npm run typecheck`, `npm run lint`, `npm run build`, `npm run format`.

## Rules that matter here

- Requirement changes go to `docs/REQUIREMENTS.md` first, then the e2e test, then the code. Never only the code; that is how v1's code and specs drifted apart.
- The e2e tests depend on the URLs and labels in DESIGN.md, "UI contract used by the e2e tests". If you change one, change the test in the same change.
- Every read and write of an article goes through the access-rule module (`canRead` / `canEdit`); unreadable content is a 404. These rules are the product's privacy promise.
- All deck and results data goes through `DeckSource`. The real source is undecided (see DESIGN.md); the fake one in `e2e/fake-deck-source` is what tests and local dev use.
- Commit only when the author asks, with Conventional Commits.
