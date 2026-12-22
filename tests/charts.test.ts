import { describe, expect, it } from 'vitest';
import { opponentChart, winRateChart } from '../src/lib/charts';
import { computeStats, type Game } from '../src/lib/stats';

const game = (result: 'W' | 'L', opponent = 'Kano'): Game => ({
  date: '2026-12-02',
  opponent,
  order: 'first',
  result,
});

describe('winRateChart', () => {
  it('win rate chart is empty below 3 games', () => {
    expect(winRateChart([game('W'), game('L')])).toBe('');
  });

  it('win rate points follow the cumulative rate', () => {
    const svg = winRateChart([game('W'), game('L'), game('W')]);
    const points = svg.match(/<polyline class="chart__line" points="([^"]+)"/)![1];
    const ys = points.split(' ').map((p) => Number(p.split(',')[1]));
    const top = Number(svg.match(/<text[^>]*y="([\d.]+)"[^>]*>100%<\/text>/)![1]);
    const mid = Number(svg.match(/<line class="chart__ref"[^>]*y1="([\d.]+)"/)![1]);
    const bottom = Number(svg.match(/<text[^>]*y="([\d.]+)"[^>]*>0%<\/text>/)![1]);
    const scale = (pct: number) => bottom + (top - bottom) * (pct / 100);
    expect(mid).toBeCloseTo(scale(50), 1);
    expect(ys).toHaveLength(3);
    expect(ys[0]).toBeCloseTo(scale(100), 1);
    expect(ys[1]).toBeCloseTo(scale(50), 1);
    expect(ys[2]).toBeCloseTo(scale(200 / 3), 1);
  });

  it('aria label states games and final rate', () => {
    const svg = winRateChart([game('W'), game('L'), game('W')]);
    expect(svg).toContain('aria-label="Win rate over 3 games, ending at 67%"');
    expect(svg).toContain('<svg class="chart chart--winrate" role="img"');
  });
});

describe('opponentChart', () => {
  it('opponent chart is empty at 0 games', () => {
    expect(opponentChart(computeStats([]))).toBe('');
  });

  it('one row per opponent in byOpponent order', () => {
    const svg = opponentChart(computeStats([game('W'), game('W'), game('L', 'Briar')]));
    expect(svg).toContain('aria-label="Record by opponent: vs Kano 2-0, vs Briar 0-1"');
    const kano = svg.indexOf('>vs Kano 2-0</text>');
    const briar = svg.indexOf('>vs Briar 0-1</text>');
    expect(kano).toBeGreaterThan(-1);
    expect(briar).toBeGreaterThan(kano);
  });

  it('all wins has no NaN and a full-width win bar', () => {
    const svg = opponentChart(computeStats([game('W'), game('W'), game('W')]));
    expect(svg.match(/class="chart__win"/g)).toHaveLength(1);
    expect(svg).not.toContain('chart__loss');
    expect(svg).not.toContain('NaN');
  });

  it('escapes opponent names', () => {
    const svg = opponentChart(computeStats([game('W', 'A & B')]));
    expect(svg).toContain('vs A &amp; B 1-0');
    expect(svg).not.toContain('A & B');
  });
});
