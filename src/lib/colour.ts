export type HeroColours = { ground: string; accent: string; link: string };

export const presentColours: HeroColours = {
  ground: '#14162f',
  accent: '#e3b678',
  link: '#8fd0f2',
};

type Rgb = [number, number, number];
type Group = { hue: number; strength: number; lightness: number };

const binSize = 15;
const binCount = 360 / binSize;
const readable = 4.5;
/** How much of the blurred picture shows through `ground` (globals.css). */
const pictureShare = 0.12;

function toHex(rgb: Rgb) {
  return `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

function fromHex(hex: string): Rgb {
  const at = (start: number) => parseInt(hex.slice(start, start + 2), 16);
  return [at(1), at(3), at(5)];
}

function fromHsl(hue: number, saturation: number, lightness: number) {
  const spread = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    const k = (offset + hue / 30) % 12;
    return 255 * (lightness - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex([channel(0), channel(8), channel(4)]);
}

function luminance(hex: string) {
  const [r, g, b] = fromHex(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast ratio of WCAG, from 1 to 21. */
export function contrast(a: string, b: string) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** The strongest hues of a picture, strongest first. */
function groupsOf(rgb: Uint8Array): Group[] {
  const bins = Array.from({ length: binCount }, () => ({
    strength: 0,
    lightness: 0,
  }));
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const [r, g, b] = [rgb[i], rgb[i + 1], rgb[i + 2]];
    const max = Math.max(r, g, b);
    const chroma = max - Math.min(r, g, b);
    if (chroma < 20) continue;
    const sixth =
      max === r
        ? (g - b) / chroma
        : max === g
          ? (b - r) / chroma + 2
          : (r - g) / chroma + 4;
    const bin = bins[Math.round(((sixth + 6) * 60) / binSize) % binCount];
    bin.strength += chroma;
    bin.lightness += chroma * (max - chroma / 2);
  }
  if (bins.every((bin) => bin.strength === 0)) return [];

  const near = (index: number) =>
    [-1, 0, 1].map((step) => bins[(index + step + binCount) % binCount]);
  const groups = bins
    .map((_, index) => {
      const strength = near(index).reduce((sum, b) => sum + b.strength, 0);
      const lightness = near(index).reduce((sum, b) => sum + b.lightness, 0);
      return { index, strength, lightness: lightness / (strength || 1) };
    })
    .sort(
      (a, b) =>
        b.strength - a.strength ||
        bins[b.index].strength - bins[a.index].strength,
    );
  const chosen: typeof groups = [];
  for (const group of groups) {
    if (group.strength < groups[0].strength * 0.15) break;
    const isApart = chosen.every((other) => {
      const steps = Math.abs(other.index - group.index);
      return Math.min(steps, binCount - steps) >= 3;
    });
    if (isApart) chosen.push(group);
  }
  return chosen.map(({ index, strength, lightness }) => ({
    hue: index * binSize,
    strength,
    lightness,
  }));
}

/** Light enough to read on `ground`, also where the picture behind it is white. */
function textColour(hue: number, ground: string) {
  const worst = toHex(
    fromHex(ground).map(
      (c) => c * (1 - pictureShare) + 255 * pictureShare,
    ) as Rgb,
  );
  let lightness = 0.72;
  while (contrast(fromHsl(hue, 0.72, lightness), worst) < readable)
    lightness += 0.02;
  return fromHsl(hue, 0.72, lightness);
}

/** From the pixels of a picture, as rows of red, green and blue. */
export function coloursFrom(rgb: Uint8Array): HeroColours {
  const [main, ...others] = groupsOf(rgb);
  if (!main) return presentColours;
  const ground = fromHsl(main.hue, 0.45, 0.1);
  const [accent, link] = [main, ...others.slice(0, 2)].sort(
    (a, b) => b.lightness - a.lightness,
  );
  return {
    ground,
    accent: textColour(accent.hue, ground),
    link: textColour(link?.hue ?? (accent.hue + 45) % 360, ground),
  };
}
