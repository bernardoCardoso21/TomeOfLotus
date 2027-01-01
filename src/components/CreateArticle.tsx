'use client';

import { startTransition, useActionState, useState } from 'react';
import { createArticleAction } from '@/app/actions/articles';
import { maxTitleLength } from '@/lib/title';
import type { HeroChoice } from '@/server/cards';
import { HeroPicker } from './HeroPicker';
import { VisibilityOptions } from './VisibilityOptions';

export function CreateArticle({ heroes }: { heroes: HeroChoice[] }) {
  const [format, setFormat] = useState<string | null>(null);
  const [picked, setPicked] = useState<HeroChoice | null>(null);
  const [state, action, pending] = useActionState(createArticleAction, {});
  // Kept while not legal, because arrow keys pass through other formats.
  const hero = format && picked?.formats.includes(format) ? picked : null;
  const isAboutThis = state.format === format && state.hero === hero?.id;

  return (
    <>
      <HeroPicker
        heroes={heroes}
        format={format}
        hero={hero}
        onFormat={setFormat}
        onHero={setPicked}
      />
      <form
        className="form create-article"
        hidden={!hero}
        // Not `action`: React would empty the fields after an error.
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          startTransition(() => action(form));
        }}
      >
        <input type="hidden" name="format" value={format ?? ''} />
        <input type="hidden" name="hero" value={hero?.id ?? ''} />
        <label>
          Title
          <input name="title" required maxLength={maxTitleLength} />
        </label>
        <label>
          Visibility
          <select name="visibility" defaultValue="public">
            <VisibilityOptions />
          </select>
        </label>
        <label>
          Fabrary deck URL (optional)
          <input name="url" placeholder="https://fabrary.net/decks/…" />
        </label>
        {state.error && isAboutThis && (
          <p role="alert" className="error">
            {state.error}
          </p>
        )}
        <div className="actions">
          <button className="primary" disabled={pending}>
            Create
          </button>
        </div>
      </form>
    </>
  );
}
