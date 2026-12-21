import type { Card } from './cards';
import type { DeckEntry, DeckSection } from './deck';
import { formatShortDate } from './entries';
import type { DeckVersion, JournalGame } from './journal';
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

export function versionHtml(version: DeckVersion): string {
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
    '<details class="deck-version__list">',
    '<summary>Decklist and matchups</summary>',
  ];
  if (hasGames) {
    const items = stats.byOpponent.map((r) => `<li>vs ${esc(r.opponent)} ${fmt(r)}</li>`).join('');
    parts.push(`<ul class="deck-version__opponents">${items}</ul>`);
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
