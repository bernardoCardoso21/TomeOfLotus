import type { DeckCard } from '@/db/schema';

type KnownCard = {
  id: string;
  name: string;
  pitch: number | null;
  types: string[];
};

export type DeckGroup = {
  title: string;
  cards: { name: string; quantity: number; cardId: string | null }[];
};

const equipment = 'Equipment and weapons';
const titles = [equipment, 'Red', 'Yellow', 'Blue', 'Other'];
const pitches = { Red: 1, Yellow: 2, Blue: 3 };

export function groupCards(cards: DeckCard[], known: KnownCard[]): DeckGroup[] {
  const placed = cards.map(({ name, color, quantity }) => {
    const pitch = color ? pitches[color] : null;
    const sameName = known.filter((card) => card.name === name);
    const card =
      sameName.find((candidate) => candidate.pitch === pitch) ?? sameName[0];
    const isEquipment = card?.types.some((type) =>
      ['Equipment', 'Weapon'].includes(type),
    );
    return {
      title: color ?? (isEquipment ? equipment : 'Other'),
      card: { name, quantity, cardId: card?.id ?? null },
    };
  });
  return titles
    .map((title) => ({
      title,
      cards: placed.filter((p) => p.title === title).map((p) => p.card),
    }))
    .filter((group) => group.cards.length > 0);
}
