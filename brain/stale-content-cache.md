# Stale content cache

Astro keeps the content collection in `node_modules/.astro/data-store.json`. After article folders are moved or deleted outside the dev server, `npm run build` can still render the old articles and fail with "decks/v1.txt not found" for a file that is gone. Deleting `.astro/` and `dist/` does not help.

Fix: `rm node_modules/.astro/data-store.json`, then rebuild. CI starts from a fresh `npm ci`, so it never sees this.

With zero articles the build passes but logs `The collection "articles" does not exist or is empty` per page; that is expected.

It also bites when only a `decks/*.txt` file changes: the build can fail with "markdown failed to render" for an article whose `article.md` is fine. Same fix.
