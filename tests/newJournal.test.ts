import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { articleSchema } from '../src/lib/articleSchema';
import { buildCardIndex } from '../src/lib/cards';
import { buildJournal } from '../src/lib/journal';
import { buildNewJournal, FieldError, slugify, suggestFromDeck, type NewJournalInput } from '../src/lib/newJournal';
import raw from './fixtures/cards.json';

const cards = buildCardIndex(raw);

const deckText = `Name: Runes
Fabrary: https://fabrary.net/decks/V1
Hero: Viserai, Rune Blood
1x Viserai, Rune Blood
1x Nebula Blade
3x Snatch (red)
`;

const input = (over: Partial<NewJournalInput> = {}): NewJournalInput => ({
  title: 'Viserai Runes',
  hero: 'Viserai, Rune Blood',
  summary: 'Rune Blood in Classic Constructed.',
  deckText,
  date: '2026-12-24',
  ...over,
});

const build = (over: Partial<NewJournalInput> = {}, existing: string[] = []) =>
  buildNewJournal(input(over), cards, existing);

function fieldError(fn: () => unknown): FieldError {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(FieldError);
    return e as FieldError;
  }
  throw new Error('expected a FieldError');
}

function split(article: string): { frontmatter: string; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(article);
  if (!m) throw new Error('no frontmatter');
  return { frontmatter: m[1], body: m[2] };
}

describe('newJournal', () => {
  it('slugify', () => {
    expect(slugify('Aurora: "Lightning" ☆')).toBe('aurora-lightning');
    expect(slugify('Éclair')).toBe('eclair');
    expect(slugify('!!!')).toBe('');
  });

  it('suggestFromDeck reads Name and Hero lines', () => {
    expect(suggestFromDeck(deckText)).toEqual({ title: 'Runes', hero: 'Viserai, Rune Blood' });
    expect(suggestFromDeck('1x Snatch (red)')).toEqual({});
    expect(suggestFromDeck('hero:   Aurora  \n')).toEqual({ hero: 'Aurora' });
  });

  it('builds the two files', () => {
    const j = build();
    expect(j.slug).toBe('viserai-runes');
    expect(j.files.map((f) => f.path)).toEqual([
      'src/content/articles/viserai-runes/article.md',
      'src/content/articles/viserai-runes/decks/v1.txt',
    ]);
    expect(j.files[1].content.endsWith('\n')).toBe(true);
    expect(j.files[0].content).toContain('## 2026-12-24 | Start\n\n```deck v1\n```\n');
  });

  it('generated journal builds', () => {
    const j = build();
    const { frontmatter, body } = split(j.files[0].content);
    expect(articleSchema.parse(YAML.parse(frontmatter)).title).toBe('Viserai Runes');
    const journal = buildJournal(
      {
        file: `src/content/articles/${j.slug}/article.md`,
        markdown: body,
        deckFiles: { 'v1.txt': j.files[1].content },
      },
      cards,
    );
    expect(journal.versions.map((v) => v.id)).toEqual(['v1']);
  });

  it('title with quotes, colon and non-ASCII round-trips', () => {
    const title = 'Aurora: "Lightning" ☆';
    const j = build({ title });
    expect(j.slug).toBe('aurora-lightning');
    expect(YAML.parse(split(j.files[0].content).frontmatter).title).toBe(title);
  });

  it('empty or symbol-only title fails on title', () => {
    const empty = fieldError(() => build({ title: '  ' }));
    expect(empty.field).toBe('title');
    expect(empty.message).toBe('Title is required');
    const symbols = fieldError(() => build({ title: '!!!' }));
    expect(symbols.field).toBe('title');
    expect(symbols.message).toBe('Title needs at least one letter or number');
  });

  it('existing slug fails on title', () => {
    const e = fieldError(() => build({}, ['viserai-runes']));
    expect(e.field).toBe('title');
    expect(e.message).toBe('A journal called "viserai-runes" already exists; pick another title');
  });

  it('empty summary fails on summary', () => {
    const e = fieldError(() => build({ summary: ' ' }));
    expect(e.field).toBe('summary');
    expect(e.message).toBe('Summary is required');
  });

  it('unknown hero fails on hero', () => {
    const e = fieldError(() => build({ hero: 'Nobody' }));
    expect(e.field).toBe('hero');
    expect(e.message).toContain('Nobody');
  });

  it('short hero name resolves', () => {
    expect(build({ hero: 'Viserai' }).files[0].content).toContain('hero: "Viserai, Rune Blood"');
  });

  it('empty deck fails on deck', () => {
    const e = fieldError(() => build({ deckText: ' \r\n ' }));
    expect(e.field).toBe('deck');
    expect(e.message).toBe('Paste your FaBrary deck export');
  });

  it('missing FaBrary link fails on deck, and is fixed by fabraryUrl', () => {
    const noLink = deckText.replace(/^Fabrary:.*\n/m, '');
    const e = fieldError(() => build({ deckText: noLink }));
    expect(e.field).toBe('deck');
    expect(e.message).toContain('FaBrary');
    const j = build({ deckText: noLink, fabraryUrl: 'https://fabrary.net/decks/X2' });
    expect(j.files[1].content.startsWith('Fabrary: https://fabrary.net/decks/X2\n')).toBe(true);
  });

  it('CRLF export is normalised', () => {
    const j = build({ deckText: deckText.replace(/\n/g, '\r\n') });
    expect(j.files[1].content).not.toContain('\r');
  });

  it('unknown card fails on deck', () => {
    const e = fieldError(() => build({ deckText: `${deckText}2x Not A Card\n` }));
    expect(e.field).toBe('deck');
    expect(e.message).toContain('Not A Card');
  });

  it('deck without card lines fails on deck', () => {
    const e = fieldError(() => build({ deckText: 'Fabrary: https://fabrary.net/decks/V1\nHero: Viserai' }));
    expect(e.field).toBe('deck');
    expect(e.message).toBe('No cards found in the export');
  });

  it('deck hero must match', () => {
    const aurora = deckText.replace('1x Viserai, Rune Blood', '1x Aurora, Shooting Star');
    const e = fieldError(() => build({ deckText: aurora, hero: 'Viserai' }));
    expect(e.field).toBe('deck');
    expect(e.message).toBe("The deck's hero is Aurora, Shooting Star, but the journal's hero is Viserai, Rune Blood");
  });
});
