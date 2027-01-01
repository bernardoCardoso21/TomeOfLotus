// Stand-in for the real deck and results source (see docs/DESIGN.md, "DeckSource").
// GET  /decks/:id          -> deck
// GET  /decks/:id/results  -> results
// PUT  /decks/:id          -> register a deck { deck, results } (test control)
// PUT  /decks/:id/results  -> replace results; null makes them fail (test control)
// It also stands in for Card Vault:
// GET  /card-vault/carddb/api/v1/advanced-search/?q=<name>
//      -> every pitch of that name; none for "Nimblism", 503 for "Snatch"
//      and a back for "Viserai, the Forsaken"
// GET  /card-image.png     -> the picture of every card
// GET  /card-image-back.png -> the picture of every back
import http from 'node:http';
import { fixtures } from './fixtures.mjs';

const port = Number(process.env.FAKE_DECK_SOURCE_PORT ?? 4010);
const decks = structuredClone(fixtures);

const cardImage = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

function searchCardVault(res, name) {
  if (name === 'Snatch') return send(res, 503, { error: 'unavailable' });
  const pitches = name === 'Nimblism' ? [] : [null, 1, 2, 3];
  const files = ['card-image.png'];
  if (name === 'Viserai, the Forsaken') files.push('card-image-back.png');
  send(res, 200, {
    results: pitches.map((pitch) => ({
      card_id: 'fake',
      printed_name: name,
      printed_pitch: pitch,
      faces: files.map((file, index) => ({
        layout_position: index + 1,
        image: { normal: `http://localhost:${port}/${file}` },
      })),
    })),
  });
}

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
    if (url.pathname === '/card-vault/carddb/api/v1/advanced-search/')
      return searchCardVault(res, url.searchParams.get('q'));
    if (/^\/card-image(-back)?\.png$/.test(url.pathname)) {
      res.writeHead(200, { 'content-type': 'image/png' });
      return res.end(cardImage);
    }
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
