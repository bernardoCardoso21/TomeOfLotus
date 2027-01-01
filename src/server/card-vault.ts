export type VaultCard = {
  /** `front--back` for a double-faced card. */
  card_id: string;
  printed_name: string;
  printed_pitch: number | null;
  faces: { layout_position: number; image: { normal: string } }[];
};

export type VaultImages = { front: string | null; back: string | null };

export type VaultAnswer = ({ ok: true } & VaultImages) | { ok: false };

const searchPath = '/carddb/api/v1/advanced-search/';

function withoutAccents(name: string) {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('ð', 'd');
}

/**
 * Card Vault writes split cards `A||B` where the card data writes `A // B`,
 * and "i'Arathael" where it writes "íArathael".
 */
function comparable(name: string) {
  return withoutAccents(name)
    .replace(/['\u2018\u2019]/g, '')
    .replace(/\s*(\|\||\/\/)\s*/g, '//')
    .toLowerCase();
}

/**
 * Each face of a double-faced card is a result of its own, with the same faces
 * and `card_id`; only the latter tells that the name is the back's.
 */
function isNamedAfterBack(cardId: string, name: string): boolean {
  const slug = comparable(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const [front, back] = cardId.split('--').map((part) => {
    // The pitch is part of the id of some cards.
    return part === slug || part.replace(/-[123]$/, '') === slug;
  });
  return back === true && !front;
}

export function matchCard(
  results: VaultCard[],
  name: string,
  pitch: number | null,
): VaultImages {
  const found = results.find(
    (result) =>
      comparable(result.printed_name) === comparable(name) &&
      result.printed_pitch === pitch,
  );
  if (!found) return { front: null, back: null };
  const faces = [...found.faces]
    .sort((a, b) => a.layout_position - b.layout_position)
    .map((face) => face.image.normal);
  // A card named after a back has no other side to choose.
  if (isNamedAfterBack(found.card_id, name)) {
    return { front: faces.at(-1) ?? null, back: null };
  }
  return { front: faces[0] ?? null, back: faces[1] ?? null };
}

export async function findCardImage(
  name: string,
  pitch: number | null,
): Promise<VaultAnswer> {
  const base = process.env.CARD_VAULT_URL || 'https://api.cardvault.fabtcg.com';
  const query = new URLSearchParams({
    // Card Vault finds nothing when the search has accents.
    q: withoutAccents(name),
    page_size: '60',
    page: '1',
    orderby: 'relevance',
  });
  try {
    const response = await fetch(`${base}${searchPath}?${query}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { ok: false };
    const { results } = await response.json();
    if (!Array.isArray(results)) return { ok: false };
    return { ok: true, ...matchCard(results, name, pitch) };
  } catch {
    return { ok: false };
  }
}
