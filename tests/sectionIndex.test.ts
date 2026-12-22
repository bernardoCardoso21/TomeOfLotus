import { describe, expect, it } from 'vitest';
import { buildSectionIndex, excerpt, plainText } from '../src/lib/sectionIndex';

const BASE = '/TomeOfLotus/';

describe('buildSectionIndex', () => {
  it('flattens two articles newest first', () => {
    const index = buildSectionIndex(
      [
        { slug: 'viserai', title: 'Viserai', body: '## 2026-12-01\n\nA\n\n## 2026-12-10\n\nB' },
        { slug: 'arakni', title: 'Arakni', body: '## 2026-12-05\n\nC\n\n## 2026-12-10\n\nD' },
      ],
      BASE,
    );
    expect(index.map((s) => [s.date, s.slug, s.text])).toEqual([
      ['2026-12-10', 'arakni', 'D'],
      ['2026-12-10', 'viserai', 'B'],
      ['2026-12-05', 'arakni', 'C'],
      ['2026-12-01', 'viserai', 'A'],
    ]);
    expect(index[0].articleTitle).toBe('Arakni');
  });

  it('href uses base, slug and section id', () => {
    const [section] = buildSectionIndex([{ slug: 'viserai', title: 'Viserai', body: '## 2026-12-02\n\nA' }], BASE);
    expect(section.id).toBe('entry-2026-12-02');
    expect(section.href).toBe('/TomeOfLotus/articles/viserai/#entry-2026-12-02');
  });

  it('same-date ids keep the -2 suffix', () => {
    const index = buildSectionIndex(
      [{ slug: 'viserai', title: 'Viserai', body: '## 2026-12-02 | First\n\nA\n\n## 2026-12-02 | Second\n\nB' }],
      BASE,
    );
    expect(index.map((s) => [s.id, s.name])).toEqual([
      ['entry-2026-12-02', 'First'],
      ['entry-2026-12-02-2', 'Second'],
    ]);
    expect(index[1].href).toBe('/TomeOfLotus/articles/viserai/#entry-2026-12-02-2');
  });

  it('tags and name come from the heading', () => {
    const [section] = buildSectionIndex(
      [{ slug: 'viserai', title: 'Viserai', body: '## 2026-12-02 | Testing blue #blue #testing\n\nA' }],
      BASE,
    );
    expect(section.name).toBe('Testing blue');
    expect(section.tags).toEqual(['blue', 'testing']);
  });

  it('names the article file in errors', () => {
    expect(() => buildSectionIndex([{ slug: 'viserai', title: 'Viserai', body: 'stray' }], BASE)).toThrow(
      'src/content/articles/viserai/article.md',
    );
  });
});

describe('plainText', () => {
  it('fenced blocks are removed from text', () => {
    const md = [
      'Before',
      '```deck v1',
      '```',
      '```games',
      '- opponent: Arakni',
      '  result: win',
      '```',
      '~~~sideboard',
      'vs: Arakni',
      '~~~',
      'After',
    ].join('\n');
    expect(plainText(md)).toBe('Before After');
  });

  it('card mentions become plain names', () => {
    expect(plainText('[[Sink Below (red)]] & co')).toBe('Sink Below (red) & co');
  });

  it('markdown syntax is stripped', () => {
    const md = [
      '### Matchups',
      '',
      '> A *quoted* line',
      '- first **bold** item',
      '* second',
      '+ third',
      '1. numbered `code` with [a link](https://example.com)',
      'snake_case',
    ].join('\n');
    expect(plainText(md)).toBe('Matchups A quoted line first bold item second third numbered code with a link snakecase');
  });
});

describe('excerpt', () => {
  it('excerpt cuts at a word boundary with an ellipsis', () => {
    expect(excerpt('one two three four', 10)).toBe('one two…');
    expect(excerpt('one two three', 7)).toBe('one two…');
    expect(excerpt('word '.repeat(60).trim()).length).toBeLessThanOrEqual(201);
  });

  it('short text is its own excerpt', () => {
    expect(excerpt('short text')).toBe('short text');
    expect(excerpt('a'.repeat(200))).toBe('a'.repeat(200));
  });
});
