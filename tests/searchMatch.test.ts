import { describe, expect, it } from 'vitest';
import { matchSections } from '../src/lib/searchMatch';

const section = (name: string | null, text: string, tags: string[] = [], articleTitle = 'Kano Journal') => ({
  name,
  tags,
  articleTitle,
  text,
});

describe('matchSections', () => {
  it('empty query returns nothing', () => {
    expect(matchSections([section('Armory report', 'text')], '   ')).toEqual([]);
  });

  it('all words must match, in any field', () => {
    const hit = section('Armory report', 'Beat a Kano player', [], 'Dash Journal');
    const miss = section('Armory report', 'Beat a Dash player', [], 'Dash Journal');
    expect(matchSections([hit, miss], 'armory kano')).toEqual([hit]);
  });

  it('case-insensitive', () => {
    const s = section(null, 'Played Blazing Aether today');
    expect(matchSections([s], 'BLAZING aether')).toEqual([s]);
  });

  it('matches tags and article title', () => {
    const s = section(null, 'nothing', ['sideboard'], 'Oscilio Journal');
    expect(matchSections([s], 'sideboard oscilio')).toEqual([s]);
  });

  it('keeps input order and caps at limit', () => {
    const sections = [1, 2, 3, 4].map((n) => section(`Game ${n}`, 'match'));
    expect(matchSections(sections, 'match', 2)).toEqual(sections.slice(0, 2));
    expect(matchSections(sections, 'match')).toEqual(sections);
  });
});
