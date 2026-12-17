import { describe, expect, it } from 'vitest';
import { articleSchema } from '../src/lib/articleSchema';

describe('articleSchema', () => {
  const valid = { title: 'Viserai: Test', hero: 'Viserai', summary: 'One line' };

  it('accepts required fields with optional fabrary link', () => {
    expect(articleSchema.parse({ ...valid, fabrary: 'https://fabrary.net/decks/abc' })).toMatchObject(valid);
  });

  it('rejects a missing hero', () => {
    const { hero, ...noHero } = valid;
    expect(() => articleSchema.parse(noHero)).toThrow();
  });

  it('rejects a fabrary value that is not a URL', () => {
    expect(() => articleSchema.parse({ ...valid, fabrary: 'not a url' })).toThrow();
  });
});
