import type { DeckCard } from '@/db/schema';

export type Deck = {
  deckId: string;
  name: string;
  hero: string;
  format: string;
  cards: DeckCard[];
};

export type DeckResult = { ok: true; deck: Deck } | { ok: false };

export type HeroResult = {
  opponentHero: string;
  wins: number;
  losses: number;
};

export type ResultsResult = { ok: true; results: HeroResult[] } | { ok: false };

export interface DeckSource {
  getDeck(url: string): Promise<DeckResult>;
  getResults(deckId: string): Promise<ResultsResult>;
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
  async function getJson(path: string) {
    try {
      const response = await fetch(`${baseUrl}${path}`);
      return response.ok ? await response.json() : null;
    } catch {
      return null;
    }
  }

  return {
    async getDeck(url) {
      const deckId = parseDeckId(url);
      const deck = deckId && (await getJson(`/decks/${deckId}`));
      return deck ? { ok: true, deck } : { ok: false };
    },
    async getResults(deckId) {
      const results = await getJson(`/decks/${deckId}/results`);
      return results ? { ok: true, results } : { ok: false };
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
