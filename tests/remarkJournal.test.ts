import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { VFile } from 'vfile';
import { describe, expect, it } from 'vitest';
import { buildCardIndex } from '../src/lib/cards';
import type { DirFs } from '../src/lib/deckFiles';
import { remarkJournal } from '../src/lib/remarkJournal';
import raw from './fixtures/cards.json';

const cards = buildCardIndex(raw);

const site = (rel: string) => new VFile({ path: new URL(`file:///C:/site/${rel}`) }).path.replace(/\\/g, '/');

const files: Record<string, string> = {
  [site('src/content/articles/viserai/decks/v1.txt')]: `Name: Runes
Fabrary: https://fabrary.net/decks/V1
1x Viserai, Rune Blood
1x Nebula Blade
3x Snatch (red)
2x Sink Below
`,
  [site('src/content/articles/sb/decks/v1.txt')]: `Name: Runes
Fabrary: https://fabrary.net/decks/V1
1x Viserai, Rune Blood
1x Nebula Blade
3x Snatch (red)
2x Sink Below
Sideboard
2x Snatch (blue)
`,
  [site('src/content/articles/two/decks/v1.txt')]: `Name: Runes
Fabrary: https://fabrary.net/decks/V1
1x Viserai, Rune Blood
1x Nebula Blade
3x Snatch (red)
2x Sink Below
`,
  [site('src/content/articles/two/decks/v2.txt')]: `Name: Runes 2
Fabrary: https://fabrary.net/decks/V2
1x Viserai, Rune Blood
1x Nebula Blade
2x Snatch (red)
3x Sink Below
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

const sbURL = new URL('file:///C:/site/src/content/articles/sb/article.md');
const sideboard = `${fence}sideboard\n- { opponent: Kano, in: [Snatch (blue)], out: [Sink Below], note: Race them }\n${fence}`;

describe('remarkJournal', () => {
  it('deck fence becomes the version block', async () => {
    const html = await render(`## 2026-12-02 | Start\n\n${deck('v1')}\n`);
    expect(html).toContain('<div class="deck-version" id="version-v1">');
    expect(html).not.toContain('<code class="language-deck"');
  });

  it('games fence becomes a game list', async () => {
    const html = await render(`## 2026-12-02 | Start\n\n${deck('v1')}\n\n${games}\n`);
    expect(html).toContain('<ol class="game-list">');
    expect(html).toContain('Kano');
    expect(html).not.toContain('<code class="language-games"');
  });

  it('blocks render where the fences sit', async () => {
    const html = await render(`## 2026-12-02 | Start\n\nBefore deck.\n\n${deck('v1')}\n\nMiddle.\n\n${games}\n\nAfter games.\n`);
    const order = ['Before deck.', 'deck-version', 'Middle.', 'game-list', 'After games.'].map((s) => html.indexOf(s));
    expect(order.every((n) => n > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('indented fence fails naming the file', async () => {
    const md = `## 2026-12-02 | Start\n\n${deck('v1')}\n\n- item\n\n  ${fence}games\n  - { opponent: Kano, order: first, result: W }\n  ${fence}\n`;
    await expect(render(md)).rejects.toThrow(/article\.md: deck, games and sideboard blocks must start at the beginning of a line/);
  });

  it('journal errors reject the render', async () => {
    await expect(render(`## 2026-12-02 | Start\n\n${deck('v1')}\n\n${deck('v3')}\n`)).rejects.toThrow(/v3\.txt not found/);
  });

  it('files outside src/content/articles are untouched', async () => {
    const html = await render(`${deck('v1')}\n`, new URL('file:///C:/site/src/pages/about.md'));
    expect(html).toContain('<pre class="astro-code');
    expect(html).not.toContain('deck-version');
  });

  it('second version block shows changes from the first', async () => {
    const html = await render(`## 2026-12-02 | Start

${deck('v1')}

## 2026-12-03 | Tweak

${deck('v2')}
`, new URL('file:///C:/site/src/content/articles/two/article.md'));
    const second = html.indexOf('id="version-v2"');
    expect(second).toBeGreaterThan(-1);
    expect(html.slice(0, second)).not.toContain('deck-version__changes');
    const rest = html.slice(second).replace(/<[^>]+>/g, '');
    expect(rest).toContain('Changes from Runes: +1 Sink Below (red) · −1 Snatch (red)');
  });

  it('only the older version section repeats its deck panel', async () => {
    const html = await render(`## 2026-12-02 | Start

${deck('v1')}

## 2026-12-03 | Tweak

${deck('v2')}
`, new URL('file:///C:/site/src/content/articles/two/article.md'));
    const second = html.indexOf('id="version-v2"');
    expect(html.slice(0, second)).toContain('<section class="deck-panel" id="deck-v1">');
    expect(html.slice(second)).not.toContain('deck-panel');
    expect(html.slice(second)).toContain('href="#current-deck"');
  });

  it('sideboard fence becomes a sideboard table', async () => {
    const html = await render(`## 2026-12-02 | Start\n\n${deck('v1')}\n\nBefore.\n\n${sideboard}\n`, sbURL);
    expect(html).not.toContain('<code class="language-sideboard"');
    const table = html.lastIndexOf('<div class="sideboard-block">');
    expect(table).toBeGreaterThan(html.indexOf('Before.'));
    expect(html.slice(table)).toContain('1x Snatch (blue)');
    expect(html.slice(table)).toContain('Race them');
  });

  it('indented sideboard fence fails naming the file', async () => {
    const md = `## 2026-12-02 | Start\n\n${deck('v1')}\n\n- item\n\n  ${fence}sideboard\n  - { opponent: Kano, in: [Snatch (blue)], out: [Sink Below] }\n  ${fence}\n`;
    await expect(render(md, sbURL)).rejects.toThrow(/sb.article\.md: .*blocks must start at the beginning of a line/);
  });
});
