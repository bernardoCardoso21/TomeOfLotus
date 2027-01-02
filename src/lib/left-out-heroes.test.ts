import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { missingArt } from './left-out-heroes';

test('docs/MISSING-ART.md lists the heroes left out for their art', () => {
  const listed = readFileSync('docs/MISSING-ART.md', 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2));
  expect(listed).toEqual([...missingArt]);
});
