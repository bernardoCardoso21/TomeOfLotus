'use client';

import { useState } from 'react';
import { rankCards } from '@/lib/card-search';
import { formatNames } from '@/lib/formats';
import type { HeroChoice } from '@/server/cards';
import { CardImage } from './CardImage';

export function HeroPicker({
  heroes,
  format,
  hero,
  onFormat,
  onHero,
}: {
  heroes: HeroChoice[];
  format: string | null;
  hero: HeroChoice | null;
  onFormat: (format: string) => void;
  onHero: (hero: HeroChoice | null) => void;
}) {
  return (
    <>
      <fieldset className="format-choice">
        <legend>Format</legend>
        {formatNames.map((name) => (
          <label key={name}>
            <input
              type="radio"
              name="format-choice"
              checked={format === name}
              onChange={() => onFormat(name)}
            />
            {name}
          </label>
        ))}
      </fieldset>
      {hero ? (
        <div className="chosen-hero">
          <HeroImage id={hero.id} />
          <div>
            <p>{hero.name}</p>
            <button type="button" onClick={() => onHero(null)}>
              Change hero
            </button>
          </div>
        </div>
      ) : (
        format && (
          <HeroGrid
            heroes={heroes.filter((h) => h.formats.includes(format))}
            onHero={onHero}
          />
        )
      )}
    </>
  );
}

function HeroGrid({
  heroes,
  onHero,
}: {
  heroes: HeroChoice[];
  onHero: (hero: HeroChoice) => void;
}) {
  const [query, setQuery] = useState('');
  const shown = rankCards(heroes, query, heroes.length);
  return (
    <>
      <label className="hero-search">
        Find a hero
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {shown.length === 0 && <p className="muted">No hero matches.</p>}
      <ul className="hero-grid">
        {shown.map((hero) => (
          <li key={hero.id}>
            <button type="button" onClick={() => onHero(hero)}>
              <HeroImage id={hero.id} />
              <span>{hero.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The name is beside it, so the picture has no text of its own. */
function HeroImage({ id }: { id: string }) {
  return (
    <CardImage
      cardId={id}
      alt=""
      loading="lazy"
      fallback={<span className="no-image" />}
    />
  );
}
