import type { DeckCard } from '@/db/schema';

export type Deck = {
  deckId: string;
  name: string;
  hero: string;
  format: string;
  cards: DeckCard[];
};

export type DeckResult = { ok: true; deck: Deck } | { ok: false };

export interface DeckSource {
  getDeck(url: string): Promise<DeckResult>;
}

export function parseDeckId(url: string): string | null {
  const match = url
    .trim()
    .match(
      /^https:\/\/(?:www\.)?fabrary\.net\/decks\/([A-Za-z0-9_-]+)\/?(?:[?#].*)?$/,
    );
  return match ? match[1] : null;
}

function fakeDeckSource(baseUrl: string): DeckSource {
  return {
    async getDeck(url) {
      const deckId = parseDeckId(url);
      if (!deckId) return { ok: false };
      try {
        const response = await fetch(`${baseUrl}/decks/${deckId}`);
        if (!response.ok) return { ok: false };
        return { ok: true, deck: await response.json() };
      } catch {
        return { ok: false };
      }
    },
  };
}

export function getDeckSource(): DeckSource {
  const { DECK_SOURCE, FAKE_DECK_SOURCE_URL } = process.env;
  if (DECK_SOURCE !== 'fake' || !FAKE_DECK_SOURCE_URL) {
    throw new Error(
      'Only DECK_SOURCE=fake with FAKE_DECK_SOURCE_URL is supported until the real source is decided (docs/DESIGN.md).',
    );
  }
  return fakeDeckSource(FAKE_DECK_SOURCE_URL);
}
