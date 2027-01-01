import { describe, expect, test } from 'vitest';
import heroColours from './hero-colours.json';
import { coloursFrom, contrast, presentColours } from './colour';

type Rgb = [number, number, number];

function picture(...parts: [Rgb, number][]) {
  return Uint8Array.from(
    parts.flatMap(([rgb, count]) => Array<Rgb>(count).fill(rgb).flat()),
  );
}

function channels(hex: string) {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
}

/** The background where the blurred picture behind it is white. */
function worst(ground: string) {
  const mixed = channels(ground).map((c) => Math.round(c * 0.88 + 255 * 0.12));
  return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function hue(hex: string) {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const chroma = max - Math.min(r, g, b);
  const sixth =
    max === r
      ? (g - b) / chroma
      : max === g
        ? (b - r) / chroma + 2
        : (r - g) / chroma + 4;
  return (sixth * 60 + 360) % 360;
}

function random(count: number) {
  let seed = 7;
  return Uint8Array.from({ length: count * 3 }, () => {
    seed = (seed * 16807) % 2147483647;
    return seed % 256;
  });
}

const white: Rgb = [255, 255, 255];
const grey: Rgb = [128, 128, 128];

test('contrast is that of WCAG', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
  expect(contrast('#ffffff', '#000000')).toBeCloseTo(21);
  expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
});

describe('text stays readable on the colours of a picture that is', () => {
  test.each([
    ['white', picture([white, 100])],
    ['black', picture([[0, 0, 0], 100])],
    ['grey', picture([grey, 100])],
    ['yellow', picture([[255, 230, 0], 100])],
    ['green', picture([[0, 255, 0], 100])],
    ['half red, half blue', picture([[220, 20, 20], 50], [[20, 20, 220], 50])],
    ['random', random(500)],
  ])('%s', (_, pixels) => {
    const { ground, accent, link } = coloursFrom(pixels);
    for (const text of ['#ece9f4', '#bcbdd6', accent, link])
      expect(contrast(text, worst(ground))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ground, accent)).toBeGreaterThanOrEqual(4.5);
    expect(accent).not.toBe(link);
  });
});

test('the ground has the main colour of the picture', () => {
  const pixels = picture([[90, 30, 160], 80], [[240, 120, 190], 20]);
  const { ground } = coloursFrom(pixels);
  expect(Math.abs(hue(ground) - hue('#5a1ea0'))).toBeLessThan(30);
});

test('a little colour counts for more than a lot of grey', () => {
  const { ground } = coloursFrom(picture([grey, 80], [[200, 30, 30], 20]));
  expect(Math.min(hue(ground), 360 - hue(ground))).toBeLessThan(30);
});

test('a picture without colour gives the present colours', () => {
  expect(coloursFrom(picture([grey, 100]))).toEqual(presentColours);
  expect(presentColours).toEqual({
    ground: '#14162f',
    accent: '#e3b678',
    link: '#8fd0f2',
  });
});

test.each(Object.entries(heroColours))(
  'text stays readable on the saved colours of %s',
  (_, { ground, accent, link }) => {
    for (const text of ['#ece9f4', '#bcbdd6', accent, link])
      expect(contrast(text, worst(ground))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ground, accent)).toBeGreaterThanOrEqual(4.5);
  },
);
