import { expect, test } from 'vitest';
import { groupCards } from './deck-groups';

function known(
  id: string,
  name: string,
  pitch: number | null,
  types: string[],
) {
  return { id, name, pitch, types };
}

test('groups by equipment and weapons, then pitch, then the rest', () => {
  const groups = groupCards(
    [
      { name: 'Mauvrion Skies', color: 'Blue', quantity: 1 },
      { name: 'Eloquence', quantity: 1 },
      { name: 'Mauvrion Skies', color: 'Red', quantity: 3 },
      { name: 'Nebula Blade', quantity: 1 },
      { name: 'Ironrot Helm', quantity: 1 },
      { name: 'Mauvrion Skies', color: 'Yellow', quantity: 2 },
    ],
    [
      known('blade', 'Nebula Blade', null, ['Runeblade', 'Weapon']),
      known('helm', 'Ironrot Helm', null, ['Generic', 'Equipment']),
      known('skies-1', 'Mauvrion Skies', 1, ['Action']),
      known('skies-2', 'Mauvrion Skies', 2, ['Action']),
      known('skies-3', 'Mauvrion Skies', 3, ['Action']),
      known('eloquence', 'Eloquence', null, ['Token']),
    ],
  );
  expect(groups).toEqual([
    {
      title: 'Equipment and weapons',
      cards: [
        { name: 'Nebula Blade', quantity: 1, cardId: 'blade' },
        { name: 'Ironrot Helm', quantity: 1, cardId: 'helm' },
      ],
    },
    {
      title: 'Red',
      cards: [{ name: 'Mauvrion Skies', quantity: 3, cardId: 'skies-1' }],
    },
    {
      title: 'Yellow',
      cards: [{ name: 'Mauvrion Skies', quantity: 2, cardId: 'skies-2' }],
    },
    {
      title: 'Blue',
      cards: [{ name: 'Mauvrion Skies', quantity: 1, cardId: 'skies-3' }],
    },
    {
      title: 'Other',
      cards: [{ name: 'Eloquence', quantity: 1, cardId: 'eloquence' }],
    },
  ]);
});

test('puts equipment that has a colour under its pitch', () => {
  expect(
    groupCards(
      [{ name: 'Evo Heartdrive', color: 'Blue', quantity: 1 }],
      [known('evo', 'Evo Heartdrive', 3, ['Action', 'Equipment'])],
    ),
  ).toMatchObject([{ title: 'Blue', cards: [{ cardId: 'evo' }] }]);
});

test('keeps a card that is not in the card data', () => {
  expect(
    groupCards(
      [
        { name: 'Brand New', color: 'Red', quantity: 2 },
        { name: 'Unheard Of', quantity: 1 },
      ],
      [],
    ),
  ).toEqual([
    {
      title: 'Red',
      cards: [{ name: 'Brand New', quantity: 2, cardId: null }],
    },
    {
      title: 'Other',
      cards: [{ name: 'Unheard Of', quantity: 1, cardId: null }],
    },
  ]);
});
