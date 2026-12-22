import { defineConfig } from 'astro/config';
import * as fs from 'node:fs';
import { loadCardIndex } from './src/lib/cards';
import { remarkCardMentions } from './src/lib/remarkCardMentions';
import { remarkEntries } from './src/lib/remarkEntries';
import { remarkJournal } from './src/lib/remarkJournal';

// Preloaded here: the module runner that loaded this config is closed before markdown renders.
const cards = await loadCardIndex();
const base = '/TomeOfLotus/';

export default defineConfig({
  site: 'https://bernardocardoso21.github.io',
  base,
  trailingSlash: 'always',
  markdown: { remarkPlugins: [[remarkCardMentions, { cards }], [remarkJournal, { cards, fs }], [remarkEntries, { base }]] },
});
