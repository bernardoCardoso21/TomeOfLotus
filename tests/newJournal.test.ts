import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { articleSchema } from '../src/lib/articleSchema';
import { buildCardIndex } from '../src/lib/cards';
import { buildJournal } from '../src/lib/journal';
import { buildNewJournal, FieldError, readDeck, slugify, type NewJournalInput } from '../src/lib/newJournal';
import raw from './fixtures/cards.json';

const cards = buildCardIndex(raw);

const noHero = (text: string) => text.replace(/^Hero:.*\n/m, '').replace('1x Viserai, Rune Blood\n', '');

const deckText = `Name: Runes
Fabrary: https://fabrary.net/decks/V1
Hero: Viserai, Rune Blood
1x Viserai, Rune Blood
1x Nebula Blade
3x Snatch (red)
`;

const input = (over: Partial<NewJournalInput> = {}): NewJournalInput => ({
  title: 'Viserai Runes',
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

  it('readDeck summarises a valid card list', () => {
    expect(readDeck(deckText, cards)).toEqual({
      title: 'Runes',
      hero: 'Viserai, Rune Blood',
      cards: 3,
      equipment: 1,
      sideboard: 0,
      hasLink: true,
    });
  });

  it('readDeck reports what is wrong', () => {
    expect(readDeck('  ', cards)).toEqual({ hasLink: false, cards: 0, equipment: 0, sideboard: 0 });
    expect(readDeck(deckText.replace(/^Fabrary:.*\n/m, ''), cards).hasLink).toBe(false);
    expect(readDeck(`${deckText}2x Not A Card\n`, cards).error).toContain('Not A Card');
    expect(readDeck(noHero(deckText), cards).error).toBe('The card list has no hero');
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

  it('hero comes from the deck', () => {
    expect(build().files[0].content).toContain('hero: "Viserai, Rune Blood"');
  });

  it('accepts FaBrary\'s "Copy card list" text, with the hero only on the Hero: line', () => {
    const copied = `Name: runegate reaping
Hero: Viserai
Format: Classic Constructed

Arena cards
1x Nebula Blade

Deck cards
3x Snatch (red)

Made with love at the FaBrary
See the full deck @ https://fabrary.net/decks/01M7J6S16MN2APZQ8WQVH66BBW
`;
    expect(readDeck(copied, cards)).toMatchObject({ hero: 'Viserai, Rune Blood', cards: 3, hasLink: true });
    const j = build({ deckText: copied });
    expect(j.files[0].content).toContain('hero: "Viserai, Rune Blood"');
  });

  it('deck without a hero fails on deck', () => {
    const e = fieldError(() => build({ deckText: noHero(deckText) }));
    expect(e.field).toBe('deck');
    expect(e.message).toBe('The card list has no hero');
  });

  it('empty deck fails on deck', () => {
    const e = fieldError(() => build({ deckText: ' \r\n ' }));
    expect(e.field).toBe('deck');
    expect(e.message).toBe('Paste your FaBrary card list');
  });

  it('missing FaBrary link fails on fabraryUrl, and is fixed by fabraryUrl', () => {
    const noLink = deckText.replace(/^Fabrary:.*\n/m, '');
    const e = fieldError(() => build({ deckText: noLink }));
    expect(e.field).toBe('fabraryUrl');
    expect(e.message).toBe("The card list has no FaBrary link; paste the deck's link");
    const bad = fieldError(() => build({ deckText: noLink, fabraryUrl: 'https://example.com/x' }));
    expect(bad.field).toBe('fabraryUrl');
    expect(bad.message).toBe("Use the deck's link, like https://fabrary.net/decks/...");
    const j = build({ deckText: noLink, fabraryUrl: 'https://fabrary.net/decks/X2' });
    expect(j.files[1].content.startsWith('Fabrary: https://fabrary.net/decks/X2\n')).toBe(true);
  });

  it('CRLF card list is normalised', () => {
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
    expect(e.message).toBe('No cards found in the card list');
  });

});
