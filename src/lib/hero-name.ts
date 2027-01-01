export type Side = 'front' | 'back';

/** The card data has the back of a two-sided hero as a card with another name. */
const backNames = new Map([
  ['Min, Genius', 'Min, Mad'],
  ['Min, Half-Genius', 'Min, Half-Mad'],
  ['Viserai, Between Worlds', 'Viserai, Usurper'],
  ['Viserai, the Forsaken', 'Viserai, Usurper'],
]);

/** The full card name of the side shown. */
export function shownName(hero: string, side: Side) {
  return side === 'back' ? (backNames.get(hero) ?? `${hero} (back)`) : hero;
}

/** Card names have signs that a file name cannot have, such as "Dash I/O". */
export function nameKey(name: string) {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replaceAll('ð', 'd')
    .replace(/[^\p{L}\p{N}]/gu, '');
}
