# FaBrary card list format

FaBrary has no "Export → Copy as text". The only text it offers is the deck page's **Copy card list**: `Name:`, `Hero:`, `Format:` lines, then `Arena cards` (equipment and weapons) and `Deck cards` sections, then `Made with love at the FaBrary` and `See the full deck @ https://fabrary.net/decks/<id>`.

The hero is never a `1x` card line, only the `Hero:` line, so `parseDeckText` must read it (`src/lib/deck.ts`). Assuming the hero is a card line made every pasted list fail with "no hero".

FaBrary has no public API and blocks embedding (`frame-ancestors 'self'`), so a link alone cannot give the site the cards; the user chose to keep the pasted list.
