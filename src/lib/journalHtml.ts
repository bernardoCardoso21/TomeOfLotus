import type { Card } from './cards';
import { opponentChart, winRateChart } from './charts';
import type { DeckEntry, DeckSection } from './deck';
import { cardLabel, diffDecks, type CardDelta } from './deckDiff';
import { formatShortDate } from './entries';
import type { DeckVersion, JournalGame } from './journal';
import type { SideboardGuide, SideboardLine } from './sideboard';
import { computeStats, type WinLoss } from './stats';

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmt(r: WinLoss): string {
  return `${r.wins}-${r.losses}${r.winRate === null ? '' : ` (${r.winRate}%)`}`;
}

function cardHtml(card: Card, count?: number): string {
  const face = card.imageUrl
    ? `<img src="${esc(card.imageUrl)}" alt="${esc(card.name)}" loading="lazy">`
    : `<div class="card-placeholder">${esc(card.name)}</div>`;
  const caption = count === undefined ? '' : `<figcaption class="card-count">×${count}</figcaption>`;
  return `<figure class="card">${face}${caption}</figure>`;
}

function gridHtml(entries: DeckEntry[]): string {
  return `<div class="card-grid">${entries.map((e) => cardHtml(e.card, e.count)).join('')}</div>`;
}

function sectionBlock(title: string, section: DeckSection): string {
  const grids = [section.red, section.yellow, section.blue, section.none]
    .filter((group) => group.length > 0)
    .map(gridHtml)
    .join('');
  return `<div class="deck-block"><h4>${title}, ${section.count} cards</h4>${grids}</div>`;
}

function deltaHtml(delta: CardDelta): string {
  const ins = delta.in.map((c) => `<span class="change-in">+${c.count} ${esc(cardLabel(c.card))}</span>`).join(', ');
  const outs = delta.out.map((c) => `<span class="change-out">−${c.count} ${esc(cardLabel(c.card))}</span>`).join(', ');
  return [ins, outs].filter(Boolean).join(' · ');
}

function changesHtml(version: DeckVersion, previous: DeckVersion): string {
  const diff = diffDecks(previous.deck, version.deck);
  const name = esc(previous.name);
  const deckChanged = diff.deck.in.length + diff.deck.out.length > 0;
  const sideChanged = diff.sideboard.in.length + diff.sideboard.out.length > 0;
  const lines: string[] = [];
  if (!deckChanged && !sideChanged) lines.push(`<p>No changes from ${name}</p>`);
  else {
    lines.push(deckChanged ? `<p>Changes from ${name}: ${deltaHtml(diff.deck)}</p>` : `<p>Deck unchanged from ${name}</p>`);
    if (sideChanged) lines.push(`<p>Sideboard: ${deltaHtml(diff.sideboard)}</p>`);
  }
  return `<div class="deck-version__changes">${lines.join('')}</div>`;
}

export function versionHtml(version: DeckVersion, previous?: DeckVersion | null): string {
  const { deck, stats } = version;
  const hasGames = stats.overall.games > 0;
  const record = hasGames
    ? `Record ${fmt(stats.overall)} · Going first ${fmt(stats.first)} · Going second ${fmt(stats.second)}`
    : 'No games yet';
  const parts = [
    `<section class="deck-version" id="deck-${esc(version.id)}">`,
    `<h3 class="deck-version__name">${esc(version.name)}</h3>`,
    `<p class="deck-version__record">${record}</p>`,
    `<p class="deck-version__fabrary"><a href="${esc(version.fabrary)}">View on FaBrary</a></p>`,
  ];
  if (previous) parts.push(changesHtml(version, previous));
  parts.push('<details class="deck-version__list">', '<summary>Decklist and matchups</summary>');
  const charts = winRateChart(version.games) + opponentChart(stats);
  if (charts) parts.push(`<div class="deck-version__charts">${charts}</div>`);
  if (hasGames) {
    const items = stats.byOpponent.map((r) => `<li>vs ${esc(r.opponent)} ${fmt(r)}</li>`).join('');
    parts.push(`<ul class="deck-version__opponents">${items}</ul>`);
  }
  if (version.sideboardGuide.length > 0) {
    parts.push(`<div class="deck-version__sideboard"><h4>Sideboard guide</h4>${sideboardTableHtml(version.sideboardGuide)}</div>`);
  }
  if (deck.hero) {
    parts.push(`<div class="deck-block"><h4>Hero</h4><div class="card-grid">${cardHtml(deck.hero)}</div></div>`);
  }
  if (deck.equipment.length > 0) {
    parts.push(`<div class="deck-block"><h4>Equipment &amp; weapons</h4>${gridHtml(deck.equipment)}</div>`);
  }
  parts.push(sectionBlock('Deck', deck.main));
  if (deck.sideboard.count > 0) parts.push(sectionBlock('Sideboard', deck.sideboard));
  parts.push('</details>', '</section>');
  return parts.join('\n');
}

export function gamesTableHtml(games: JournalGame[], sectionDate: string): string {
  const showDate = games.some((g) => g.date !== sectionDate);
  const headers = ['Opponent', 'Order', 'Result', 'Event', 'Note', 'Deck'];
  if (showDate) headers.unshift('Date');
  const head = headers.map((h) => `<th scope="col">${h}</th>`).join('');
  const rows = games
    .map((g) => {
      const cells = [
        esc(g.opponent),
        g.order === 'first' ? '1st' : '2nd',
        g.result,
        esc(g.event ?? ''),
        esc(g.note ?? ''),
        esc(g.deck),
      ];
      if (showDate) cells.unshift(formatShortDate(g.date));
      return `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    })
    .join('\n');
  return [
    '<div class="games-block">',
    '<div class="table-scroll"><table class="games-table">',
    `<thead><tr>${head}</tr></thead>`,
    `<tbody>${rows}</tbody>`,
    '</table></div>',
    `<p class="games-subtotal">${fmt(computeStats(games).overall)}</p>`,
    '</div>',
  ].join('\n');
}

function linesHtml(lines: SideboardLine[]): string {
  return lines.map((l) => `${l.count}x ${esc(cardLabel(l.card))}`).join('<br>');
}

export function sideboardTableHtml(guides: SideboardGuide[]): string {
  const head = ['Opponent', 'In', 'Out', 'Note', 'Deck'].map((h) => `<th scope="col">${h}</th>`).join('');
  const rows = guides
    .map((g) => {
      const cells = [esc(g.opponent), linesHtml(g.in), linesHtml(g.out), esc(g.note ?? ''), esc(g.deck)];
      return `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    })
    .join('\n');
  return [
    '<div class="sideboard-block">',
    '<div class="table-scroll"><table class="sideboard-table">',
    `<thead><tr>${head}</tr></thead>`,
    `<tbody>${rows}</tbody>`,
    '</table></div>',
    '</div>',
  ].join('\n');
}
