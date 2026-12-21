# Astro markdown pipeline gotchas

Learned wiring the remark plugins into `astro.config.mjs` (task 11).

- **Config module runner closes early.** Modules imported by `astro.config.mjs` run in Vite's config module runner, which is closed before content renders. A remark plugin that does a dynamic `import()` at render time (like `loadCardIndex` loading `node:fs/promises`) fails with "Vite module runner has been closed". Do async loading at top level of the config and pass the result as a plugin option (`[remarkCardMentions, { cards }]`).
- **Glob loader swallows render errors.** When a remark plugin throws, the `glob()` loader logs `Error rendering ...` and stores the entry with `rendered` undefined; `npm run build` still exits 0 and the page renders an empty `<Content />`. The article page throws when `article.rendered` is missing so bad content fails the build.
- **Stale data store.** Rendered markdown is cached in `node_modules/.astro/data-store.json`. After changing plugins, `rm -rf node_modules/.astro .astro` before trusting a build.
- `markdown.remarkPlugins` logs a deprecation warning in Astro 6; it still works.
