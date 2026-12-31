import type { ReactNode } from 'react';

export function HeroSide({
  hero,
  art,
  children,
}: {
  hero: { name: string; imageUrl: string | null };
  /** Large art; without it the hero's card is shown in its own colours. */
  art: string | null;
  children: ReactNode;
}) {
  return (
    <div className="hero-side">
      <div className="hero-picture">
        {art ? (
          // eslint-disable-next-line @next/next/no-img-element -- added by hand, in any size
          <img className="hero-art" src={art} alt={hero.name} />
        ) : (
          hero.imageUrl && (
            <>
              <div className="hero-backdrop">
                {/* eslint-disable-next-line @next/next/no-img-element -- card images come from several outside hosts */}
                <img className="hero-glow" src={hero.imageUrl} alt="" />
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- card images come from several outside hosts */}
              <img className="hero-card" src={hero.imageUrl} alt={hero.name} />
            </>
          )
        )}
      </div>
      <div className="hero-words">{children}</div>
    </div>
  );
}
