import { afterEach, expect, test, vi } from 'vitest';
import { findCardImage, matchCard, type VaultCard } from './card-vault';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function vault(
  name: string,
  pitch: number | null,
  file: string,
  card_id = '',
): VaultCard {
  return {
    card_id,
    printed_name: name,
    printed_pitch: pitch,
    faces: [face(1, file)],
  };
}

function face(position: number, file: string) {
  return {
    layout_position: position,
    image: { normal: `https://vault.test/${file}.webp` },
  };
}

function stubFetch(answer: () => Promise<Response>) {
  const fetch =
    vi.fn<(url: string | URL, init?: RequestInit) => unknown>(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const link = (file: string) => `https://vault.test/${file}.webp`;
const oneSide = (file: string) => ({ front: link(file), back: null });
const none = { front: null, back: null };

const found = (results: VaultCard[]) => async () => Response.json({ results });

test('takes the result with the same name and pitch', () => {
  const boom = [
    vault('Boom Grenade', 2, 'yellow'),
    vault('Boom Grenade', 1, 'red'),
  ];
  expect(matchCard(boom, 'Boom Grenade', 1)).toEqual(oneSide('red'));
  expect(matchCard(boom, 'Boom Grenade', 3)).toEqual(none);
});

test('never takes a card with a similar name', () => {
  expect(
    matchCard([vault('Viserai, Usurper', null, 'u')], 'Viserai', null),
  ).toEqual(none);
});

test('reads a split card name written either way', () => {
  expect(
    matchCard(
      [vault('Arcane Seeds||Life', 1, 'seeds')],
      'Arcane Seeds // Life',
      1,
    ),
  ).toEqual(oneSide('seeds'));
});

test.each(["'", '\u2019', '\u2018'])(
  'ignores accents and the apostrophe %s in names',
  (apostrophe) => {
    const theirs = `Gate to i${apostrophe}Arathael`;
    expect(
      matchCard([vault(theirs, null, 'gate')], 'Gate to íArathael', null),
    ).toEqual(oneSide('gate'));
  },
);

test('a card with two faces gives both, the lowest position in front', () => {
  const card = vault('Min, Genius', null, 'unused', 'min-genius--min-mad');
  card.faces = [face(20, 'back'), face(10, 'front')];
  expect(matchCard([card], 'min, genius', null)).toEqual({
    front: link('front'),
    back: link('back'),
  });
});

test.each([
  ['Viserai, Usurper', null, 'viserai-the-forsaken--viserai-usurper'],
  ['Inner Chi', 3, 'sacred-art-undercurrent-desires-3--inner-chi-3'],
])(
  '%s, named after the back of its card, gives that face',
  (name, pitch, id) => {
    const card = vault(name, pitch, 'unused', id);
    card.faces = [face(10, 'front'), face(20, 'back')];
    expect(matchCard([card], name, pitch)).toEqual(oneSide('back'));
  },
);

test('searches without accents and matches the accented name', async () => {
  const fetch = stubFetch(found([vault('Jarl Vetreiði', null, 'jarl')]));
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  expect(await findCardImage('Jarl Vetreiði', null)).toEqual({
    ok: true,
    ...oneSide('jarl'),
  });
  const url = new URL(fetch.mock.calls[0][0]);
  expect(url.origin + url.pathname).toBe(
    'https://api.cardvault.fabtcg.com/carddb/api/v1/advanced-search/',
  );
  expect(url.searchParams.get('q')).toBe('Jarl Vetreidi');
  expect(timeout).toHaveBeenCalledWith(5000);
  expect(fetch.mock.calls[0][1]?.signal).toBe(timeout.mock.results[0].value);
});

test('answers that there is no image when nothing matches', async () => {
  stubFetch(found([]));
  expect(await findCardImage('Snatch', 1)).toEqual({ ok: true, ...none });
});

test.each([
  ['an HTTP error', async () => new Response('down', { status: 500 })],
  ['a failed request', () => Promise.reject(new Error('offline'))],
  ['a body without results', async () => Response.json({})],
])('gives no answer after %s', async (_, answer) => {
  stubFetch(answer);
  expect(await findCardImage('Snatch', 1)).toEqual({ ok: false });
});
