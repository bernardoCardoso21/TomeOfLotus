// Stand-in for the real deck and results source (see docs/DESIGN.md, "DeckSource").
// GET  /decks/:id          -> deck
// GET  /decks/:id/results  -> results
// PUT  /decks/:id          -> register a deck { deck, results } (test control)
// PUT  /decks/:id/results  -> replace results; null makes them fail (test control)
import http from 'node:http';
import { fixtures } from './fixtures.mjs';

const port = Number(process.env.FAKE_DECK_SOURCE_PORT ?? 4010);
const decks = structuredClone(fixtures);

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return JSON.parse(raw);
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health') return send(res, 200, { ok: true });
    const match = url.pathname.match(/^\/decks\/([^/]+)(\/results)?$/);
    if (!match) return send(res, 404, { error: 'not found' });
    const [, id, results] = match;

    if (req.method === 'GET') {
      const entry = decks[id];
      if (!entry) return send(res, 404, { error: 'deck not found' });
      if (results && !entry.results)
        return send(res, 503, { error: 'results unavailable' });
      return send(res, 200, results ? entry.results : entry.deck);
    }
    if (req.method === 'PUT' && results) {
      if (!decks[id]) return send(res, 404, { error: 'deck not found' });
      decks[id].results = await readJson(req);
      return send(res, 204);
    }
    if (req.method === 'PUT') {
      decks[id] = await readJson(req);
      return send(res, 204);
    }
    send(res, 405, { error: 'method not allowed' });
  })
  .listen(port, () => console.log(`fake deck source on :${port}`));
