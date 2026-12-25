import type { Code, Html, Parent, Root, RootContent } from 'mdast';
import type { VFile } from 'vfile';
import type { CardIndex } from './cards';
import { readDeckFiles, type DirFs } from './deckFiles';
import { buildJournal } from './journal';
import { gamesTableHtml, sideboardTableHtml, versionHtml } from './journalHtml';

export interface RemarkJournalOptions {
  cards: CardIndex;
  fs: DirFs;
}

const isArticle = (path: string) => path.replace(/\\/g, '/').includes('/src/content/articles/');

const BLOCK_LANGS = new Set(['deck', 'games', 'sideboard']);

type Slot = { parent: Parent; index: number; node: Code };

function collect(parent: Parent, out: Slot[]): Slot[] {
  (parent.children as RootContent[]).forEach((node, index) => {
    if (node.type === 'code' && node.lang && BLOCK_LANGS.has(node.lang)) out.push({ parent, index, node });
    else if ('children' in node) collect(node, out);
  });
  return out;
}

export function remarkJournal(options: RemarkJournalOptions): (tree: Root, file: VFile) => void {
  return (tree, file) => {
    if (!file.path || !isArticle(file.path)) return;
    const path = file.path.replace(/\\/g, '/');
    const articleDir = path.slice(0, path.lastIndexOf('/'));
    const journal = buildJournal(
      { file: path, markdown: String(file.value), deckFiles: readDeckFiles(articleDir, options.fs) },
      options.cards,
    );

    const slots = collect(tree, []);
    if (slots.length !== journal.blocks.length || slots.some((s, i) => s.node.lang !== journal.blocks[i].kind)) {
      throw new Error(`${file.path}: deck, games and sideboard blocks must start at the beginning of a line, not inside a list or quote`);
    }

    slots.forEach(({ parent, index }, i) => {
      const block = journal.blocks[i];
      let value: string;
      if (block.kind === 'deck') {
        const at = journal.versions.findIndex((v) => v.id === block.version);
        value = versionHtml(journal.versions[at], journal.versions[at - 1] ?? null, at === journal.versions.length - 1);
      } else if (block.kind === 'games') value = gamesTableHtml(block.games, block.sectionDate);
      else value = sideboardTableHtml(block.guides);
      parent.children[index] = { type: 'html', value } satisfies Html;
    });
  };
}
