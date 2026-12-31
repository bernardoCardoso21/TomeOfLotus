import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getDeckSource, parseDeckId } from './deck-source';

describe('parseDeckId', () => {
  test.each([
    'https://fabrary.net/decks/TOL-VISERAI-A',
    'https://fabrary.net/decks/TOL-VISERAI-A/',
    'https://fabrary.net/decks/TOL-VISERAI-A?tab=stats',
    ' https://www.fabrary.net/decks/TOL-VISERAI-A ',
  ])('reads the deck id from %s', (url) => {
    expect(parseDeckId(url)).toBe('TOL-VISERAI-A');
  });

  test.each([
    'https://example.com/not-a-deck',
    'https://fabrary.net.evil.test/decks/A',
    'https://fabrary.net/decks/../x',
    'https://fabrary.net/decks/a%2Fb',
    'https://fabrary.net/decks',
    'not a url',
    '',
  ])('rejects %s', (url) => {
    expect(parseDeckId(url)).toBeNull();
  });
});

describe('the fake deck source', () => {
  const deck = {
    deckId: 'A',
    name: 'Deck A',
    hero: 'Viserai, Rune Blood',
    format: 'Classic Constructed',
    cards: [],
  };
  let server: Server;

  beforeEach(async () => {
    server = createServer((req, res) => {
      const found = req.url === '/decks/A';
      res.writeHead(found ? 200 : 404).end(JSON.stringify(found ? deck : {}));
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    vi.stubEnv('DECK_SOURCE', 'fake');
    vi.stubEnv('FAKE_DECK_SOURCE_URL', `http://localhost:${port}`);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    server.close();
  });

  test('returns the deck at a Fabrary URL', async () => {
    expect(
      await getDeckSource().getDeck('https://fabrary.net/decks/A'),
    ).toEqual({ ok: true, deck });
  });

  test('a deck that does not exist is not ok', async () => {
    expect(
      await getDeckSource().getDeck('https://fabrary.net/decks/B'),
    ).toEqual({ ok: false });
  });

  test('an unreachable source is not ok', async () => {
    vi.stubEnv('FAKE_DECK_SOURCE_URL', 'http://localhost:1');
    expect(
      await getDeckSource().getDeck('https://fabrary.net/decks/A'),
    ).toEqual({ ok: false });
  });

  test('any other source is refused, as none exists yet', () => {
    vi.stubEnv('DECK_SOURCE', 'fabrary');
    expect(() => getDeckSource()).toThrow('DECK_SOURCE');
  });
});
