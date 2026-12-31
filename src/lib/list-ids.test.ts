import { expect, test } from 'vitest';
import { listIdsIn } from './list-ids';

const a = '0b0e3c9e-5f0a-4a52-9a54-0d6a3f3c1a11';
const b = '1b0e3c9e-5f0a-4a52-9a54-0d6a3f3c1a11';

function decklist(listId: unknown, children: unknown[] = []) {
  return { type: 'decklist', props: { listId }, children };
}

test('gives the lists of decklist blocks in document order', () => {
  expect(listIdsIn([decklist(b), decklist(a)])).toEqual([b, a]);
});

test('includes a nested block, after the block it is in', () => {
  const nested = { type: 'paragraph', props: {}, children: [decklist(a)] };
  expect(listIdsIn([nested, decklist(b, [decklist(a)])])).toEqual([a, b, a]);
});

test('leaves out blocks that name no list', () => {
  expect(
    listIdsIn([
      decklist(''),
      decklist('not-a-uuid'),
      decklist([a]),
      { type: 'decklist' },
      { type: 'paragraph', props: { listId: a } },
    ]),
  ).toEqual([]);
});
