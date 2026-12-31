import { expect, test } from 'vitest';
import { gamePips } from './game-pips';

test.each([
  [0, 0, 0, 0],
  [4, 1, 4, 1],
  [20, 0, 20, 0],
  [30, 10, 15, 5],
  [99, 1, 19, 1],
  [1, 99, 1, 19],
])('%i-%i shows %i won and %i lost', (wins, losses, won, lost) => {
  expect(gamePips(wins, losses)).toEqual({ won, lost });
});
