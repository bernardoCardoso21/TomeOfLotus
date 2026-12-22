import { describe, expect, it } from 'vitest';
import { formatLongDate, formatShortDate, lastUpdated, parseEntries } from '../src/lib/entries';

const FILE = 'src/content/articles/x/article.md';

describe('parseEntries', () => {
  it('parses date and subtitle from "## 2026-12-17 | Testing the blue build"', () => {
    const [entry] = parseEntries('## 2026-12-17 | Testing the blue build\n\nSome prose.\n', FILE);
    expect(entry).toEqual({
      id: 'entry-2026-12-17',
      date: '2026-12-17',
      subtitle: 'Testing the blue build',
      tags: [],
      heading: 'Thursday 17 December 2026',
      body: 'Some prose.',
    });
  });

  it('subtitle is null without "|"', () => {
    const [entry] = parseEntries('## 2026-12-17\n\nText', FILE);
    expect(entry.subtitle).toBeNull();
    expect(parseEntries('## 2026-12-17|Tight', FILE)[0].subtitle).toBe('Tight');
  });

  it('returns entries newest first regardless of file order', () => {
    const md = '## 2026-12-01\n\nA\n\n## 2026-12-17\n\nB\n\n## 2026-12-10\n\nC';
    expect(parseEntries(md, FILE).map((e) => e.date)).toEqual(['2026-12-17', '2026-12-10', '2026-12-01']);
  });

  it('same-date entries keep file order and get ids entry-2026-12-17 and entry-2026-12-17-2', () => {
    const md = '## 2026-12-10\n\nOld\n\n## 2026-12-17 | First\n\nA\n\n## 2026-12-17 | Second\n\nB';
    const entries = parseEntries(md, FILE);
    expect(entries.map((e) => [e.id, e.subtitle])).toEqual([
      ['entry-2026-12-17', 'First'],
      ['entry-2026-12-17-2', 'Second'],
      ['entry-2026-12-10', null],
    ]);
  });

  it('### subheadings stay inside the entry body', () => {
    const md = '## 2026-12-17\n\nIntro\n\n### Matchups\n\nDetails\n';
    const entries = parseEntries(md, FILE);
    expect(entries).toHaveLength(1);
    expect(entries[0].body).toBe('Intro\n\n### Matchups\n\nDetails');
  });

  it('throws naming the file for "## Notes"', () => {
    expect(() => parseEntries('## 2026-12-17\n\nA\n\n## Notes\n\nB', FILE)).toThrow(`${FILE}: `);
  });

  it('throws naming the file for 2026-02-30', () => {
    expect(() => parseEntries('## 2026-02-30\n\nA', FILE)).toThrow(`${FILE}: `);
  });

  it('throws naming the file when text precedes the first entry', () => {
    expect(() => parseEntries('Intro\n\n## 2026-12-17\n\nA', FILE)).toThrow(`${FILE}: `);
  });

  it('tags after the name', () => {
    const [entry] = parseEntries('## 2026-12-17 | Armory report #tournament #armory\n\nA', FILE);
    expect(entry.subtitle).toBe('Armory report');
    expect(entry.tags).toEqual(['tournament', 'armory']);
  });

  it('tags without a name', () => {
    const [entry] = parseEntries('## 2026-12-17 #ideas\n\nA', FILE);
    expect(entry.subtitle).toBeNull();
    expect(entry.tags).toEqual(['ideas']);
  });

  it('hash inside the name is not a tag', () => {
    const [entry] = parseEntries('## 2026-12-17 | Game #3 notes\n\nA', FILE);
    expect(entry.subtitle).toBe('Game #3 notes');
    expect(entry.tags).toEqual([]);
  });

  it('bad tag fails naming the file and line', () => {
    expect(() => parseEntries('## 2026-12-17 | Report #Foo\n\nA', FILE)).toThrow(`article.md: line 1: tag "#Foo"`);
  });

  it('duplicate tags are dropped', () => {
    const [entry] = parseEntries('## 2026-12-17 | Report #b #a #b\n\nA', FILE);
    expect(entry.tags).toEqual(['b', 'a']);
  });

  it('no tags gives an empty list', () => {
    expect(parseEntries('## 2026-12-17 | Report\n\nA', FILE)[0].tags).toEqual([]);
  });

  it('empty markdown returns []', () => {
    expect(parseEntries('', FILE)).toEqual([]);
    expect(parseEntries('\n  \n', FILE)).toEqual([]);
  });
});

describe('date helpers', () => {
  it('formatLongDate("2026-12-17") is "Thursday 17 December 2026"', () => {
    expect(formatLongDate('2026-12-17')).toBe('Thursday 17 December 2026');
    expect(formatLongDate('2026-01-01')).toBe('Thursday 1 January 2026');
  });

  it('formatShortDate("2026-12-17") is "17 Dec 2026"', () => {
    expect(formatShortDate('2026-12-17')).toBe('17 Dec 2026');
  });

  it('lastUpdated returns the max date, or null for []', () => {
    expect(lastUpdated(['2026-12-01', '2026-12-17', '2026-11-30'])).toBe('2026-12-17');
    expect(lastUpdated([])).toBeNull();
  });
});
