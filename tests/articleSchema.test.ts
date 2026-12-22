import { describe, expect, it } from 'vitest';
import { articleSchema } from '../src/lib/articleSchema';

describe('articleSchema', () => {
  const valid = { title: 'Viserai: Test', hero: 'Viserai', summary: 'One line' };

  it('accepts the required fields', () => {
    expect(articleSchema.parse(valid)).toEqual(valid);
  });

  it('strips unknown keys such as the old fabrary link', () => {
    expect(articleSchema.parse({ ...valid, fabrary: 'https://fabrary.net/decks/abc' })).toEqual(valid);
  });

  it('rejects a missing hero', () => {
    const { hero, ...noHero } = valid;
    expect(() => articleSchema.parse(noHero)).toThrow();
  });
});
