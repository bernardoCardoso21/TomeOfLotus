import type { ReactNode } from 'react';
import { CardImage } from './CardImage';

export function HeroSide({
  hero,
  art,
  children,
}: {
  hero: { cardId: string; name: string; side: 'front' | 'back' };
  /** Large art of the front; without it the hero's card is shown in its own colours. */
  art: string | null;
  children: ReactNode;
}) {
  return (
    <div className="hero-side">
      <div className="hero-picture">
        {art && hero.side === 'front' ? (
          // eslint-disable-next-line @next/next/no-img-element -- added by hand, in any size
          <img className="hero-art" src={art} alt={hero.name} />
        ) : (
          <>
            <div className="hero-backdrop">
              <CardImage
                className="hero-glow"
                cardId={hero.cardId}
                side={hero.side}
                alt=""
              />
            </div>
            <CardImage
              className="hero-card"
              cardId={hero.cardId}
              side={hero.side}
              alt={hero.name}
            />
          </>
        )}
      </div>
      <div className="hero-words">{children}</div>
    </div>
  );
}
