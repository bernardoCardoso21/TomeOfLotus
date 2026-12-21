import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { describe, expect, it } from 'vitest';
import { buildCardIndex } from '../src/lib/cards';
import type { DirFs } from '../src/lib/deckFiles';
import { remarkJournal } from '../src/lib/remarkJournal';
import raw from './fixtures/cards.json';

const cards = buildCardIndex(raw);

const files: Record<string, string> = {
  'C:/site/src/content/articles/viserai/decks/v1.txt': `Name: Runes
Fabrary: https://fabrary.net/decks/V1
1x Viserai, Rune Blood
1x Nebula Blade
3x Snatch (red)
2x Sink Below
`,
};

const fs: DirFs = {
  existsSync: (p) => Object.keys(files).some((f) => f.startsWith(`${p}/`)),
  readdirSync: (p) =>
    Object.keys(files)
      .filter((f) => f.startsWith(`${p}/`))
      .map((f) => f.slice(p.length + 1)),
  readFileSync: (p) => {
    if (!(p in files)) throw new Error(`missing ${p}`);
    return files[p];
  },
};

const articleURL = new URL('file:///C:/site/src/content/articles/viserai/article.md');

async function render(md: string, fileURL = articleURL) {
  const processor = await createMarkdownProcessor({ remarkPlugins: [[remarkJournal, { cards, fs }]] });
  return (await processor.render(md, { fileURL })).code;
}

const fence = '```';
const deck = (id: string) => `${fence}deck ${id}\n${fence}`;
const games = `${fence}games\n- { opponent: Kano, order: first, result: W }\n${fence}`;

describe('remarkJournal', () => {
  it('deck fence becomes the version block', async () => {
    const html = await render(`## 2026-12-02 | Start\n\n${deck('v1')}\n`);
    expect(html).toContain('<section class="deck-version" id="deck-v1">');
    expect(html).not.toContain('<code class="language-deck"');
  });

  it('games fence becomes a games table', async () => {
    const html = await render(`## 2026-12-02 | Start\n\n${deck('v1')}\n\n${games}\n`);
    expect(html).toContain('<table');
    expect(html).toContain('Kano');
    expect(html).not.toContain('<code class="language-games"');
  });

  it('blocks render where the fences sit', async () => {
    const html = await render(`## 2026-12-02 | Start\n\nBefore deck.\n\n${deck('v1')}\n\nMiddle.\n\n${games}\n\nAfter games.\n`);
    const order = ['Before deck.', 'deck-version', 'Middle.', '<table', 'After games.'].map((s) => html.indexOf(s));
    expect(order.every((n) => n > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('indented fence fails naming the file', async () => {
    const md = `## 2026-12-02 | Start\n\n${deck('v1')}\n\n- item\n\n  ${fence}games\n  - { opponent: Kano, order: first, result: W }\n  ${fence}\n`;
    await expect(render(md)).rejects.toThrow(/article\.md: deck and games blocks must start at the beginning of a line/);
  });

  it('journal errors reject the render', async () => {
    await expect(render(`## 2026-12-02 | Start\n\n${deck('v1')}\n\n${deck('v3')}\n`)).rejects.toThrow(/v3\.txt not found/);
  });

  it('files outside src/content/articles are untouched', async () => {
    const html = await render(`${deck('v1')}\n`, new URL('file:///C:/site/src/pages/about.md'));
    expect(html).toContain('<pre class="astro-code');
    expect(html).not.toContain('deck-version');
  });
});
