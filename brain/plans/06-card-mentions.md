# 06 Card mentions

## Goal

A remark plugin that turns `[[Card Name]]` and `[[Card Name (red)]]` in article markdown into styled card mentions with a hover image preview, failing the build on unknown cards. See `docs/SPEC.md` (`article.md`).

## Files

- Create `src/lib/remarkCardMentions.ts`
- Create `tests/remarkCardMentions.test.ts`
- Do not edit `package.json` (that would make this task sequential). Import only types from `mdast` (`@types/mdast` is installed) and `vfile`. In tests, run the plugin through `createMarkdownProcessor({ remarkPlugins: [...] })` from `@astrojs/markdown-remark` (installed with Astro; the same pipeline Astro uses).

Registering the plugin in `astro.config.mjs` is task 11, not this one.

## Depends on

01 card-loader.

## Mode

parallel

## Interfaces

Consumes:

```ts
// src/lib/cards.ts
export type Pitch = 'red' | 'yellow' | 'blue';
export interface Card { name: string; pitch: Pitch | null; types: string[]; imageUrl: string | null }
export interface CardIndex { findAny(name: string, pitch: Pitch | undefined, context: string): Card; /* ... */ }
export function loadCardIndex(): Promise<CardIndex>;
```

Produces:

```ts
export function remarkCardMentions(options?: { cards?: CardIndex }): (tree: Root, file: VFile) => Promise<void>;
```

- Defaults to `await loadCardIndex()` when `options.cards` is absent.
- Find `[[...]]` in text nodes (not in code or inline code). Inside: card name, optional ` (red|yellow|blue)`.
- Resolve with `cards.findAny(name, pitch, file.path)`; unknown names fail the build with `${file.path}: unknown card "X"`.
- Output an HTML node: `<span class="card-mention" tabindex="0">Card Name<img class="card-mention__preview" src="..." alt="Card Name" loading="lazy"></span>`. Text is the name as written (without the pitch suffix; add a pitch class such as `card-mention--red`). Omit the `<img>` when `imageUrl` is `null`. Escape the name in HTML.
- This task produces markup and classes only; the hover/focus preview CSS is task 13. `tabindex="0"` gives tap-to-focus on touch.

## Tests (`tests/remarkCardMentions.test.ts`, with a stub `CardIndex`)

- `"[[Card Name]]" becomes a card-mention span with the card image`
- `"[[Card Name (red)]]" passes pitch red to findAny and shows "Card Name"`
- `several mentions in one paragraph are all replaced`
- `mentions inside inline code are left alone`
- `unknown card fails naming the file path and the card`
- `card with null imageUrl renders no img`
- `card names are HTML-escaped`

## Acceptance

- Tests above pass.
- `npm run check` passes.
