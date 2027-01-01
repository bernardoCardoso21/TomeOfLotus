import { gamePips } from '@/lib/game-pips';

export function GamePips({ wins, losses }: { wins: number; losses: number }) {
  const { won, lost } = gamePips(wins, losses);
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: won + lost }, (_, index) => (
        <i key={index} className={index < won ? 'won' : 'lost'} />
      ))}
    </span>
  );
}
