import type { CardIndex } from './cards';
import { deckName, fabraryUrl, parseDeckText, resolveDeck, type Deck } from './deck';
import { lastUpdated, parseEntries } from './entries';
import { parseGameBlock, type BlockGame } from './games';
import { checkSideboard, parseSideboardBlock, type BlockSideboard, type SideboardGuide } from './sideboard';
import { computeStats, type Game, type Stats } from './stats';

export interface JournalGame extends Game {
  deck: string;
  opponentImage: string | null;
}

export interface JournalSection {
  id: string;
  date: string;
  subtitle: string | null;
  version: string | null;
}

export interface DeckVersion {
  id: string;
  name: string;
  fabrary: string;
  file: string;
  deck: Deck;
  sectionId: string;
  games: JournalGame[];
  stats: Stats;
  sideboardGuide: SideboardGuide[];
}

export type JournalBlock =
  | { kind: 'deck'; sectionId: string; version: string }
  | { kind: 'games'; sectionId: string; sectionDate: string; games: JournalGame[] }
  | { kind: 'sideboard'; sectionId: string; guides: SideboardGuide[] };

export interface Journal {
  versions: DeckVersion[];
  games: JournalGame[];
  blocks: JournalBlock[];
  updated: string | null;
  sections: JournalSection[];
}

export interface JournalInput {
  file: string;
  markdown: string;
  deckFiles: Record<string, string>;
}

type Fence =
  | { kind: 'deck'; version: string }
  | { kind: 'games'; parsed: BlockGame[]; block: JournalBlock & { kind: 'games' } }
  | { kind: 'sideboard'; parsed: BlockSideboard[]; block: JournalBlock & { kind: 'sideboard' } };

interface Section {
  id: string;
  date: string;
  context: string;
  heading: string;
  order: number;
  fences: Fence[];
}

const JOURNAL_FENCE = /^```(deck|games|sideboard)(?:[ \t]+(.*?))?\s*$/;
const VERSION_ID = /^[a-z0-9-]+$/;

export function buildJournal(input: JournalInput, cards: CardIndex): Journal {
  const { file, markdown } = input;
  const articleDir = file.replace(/\/article\.md$/, '');
  const entries = parseEntries(markdown, file);

  const versionFiles = new Map<string, { file: string; text: string }>();
  for (const [name, text] of Object.entries(input.deckFiles)) {
    const versionFile = `${articleDir}/decks/${name}`;
    const id = name.replace(/\.txt$/, '');
    if (!VERSION_ID.test(id)) throw new Error(`${versionFile}: file name must use only a-z, 0-9 and -`);
    versionFiles.set(id, { file: versionFile, text });
  }

  const sections: Section[] = [];
  const blocks: JournalBlock[] = [];
  const seenDates = new Map<string, number>();
  const lines = markdown.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^##\s/.test(line)) {
      const date = /^##\s+(\d{4}-\d{2}-\d{2})/.exec(line)![1];
      const n = (seenDates.get(date) ?? 0) + 1;
      seenDates.set(date, n);
      sections.push({
        id: n === 1 ? `entry-${date}` : `entry-${date}-${n}`,
        date,
        context: `${file}: section "${line}"`,
        heading: line,
        order: sections.length,
        fences: [],
      });
      continue;
    }

    const journal = JOURNAL_FENCE.exec(line);
    if (journal) {
      const section = sections.at(-1)!;
      const kind = journal[1] as 'deck' | 'games' | 'sideboard';
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++]);
      if (i >= lines.length) throw new Error(`${section.context}: unclosed ${kind} block`);

      if (kind === 'deck') {
        const id = journal[2];
        if (!id) throw new Error(`${section.context}: deck block needs a version id, e.g. "\`\`\`deck v2"`);
        if (body.some((b) => b.trim() !== '')) {
          throw new Error(`${section.context}: deck block "${id}" must be empty; the list goes in decks/${id}.txt`);
        }
        if (!versionFiles.has(id)) {
          throw new Error(`${section.context}: deck block "${id}": ${articleDir}/decks/${id}.txt not found`);
        }
        section.fences.push({ kind: 'deck', version: id });
        blocks.push({ kind: 'deck', sectionId: section.id, version: id });
      } else if (kind === 'sideboard') {
        const parsed = parseSideboardBlock(body.join('\n'), section.context, cards);
        const block = { kind: 'sideboard' as const, sectionId: section.id, guides: [] };
        section.fences.push({ kind: 'sideboard', parsed, block });
        blocks.push(block);
      } else {
        const parsed = parseGameBlock(body.join('\n'), section.context, cards, section.date);
        const block = { kind: 'games' as const, sectionId: section.id, sectionDate: section.date, games: [] };
        section.fences.push({ kind: 'games', parsed, block });
        blocks.push(block);
      }
      continue;
    }

    const other = /^(`{3,}|~{3,})/.exec(line);
    if (other) {
      const marker = other[1];
      const close = new RegExp(`^${marker[0] === '`' ? '`' : '~'}{${marker.length},}\\s*$`);
      i++;
      while (i < lines.length && !close.test(lines[i])) i++;
    }
  }

  const chronological = [...sections].sort((a, b) =>
    a.date === b.date ? a.order - b.order : a.date < b.date ? -1 : 1,
  );

  const versions = new Map<string, DeckVersion & { heading: string }>();
  const games: JournalGame[] = [];
  let current: string | null = null;
  const guidesByOpponent = new Map<string, Map<string, SideboardGuide>>();
  const attribute = (deck: string | undefined, context: string) => {
    const id = deck ?? current;
    if (id === null) throw new Error(`${context}: no deck version introduced yet; add a deck block or a "deck:" key`);
    const version = versions.get(id);
    if (!version) throw new Error(`${context}: unknown deck version "${id}"`);
    return version;
  };

  for (const section of chronological) {
    for (const fence of section.fences) {
      if (fence.kind !== 'deck') continue;
      const existing = versions.get(fence.version);
      if (existing) {
        throw new Error(
          `${section.context}: version "${fence.version}" is already introduced in section "${existing.heading}"`,
        );
      }
      const source = versionFiles.get(fence.version)!;
      versions.set(fence.version, {
        id: fence.version,
        name: deckName(source.text) ?? fence.version,
        fabrary: fabraryUrl(source.text, source.file),
        file: source.file,
        deck: resolveDeck(parseDeckText(source.text), cards, source.file),
        sectionId: section.id,
        games: [],
        stats: computeStats([]),
        sideboardGuide: [],
        heading: section.heading,
      });
    }
  }

  const sectionVersions = new Map<string, string | null>();
  for (const section of chronological) {
    for (const fence of section.fences) {
      if (fence.kind === 'deck') {
        current = fence.version;
        continue;
      }
      if (fence.kind === 'sideboard') {
        fence.parsed.forEach((parsed, index) => {
          const guideContext = `${section.context}: sideboard ${index + 1}`;
          const version = attribute(parsed.deck, guideContext);
          checkSideboard(parsed, version.deck, guideContext, version.file);
          const guide: SideboardGuide = { ...parsed, deck: version.id, date: section.date };
          if (!guidesByOpponent.has(version.id)) guidesByOpponent.set(version.id, new Map());
          guidesByOpponent.get(version.id)!.set(guide.opponent, guide);
          fence.block.guides.push(guide);
        });
        continue;
      }
      fence.parsed.forEach((parsed, index) => {
        const gameContext = `${section.context}: game ${index + 1}`;
        const version = attribute(parsed.deck, gameContext);
        const game: JournalGame = { ...parsed, deck: version.id };
        version.games.push(game);
        fence.block.games.push(game);
        games.push(game);
      });
    }
    sectionVersions.set(section.id, current);
  }

  for (const [id, source] of versionFiles) {
    if (!versions.has(id)) {
      throw new Error(`${source.file}: no section introduces this version; add a "\`\`\`deck ${id}" block`);
    }
  }

  return {
    versions: [...versions.values()].map(({ heading: _heading, ...v }) => ({
      ...v,
      stats: computeStats(v.games),
      sideboardGuide: [...(guidesByOpponent.get(v.id)?.values() ?? [])].sort((a, b) => a.opponent.localeCompare(b.opponent)),
    })),
    games,
    blocks,
    sections: entries.map(({ id, date, subtitle }) => ({ id, date, subtitle, version: sectionVersions.get(id) ?? null })),
    updated: lastUpdated([...sections.map((s) => s.date), ...games.map((g) => g.date)]),
  };
}
