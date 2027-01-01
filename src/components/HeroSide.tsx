import type { CSSProperties } from 'react';
import type { HeroArt } from '@/server/hero-art';
import { CardImage } from './CardImage';

export function HeroSide({
  hero,
  art,
}: {
  hero: { cardId: string; name: string; side: 'front' | 'back' };
  /** Full art of the side shown; without it the hero's card is shown. */
  art: HeroArt | null;
}) {
  if (art)
    return (
      <div
        className="hero-side"
        style={{ '--ratio': art.width / art.height } as CSSProperties}
      >
        <div className="hero-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- added by hand, in any size */}
          <img
            className="hero-art"
            src={art.src}
            alt={hero.name}
            width={art.width}
            height={art.height}
          />
          {art.artist && (
            <p className="hero-credit">
              <span className="fab-logo" />
              <span>Illustration by {art.artist}</span>
            </p>
          )}
        </div>
      </div>
    );
  return (
    <div className="hero-side">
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
    </div>
  );
}
