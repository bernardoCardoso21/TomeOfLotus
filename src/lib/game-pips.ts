const most = 20;

/** One mark per game; for more games than fit, marks in the same proportion. */
export function gamePips(wins: number, losses: number) {
  const games = wins + losses;
  if (games <= most) return { won: wins, lost: losses };
  const share = Math.round((wins / games) * most);
  const won = Math.min(Math.max(share, wins ? 1 : 0), losses ? most - 1 : most);
  return { won, lost: most - won };
}
