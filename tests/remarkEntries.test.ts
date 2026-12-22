import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { describe, expect, it } from 'vitest';
import { remarkEntries } from '../src/lib/remarkEntries';

const articleURL = new URL('file:///C:/site/src/content/articles/viserai/article.md');

async function render(md: string, fileURL = articleURL, base = '/') {
  const processor = await createMarkdownProcessor({ remarkPlugins: [[remarkEntries, { base }]] });
  return (await processor.render(md, { fileURL })).code;
}

const journal = [
  '## 2026-12-10 | First steps',
  '',
  'Older entry.',
  '',
  '## 2026-12-17 | Testing the blue build',
  '',
  'Newer entry.',
  '',
  '### Notes',
  '',
  'Sub section.',
].join('\n');

describe('remarkEntries', () => {
  it('entries render newest first', async () => {
    const html = await render(journal);
    expect(html.indexOf('Newer entry.')).toBeGreaterThan(-1);
    expect(html.indexOf('Newer entry.')).toBeLessThan(html.indexOf('Older entry.'));
    expect(html.indexOf('Sub section.')).toBeLessThan(html.indexOf('Older entry.'));
    expect(html.match(/<details class="entry"/g)).toHaveLength(2);
  });

  it('newest section is open, older ones closed', async () => {
    const html = await render(journal);
    expect(html.match(/<details class="entry" open>/g)).toHaveLength(1);
    expect(html.indexOf('<details class="entry" open>')).toBeLessThan(html.indexOf('Newer entry.'));
    const second = html.indexOf('<details class="entry">');
    expect(second).toBeGreaterThan(html.indexOf('Newer entry.'));
    expect(second).toBeLessThan(html.indexOf('Older entry.'));
  });

  it('heading sits inside summary', async () => {
    const html = await render(journal);
    expect(html).toMatch(/<summary>\s*<h2 id="entry-2026-12-17">[\s\S]*?<\/h2>\s*<\/summary>/);
  });

  it('heading text is "Wednesday 16 December 2026"', async () => {
    const html = await render('## 2026-12-16\n\nBody.');
    expect(html).toContain('<h2 id="entry-2026-12-16">Wednesday 16 December 2026</h2>');
  });

  it('subtitle renders in an entry-subtitle span', async () => {
    const html = await render('## 2026-12-17 | Blue <b> & red\n\nBody.');
    expect(html).toContain(
      '<h2 id="entry-2026-12-17">Thursday 17 December 2026<span class="entry-subtitle">Blue &#x3C;b> &#x26; red</span></h2>',
    );
    expect(html).not.toContain('<b>');
  });

  it('tags render as links under the base', async () => {
    const html = await render('## 2026-12-17 | Report #armory #ideas\n\nBody.', articleURL, '/TomeOfLotus/');
    expect(html).toContain('href="/TomeOfLotus/tags/armory/"');
    expect(html).toContain(
      '<span class="entry-subtitle">Report</span><span class="entry-tags"><a class="tag" href="/TomeOfLotus/tags/armory/">#armory</a> <a class="tag" href="/TomeOfLotus/tags/ideas/">#ideas</a></span>',
    );
  });

  it('heading ids are entry-2026-12-17 and entry-2026-12-17-2 for same-date entries', async () => {
    const html = await render('## 2026-12-17 | One\n\nA.\n\n## 2026-12-17 | Two\n\nB.');
    const ids = [...html.matchAll(/<h2 id="([^"]+)">/g)].map((m) => m[1]);
    expect(ids).toEqual(['entry-2026-12-17', 'entry-2026-12-17-2']);
    expect(html.indexOf('One')).toBeLessThan(html.indexOf('Two'));
  });

  it('malformed heading fails naming the file', async () => {
    await expect(render('## Notes\n\nBody.')).rejects.toThrow(/article\.md/);
  });

  it('files outside src/content/articles are untouched', async () => {
    const html = await render('## Notes\n\nBody.', new URL('file:///C:/site/src/pages/about.md'));
    expect(html).toBe('<h2 id="notes">Notes</h2>\n<p>Body.</p>');
  });
});
