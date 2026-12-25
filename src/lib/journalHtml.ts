import type { Card } from './cards';
import type { DeckSection } from './deck';
import { cardLabel, diffDecks, type CardDelta } from './deckDiff';
import { formatShortDate } from './entries';
import { opponentChart, winRateChart } from './charts';
import type { DeckVersion, Journal, JournalGame, JournalSection } from './journal';
import type { SideboardGuide, SideboardLine } from './sideboard';
import { computeStats, type Stats, type WinLoss } from './stats';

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

function gameHtml(g: JournalGame, sectionDate: string): string {
  const avatar = g.opponentImage ? `<img class="hero-avatar hero-avatar--small" src="${esc(g.opponentImage)}" alt="">` : '';
  const meta = [g.date !== sectionDate ? formatShortDate(g.date) : '', g.event ?? '', g.note ?? '', g.deck]
    .filter(Boolean)
    .map(esc)
    .join(' · ');
  return [
    `<li class="game ${g.result === 'W' ? 'game--win' : 'game--loss'}">`,
    avatar,
    `<span class="game__opponent">${esc(g.opponent)}</span>`,
    `<span class="game__order">going ${g.order}</span>`,
    `<span class="game__result">${g.result}</span>`,
    `<span class="game__meta">${meta}</span>`,
    '</li>',
  ].join('');
}

export function gamesListHtml(games: JournalGame[], sectionDate: string): string {
  return [
    '<div class="games-block">',
    `<ol class="game-list">${games.map((g) => gameHtml(g, sectionDate)).join('\n')}</ol>`,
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

function recordHtml(stats: Stats): string {
  const { overall, first, second } = stats;
  if (overall.games === 0) return '<section class="journal-record"><p>No games yet</p></section>';
  return [
    '<section class="journal-record">',
    `<p class="journal-record__overall">Record ${fmt(overall)} · ${overall.games} ${overall.games === 1 ? 'game' : 'games'}</p>`,
    `<p>Going first ${fmt(first)}</p>`,
    `<p>Going second ${fmt(second)}</p>`,
    '</section>',
  ].join('\n');
}

function matchupsHtml(stats: Stats, games: JournalGame[]): string {
  const items = stats.byOpponent.map((r) => {
    const image = games.find((g) => g.opponent === r.opponent)?.opponentImage;
    const avatar = image ? `<img class="hero-avatar hero-avatar--small" src="${esc(image)}" alt="">` : '';
    return [
      '<li class="matchup">',
      avatar,
      `<span class="matchup__name">${esc(r.opponent)}</span>`,
      `<span class="matchup__record">${r.wins}-${r.losses}</span>`,
      `<span class="matchup__rate">${r.winRate}%</span>`,
      '</li>',
    ].join('');
  });
  return `<ul class="matchups">${items.join('\n')}</ul>`;
}

function tocHtml(sections: JournalSection[], versions: DeckVersion[]): string {
  const groups: { version: string | null; sections: JournalSection[] }[] = [];
  for (const s of sections) {
    const last = groups.at(-1);
    if (last && last.version === s.version) last.sections.push(s);
    else groups.push({ version: s.version, sections: [s] });
  }
  const names = new Map(versions.map((v) => [v.id, v.name]));
  const body = groups.map((g) => {
    const label = g.version === null ? 'No deck yet' : esc(names.get(g.version) ?? g.version);
    const items = g.sections.map((s) => {
      const text = formatShortDate(s.date) + (s.subtitle ? ` · ${esc(s.subtitle)}` : '');
      return `<li><a href="#${esc(s.id)}">${text}</a></li>`;
    });
    return `<div class="toc__group"><h3>${label}</h3><ul>${items.join('')}</ul></div>`;
  });
  return `<nav class="toc"><h2>Contents</h2>${body.join('\n')}</nav>`;
}

export function journalTopHtml(journal: Journal): string {
  const stats = computeStats(journal.games);
  const parts = [recordHtml(stats)];
  if (stats.overall.games > 0) parts.push(matchupsHtml(stats, journal.games));
  const charts = [winRateChart(journal.games), opponentChart(stats)].filter(Boolean);
  if (charts.length > 0) parts.push(`<div class="journal-charts">${charts.join('')}</div>`);
  const current = journal.versions.at(-1);
  if (current) parts.push('<h2>Current deck</h2>', deckPanelHtml(current, 'current-deck'));
  if (journal.sections.length > 0) parts.push(tocHtml(journal.sections, journal.versions));
  return parts.join('\n');
}
