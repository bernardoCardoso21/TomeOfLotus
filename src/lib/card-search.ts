export type CardName = { id: string; name: string };

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[‘’]/g, "'")
    .toLowerCase()
    .trim();
}

function rank(name: string, query: string): number {
  if (name.startsWith(query)) return 0;
  let at = name.indexOf(query);
  if (at === -1) return -1;
  for (; at !== -1; at = name.indexOf(query, at + 1)) {
    if (!/[\p{L}\p{N}]/u.test(name[at - 1])) return 1;
  }
  return 2;
}

export function rankCards<C extends CardName>(
  cards: C[],
  query: string,
  limit = 10,
): C[] {
  const folded = fold(query);
  return cards
    .map((card) => ({ card, rank: rank(fold(card.name), folded) }))
    .filter((match) => match.rank !== -1)
    .sort(
      (a, b) => a.rank - b.rank || a.card.name.localeCompare(b.card.name, 'en'),
    )
    .slice(0, limit)
    .map((match) => match.card);
}
