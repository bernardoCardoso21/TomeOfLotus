import { expect, test } from 'vitest';
import { rankCards } from './card-search';

const cards = (...names: string[]) => names.map((name) => ({ id: name, name }));
const find = (names: string[], query: string, limit?: number) =>
  rankCards(cards(...names), query, limit).map((card) => card.name);

test('names starting with the query, then words starting with it, then the rest', () => {
  expect(
    find(
      ['Outcry', 'War Cry', 'Cry Wolf', 'Battle Cry', 'Cry Baby', 'Snatch'],
      'cry',
    ),
  ).toEqual(['Cry Baby', 'Cry Wolf', 'Battle Cry', 'War Cry', 'Outcry']);
});

test.each([
  ['deja vu', 'Potion of Déjà Vu'],
  ['DÉJÀ', 'Potion of Déjà Vu'],
  ['hunter’s', "Hunter's Klaive"],
  [' command and con', 'Command and Conquer'],
])('%j finds %s', (query, name) => {
  expect(find(['Snatch', name], query)).toEqual([name]);
});

test('treats % and other symbols as plain text', () => {
  const names = ['Snatch', '10% Off', 'A.B'];
  expect(find(names, '%')).toEqual(['10% Off']);
  expect(find(names, '_')).toEqual([]);
  expect(find(names, '(')).toEqual([]);
  expect(find(names, 'a.')).toEqual(['A.B']);
});

test('an empty query gives the first names, at most the limit', () => {
  const names = Array.from({ length: 12 }, (_, i) =>
    String.fromCharCode(76 - i),
  );
  expect(find(names, '')).toEqual([...'ABCDEFGHIJ']);
  expect(find(names, ' ', 2)).toEqual(['A', 'B']);
});
