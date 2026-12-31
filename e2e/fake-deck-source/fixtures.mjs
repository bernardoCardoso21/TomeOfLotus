const viseraiCards = [
  { name: 'Nebula Blade', quantity: 1 },
  { name: 'Grasp of the Arknight', quantity: 1 },
  { name: 'Ironrot Helm', quantity: 1 },
  { name: 'Mauvrion Skies', color: 'Red', quantity: 3 },
  { name: 'Mauvrion Skies', color: 'Yellow', quantity: 3 },
  { name: 'Mauvrion Skies', color: 'Blue', quantity: 3 },
  { name: 'Consuming Volition', color: 'Red', quantity: 3 },
  { name: 'Runic Reaping', color: 'Blue', quantity: 3 },
  { name: 'Become the Arknight', color: 'Blue', quantity: 2 },
];

export const fixtures = {
  'TOL-VISERAI-A': {
    deck: {
      deckId: 'TOL-VISERAI-A',
      name: 'Viserai Arcane Midrange',
      hero: 'Viserai, Rune Blood',
      format: 'Classic Constructed',
      cards: viseraiCards,
    },
    results: [
      { opponentHero: 'Dorinthea Ironsong', wins: 3, losses: 1 },
      { opponentHero: 'Bravo, Showstopper', wins: 1, losses: 2 },
    ],
  },
  'TOL-VISERAI-B': {
    deck: {
      deckId: 'TOL-VISERAI-B',
      name: 'Viserai Aggro v2',
      hero: 'Viserai, Rune Blood',
      format: 'Classic Constructed',
      cards: viseraiCards,
    },
    results: [
      { opponentHero: 'Dorinthea Ironsong', wins: 5, losses: 0 },
      { opponentHero: 'Kano, Dracai of Aether', wins: 0, losses: 2 },
    ],
  },
  'TOL-KANO-BLITZ': {
    deck: {
      deckId: 'TOL-KANO-BLITZ',
      name: 'Kano Blitz Burn',
      hero: 'Kano',
      format: 'Blitz',
      cards: [
        { name: 'Crucible of Aetherweave', quantity: 1 },
        { name: 'Metacarpus Node', quantity: 1 },
        { name: 'Aether Spindle', color: 'Red', quantity: 2 },
        { name: 'Stir the Aetherwinds', color: 'Yellow', quantity: 2 },
        { name: 'Lesson in Lava', color: 'Yellow', quantity: 1 },
      ],
    },
    results: [],
  },
};
