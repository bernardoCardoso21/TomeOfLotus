import { describe, expect, it } from 'vitest';
import { computeStats, type Game } from '../src/lib/stats';

function game(opponent: string, order: Game['order'], result: Game['result']): Game {
  return { date: '2026-12-17', opponent, order, result };
}

function results(wins: number, losses: number): Game[] {
  return [
    ...Array.from({ length: wins }, () => game('Fang', 'first', 'W')),
    ...Array.from({ length: losses }, () => game('Fang', 'first', 'L')),
  ];
}

describe('computeStats', () => {
  it('overall counts wins, losses and games', () => {
    const stats = computeStats([game('Fang', 'first', 'W'), game('Aurora', 'second', 'L'), game('Briar', 'first', 'W')]);
    expect(stats.overall).toEqual({ wins: 2, losses: 1, games: 3, winRate: 67 });
  });

  it('splits records by going first and going second', () => {
    const stats = computeStats([
      game('Fang', 'first', 'W'),
      game('Fang', 'first', 'L'),
      game('Fang', 'first', 'W'),
      game('Aurora', 'second', 'L'),
    ]);
    expect(stats.first).toEqual({ wins: 2, losses: 1, games: 3, winRate: 67 });
    expect(stats.second).toEqual({ wins: 0, losses: 1, games: 1, winRate: 0 });
  });

  it('winRate rounds half up: 1 of 8 is 13', () => {
    expect(computeStats(results(1, 7)).overall.winRate).toBe(13);
  });

  it('winRate 2 of 3 is 67', () => {
    expect(computeStats(results(2, 1)).overall.winRate).toBe(67);
  });

  it('winRate is null with zero games, and all counts are 0', () => {
    const empty = { wins: 0, losses: 0, games: 0, winRate: null };
    const stats = computeStats([]);
    expect(stats.overall).toEqual(empty);
    expect(stats.first).toEqual(empty);
    expect(stats.second).toEqual(empty);
  });

  it('byOpponent sorts by games desc, then name asc', () => {
    const stats = computeStats([
      game('Briar', 'first', 'W'),
      game('Fang', 'first', 'W'),
      game('Aurora', 'second', 'L'),
      game('Briar', 'second', 'L'),
      game('Fang', 'second', 'L'),
      game('Aurora', 'first', 'W'),
      game('Fang', 'first', 'W'),
    ]);
    expect(stats.byOpponent).toEqual([
      { opponent: 'Fang', wins: 2, losses: 1, games: 3, winRate: 67 },
      { opponent: 'Aurora', wins: 1, losses: 1, games: 2, winRate: 50 },
      { opponent: 'Briar', wins: 1, losses: 1, games: 2, winRate: 50 },
    ]);
  });

  it('byOpponent is empty with zero games', () => {
    expect(computeStats([]).byOpponent).toEqual([]);
  });
});
