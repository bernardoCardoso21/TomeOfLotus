import { expect, test } from 'vitest';
import { heroTheme } from './hero-theme';

const colours = { ground: '#111111', accent: '#aaaaaa', link: '#bbbbbb' };
const themes = {
  'Viserai, the Forsaken': colours,
  'Viserai, Usurper': { ...colours, ground: '#222222' },
  'Min, Genius': colours,
};

test('gives the colours of a hero and side', () => {
  const name = 'Viserai, the Forsaken';
  expect(heroTheme(name, 'front', themes)).toEqual(themes[name]);
  expect(heroTheme(name, 'back', themes)).toEqual(themes['Viserai, Usurper']);
});

test('gives null for a hero without colours, also when another version has them', () => {
  expect(heroTheme('Viserai', 'front', themes)).toBeNull();
  expect(heroTheme('constructor', 'front', themes)).toBeNull();
});

test('a back without colours has those of the front', () => {
  expect(heroTheme('Min, Genius', 'back', themes)).toEqual(colours);
});
