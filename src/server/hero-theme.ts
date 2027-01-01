import type { HeroColours } from '@/lib/colour';
import saved from '@/lib/hero-colours.json';
import { shownName, type Side } from '@/lib/hero-name';

export type HeroTheme = HeroColours & {
  /** Corrected by hand; `npm run heroes:colours` leaves it alone. */
  fixed?: boolean;
};

/** By full card name. */
export type HeroThemes = Record<string, HeroTheme>;

export function heroTheme(
  hero: string,
  side: Side,
  themes: HeroThemes = saved,
): HeroTheme | null {
  const name = shownName(hero, side);
  if (Object.hasOwn(themes, name)) return themes[name];
  return Object.hasOwn(themes, hero) ? themes[hero] : null;
}
