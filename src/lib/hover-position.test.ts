import { expect, test } from 'vitest';
import { hoverPosition } from './hover-position';

const image = { width: 250, height: 350 };
const window = { width: 1000, height: 800 };
const at = (left: number, top: number) => ({ left, top, bottom: top + 20 });

test('sits below the text when there is room', () => {
  expect(hoverPosition(at(100, 100), image, window)).toEqual({
    left: 100,
    top: 128,
  });
});

test('sits above the text near the bottom of the window', () => {
  expect(hoverPosition(at(100, 700), image, window)).toEqual({
    left: 100,
    top: 342,
  });
});

test('stays inside the window at the right edge and in a low window', () => {
  expect(hoverPosition(at(950, 100), image, window).left).toBe(742);
  expect(
    hoverPosition(at(100, 200), image, { width: 1000, height: 400 }).top,
  ).toBe(8);
});
