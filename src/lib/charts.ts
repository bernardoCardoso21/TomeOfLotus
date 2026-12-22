import type { Game, Stats } from './stats';

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const r = (n: number): number => Math.round(n * 100) / 100;

export function winRateChart(games: Game[]): string {
  const n = games.length;
  if (n < 3) return '';
  const width = 320;
  const height = 140;
  const left = 40;
  const right = width - 12;
  const top = 12;
  const bottom = height - 28;
  const x = (k: number) => r(left + ((k - 1) / (n - 1)) * (right - left));
  const y = (pct: number) => r(bottom - (pct / 100) * (bottom - top));
  let wins = 0;
  const rates = games.map((g, i) => {
    if (g.result === 'W') wins++;
    return (wins / (i + 1)) * 100;
  });
  const points = rates.map((rate, i) => `${x(i + 1)},${y(rate)}`).join(' ');
  const final = Math.round(rates[n - 1]);
  const yLabel = (pct: number) =>
    `<text class="chart__label" x="${left - 6}" y="${y(pct)}" text-anchor="end" dominant-baseline="middle">${pct}%</text>`;
  return [
    `<svg class="chart chart--winrate" role="img" aria-label="Win rate over ${n} games, ending at ${final}%" viewBox="0 0 ${width} ${height}">`,
    `<line class="chart__axis" x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}"/>`,
    `<line class="chart__ref" x1="${left}" y1="${y(50)}" x2="${right}" y2="${y(50)}"/>`,
    yLabel(0),
    yLabel(50),
    yLabel(100),
    `<text class="chart__label" x="${x(1)}" y="${bottom + 18}" text-anchor="middle">1</text>`,
    `<text class="chart__label" x="${x(n)}" y="${bottom + 18}" text-anchor="middle">${n}</text>`,
    `<polyline class="chart__line" points="${points}"/>`,
    '</svg>',
  ].join('');
}

export function opponentChart(stats: Stats): string {
  if (stats.overall.games === 0) return '';
  const rows = stats.byOpponent;
  const width = 320;
  const rowHeight = 24;
  const barHeight = 12;
  const labelWidth = 150;
  const barLeft = labelWidth + 8;
  const barWidth = width - barLeft - 4;
  const gap = 2;
  const max = Math.max(...rows.map((o) => o.games));
  const height = rows.length * rowHeight;
  const labels = rows.map((o) => `vs ${esc(o.opponent)} ${o.wins}-${o.losses}`);
  const body = rows.map((o, i) => {
    const mid = i * rowHeight + rowHeight / 2;
    const barY = r(mid - barHeight / 2);
    const winW = (o.wins / max) * barWidth;
    const lossW = (o.losses / max) * barWidth;
    const parts = [
      `<text class="chart__label" x="${labelWidth}" y="${r(mid)}" text-anchor="end" dominant-baseline="middle">${labels[i]}</text>`,
    ];
    if (winW > 0) {
      parts.push(`<rect class="chart__win" x="${barLeft}" y="${barY}" width="${r(winW)}" height="${barHeight}" rx="2"/>`);
    }
    if (lossW > 0) {
      const lossX = barLeft + (winW > 0 ? winW + gap : 0);
      const w = winW > 0 ? Math.max(lossW - gap, 1) : lossW;
      parts.push(`<rect class="chart__loss" x="${r(lossX)}" y="${barY}" width="${r(w)}" height="${barHeight}" rx="2"/>`);
    }
    return parts.join('');
  });
  return [
    `<svg class="chart chart--opponents" role="img" aria-label="Record by opponent: ${labels.join(', ')}" viewBox="0 0 ${width} ${height}">`,
    ...body,
    '</svg>',
  ].join('');
}
