import type { Card } from './cards';
import type { DeckSection } from './deck';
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

function cardHtml(card: Card, count: number | null): string {
  const face = card.imageUrl
    ? `<img src="${esc(card.imageUrl)}" alt="${esc(card.name)}" loading="lazy">`
    : `<div class="card-placeholder">${esc(card.name)}</div>`;
  const badge = count === null ? '' : `<span class="card-count">${count}</span>`;
  return `<figure class="card">${face}${badge}</figure>`;
}

function gridHtml(cards: string[]): string {
  return `<div class="card-grid card-grid--small">${cards.join('')}</div>`;
}

function sectionBlock(title: string, section: DeckSection): string {
  const entries = [...section.red, ...section.yellow, ...section.blue, ...section.none];
  return `<h4>${title}, ${section.count} cards</h4>${gridHtml(entries.map((e) => cardHtml(e.card, e.count)))}`;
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

export function deckPanelHtml(version: DeckVersion, id = `deck-${version.id}`): string {
  const { deck, stats } = version;
  const hasGames = stats.overall.games > 0;
  const record = hasGames
    ? `Record ${fmt(stats.overall)} · Going first ${fmt(stats.first)} · Going second ${fmt(stats.second)}`
    : 'No games yet';
  const hero = deck.hero;
  const avatar = hero?.imageUrl ? `<img class="hero-avatar" src="${esc(hero.imageUrl)}" alt="${esc(hero.name)}">` : '';
  const heroName = hero ? `<p class="deck-panel__hero">${esc(hero.name)}</p>` : '';
  const parts = [
    `<section class="deck-panel" id="${esc(id)}">`,
    '<header class="deck-panel__head">',
    avatar,
    `<div><h3 class="deck-panel__name">${esc(version.name)}</h3>${heroName}</div>`,
    `<p class="deck-panel__record">${record}</p>`,
    `<a class="deck-panel__fabrary" href="${esc(version.fabrary)}">View on FaBrary</a>`,
    '</header>',
  ];
  if (deck.equipment.length > 0) {
    parts.push(`<h4>Arena</h4>${gridHtml(deck.equipment.map((e) => cardHtml(e.card, e.count === 1 ? null : e.count)))}`);
  }
  parts.push(sectionBlock('Deck', deck.main));
  if (deck.sideboard.count > 0) parts.push(sectionBlock('Sideboard', deck.sideboard));
  if (hasGames) {
    const items = stats.byOpponent.map((r) => `<li>vs ${esc(r.opponent)} ${fmt(r)}</li>`).join('');
    parts.push(`<ul class="deck-version__opponents">${items}</ul>`);
  }
  if (version.sideboardGuide.length > 0) {
    parts.push(`<div class="deck-version__sideboard"><h4>Sideboard guide</h4>${sideboardTableHtml(version.sideboardGuide)}</div>`);
  }
  parts.push('</section>');
  return parts.filter(Boolean).join('\n');
}

export function versionHtml(version: DeckVersion, previous: DeckVersion | null, isCurrent: boolean): string {
  const parts = [`<div class="deck-version" id="version-${esc(version.id)}">`];
  if (previous) parts.push(changesHtml(version, previous));
  parts.push(
    isCurrent
      ? '<p class="deck-version__current"><a href="#current-deck">Current deck, shown above</a></p>'
      : deckPanelHtml(version),
  );
  parts.push('</div>');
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
