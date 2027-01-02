# Heroes without full art

These heroes are legal in Classic Constructed, Silver Age or Living Legend, but their full art is missing. Until it is found they cannot be chosen for an article, and no picture of them shows. They still count as opponents in the record table.

- Babaza
- Babaza, Bloodbeat Heartfather
- Blaze, Firemind
- Brutus, Summa Rudis
- Ira, Crimson Haze
- Katsu
- Maxx Nitro
- Min, Genius
- Min, Half-Genius
- Prism, Advent of Thrones
- Ruu'di, Gem Keeper
- Teklovossen, Esteemed Magnate
- The Librarian, Magister of History
- Theryon, Magister of Justice
- Viserai
- Vynnset
- Zane, Broadly Beloved
- Zuul
- Zuul, Clubcaste
- α-01, First Cogwarden

To bring a hero back:

1. Save the whole picture in `public/art/heroes`, named after the full card name above, such as `Katsu.jpg`.
2. Add the artist to `sources.json` in that folder, if known.
3. Remove the name from this list and from `missingArt` in `src/lib/left-out-heroes.ts`. A test checks that both say the same.
4. Run `npm run heroes:colours`, which takes the hero's colours from the art.

Min, Genius and Min, Half-Genius have a back. It can have art too, as `Min, Mad` and `Min, Half-Mad`; without it, the back shows its card.
