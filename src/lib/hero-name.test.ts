import { expect, test } from 'vitest';
import { nameKey, shownName } from './hero-name';

test('the back of a two-sided hero has a name of its own', () => {
  const name = 'Viserai, the Forsaken';
  expect(shownName(name, 'front')).toBe(name);
  expect(shownName(name, 'back')).toBe('Viserai, Usurper');
  expect(shownName('Viserai, Between Worlds', 'back')).toBe('Viserai, Usurper');
  expect(shownName('Min, Genius', 'back')).toBe('Min, Mad');
  expect(shownName('Min, Half-Genius', 'back')).toBe('Min, Half-Mad');
});

test.each([
  ['viserai, usurper', 'Viserai, Usurper'],
  ['Dash IO', 'Dash I/O'],
  ['Jarl Vetreidi', 'Jarl Vetreiði'],
  ['Arakni 5Lp3d 7hRu 7h3 cR4X', 'Arakni, 5L!p3d 7hRu 7h3 cR4X'],
])('a file may be called %s for %s', (file, name) => {
  expect(nameKey(file)).toBe(nameKey(name));
});

test('versions of a hero are told apart', () => {
  expect(nameKey('Dromai')).not.toBe(nameKey('Dromai, Ash Artist'));
});
