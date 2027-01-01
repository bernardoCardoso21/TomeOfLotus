import { expect, test } from 'vitest';
import { collectColours, mergeColours, pickCards } from './hero-colours';

const old = { ground: '#111111', accent: '#aaaaaa', link: '#bbbbbb' };
const found = { ground: '#222222', accent: '#cccccc', link: '#dddddd' };

test('replaces colours, but not those corrected by hand', () => {
  const corrected = { ...old, fixed: true };
  expect(
    mergeColours(
      { viserai: old, azalea: corrected, kano: old },
      { viserai: found, azalea: found, dromai: found },
    ),
  ).toEqual({ azalea: corrected, dromai: found, kano: old, viserai: found });
});

test('takes every hero, and every back once', () => {
  const hero = (id: string, name: string, hasBack = false) => ({
    id,
    name,
    hasBack,
  });
  expect(
    pickCards([
      hero('young', 'Viserai'),
      hero('forsaken', 'Viserai, the Forsaken', true),
      hero('between', 'Viserai, Between Worlds', true),
    ]),
  ).toEqual([
    { name: 'Viserai', cardId: 'young', side: 'front' },
    { name: 'Viserai, the Forsaken', cardId: 'forsaken', side: 'front' },
    { name: 'Viserai, Usurper', cardId: 'forsaken', side: 'back' },
    { name: 'Viserai, Between Worlds', cardId: 'between', side: 'front' },
  ]);
});

test('one picture that fails does not lose the colours of the others', async () => {
  const pick = (name: string) => ({
    name,
    cardId: name,
    side: 'front' as const,
  });
  const picks = ['azalea', 'dromai', 'kano', 'katsu', 'lexi', 'prism'];
  expect(
    await collectColours(picks.map(pick), async ({ name }) => {
      if (name === 'dromai') throw new Error('503');
      return name === 'kano' ? null : found;
    }),
  ).toEqual({
    found: { azalea: found, katsu: found, lexi: found, prism: found },
    missing: ['dromai', 'kano'],
  });
});
