export interface Game {
  date: string;
  opponent: string;
  order: 'first' | 'second';
  result: 'W' | 'L';
  event?: string;
  note?: string;
}

export interface WinLoss {
  wins: number;
  losses: number;
  games: number;
  winRate: number | null;
}

export interface OpponentRecord extends WinLoss {
  opponent: string;
}

export interface Stats {
  overall: WinLoss;
  first: WinLoss;
  second: WinLoss;
  byOpponent: OpponentRecord[];
}

function record(games: Game[]): WinLoss {
  const wins = games.filter((g) => g.result === 'W').length;
  const total = games.length;
  return {
    wins,
    losses: total - wins,
    games: total,
    winRate: total === 0 ? null : Math.round((wins / total) * 100),
  };
}

export function computeStats(games: Game[]): Stats {
  const byName = new Map<string, Game[]>();
  for (const g of games) {
    const list = byName.get(g.opponent) ?? [];
    list.push(g);
    byName.set(g.opponent, list);
  }
  const byOpponent = [...byName].map(([opponent, list]) => ({ opponent, ...record(list) }));
  byOpponent.sort((a, b) => b.games - a.games || (a.opponent < b.opponent ? -1 : a.opponent > b.opponent ? 1 : 0));
  return {
    overall: record(games),
    first: record(games.filter((g) => g.order === 'first')),
    second: record(games.filter((g) => g.order === 'second')),
    byOpponent,
  };
}
