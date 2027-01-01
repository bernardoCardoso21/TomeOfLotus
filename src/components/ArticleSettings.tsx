'use client';

import { useEffect, useState } from 'react';
import { browserStores } from '@/lib/browser-stores';
import { maxTitleLength, titleSize } from '@/lib/title';
import type { ArticleSettings as Settings } from '@/server/articles';
import { VisibilityOptions } from './VisibilityOptions';

export default function ArticleSettings({
  article,
}: {
  article: Settings & {
    id: string;
    settingsUpdatedAt: Date;
    hero: { hasBack: boolean };
  };
}) {
  const [store] = useState(() => browserStores.articleStoreFor(article));
  const [initial] = useState(() => store.settings(article));
  const [title, setTitle] = useState(initial.title);
  const [titleBefore, setTitleBefore] = useState(initial.title);
  const [visibility, setVisibility] = useState(initial.visibility);
  const [heroSide, setHeroSide] = useState(initial.heroSide);

  useEffect(() => () => store.flush(), [store]);

  function changeTitle(typed: string) {
    // A field of several lines, so that a long title wraps; the title is one line.
    const next = typed.replace(/\s*[\r\n]+\s*/g, ' ');
    setTitle(next);
    // Also when it is empty, or the last letter deleted would still be saved.
    store.change({ title: next.trim() ? next : titleBefore });
  }

  function leaveTitle() {
    if (!title.trim()) changeTitle(titleBefore);
    store.flush();
  }

  function changeVisibility(next: Settings['visibility']) {
    setVisibility(next);
    store.change({ visibility: next });
    store.flush();
  }

  function changeHeroSide(next: Settings['heroSide']) {
    setHeroSide(next);
    store.change({ heroSide: next });
    store.flush();
  }

  return (
    <>
      <h1 className="visually-hidden">{title.trim() ? title : titleBefore}</h1>
      <textarea
        className="article-title"
        data-size={titleSize(title)}
        rows={1}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          event.currentTarget.blur();
        }}
        aria-label="Article title"
        maxLength={maxTitleLength}
        value={title}
        onFocus={() => setTitleBefore(title)}
        onBlur={leaveTitle}
        onChange={(event) => changeTitle(event.target.value)}
      />
      <div className="article-choices">
        <label className="article-choice">
          Visibility
          <select
            value={visibility}
            onChange={(event) =>
              changeVisibility(event.target.value as Settings['visibility'])
            }
          >
            <VisibilityOptions />
          </select>
        </label>
        {article.hero.hasBack && (
          <label className="article-choice">
            Hero side
            <select
              value={heroSide}
              onChange={(event) =>
                changeHeroSide(event.target.value as Settings['heroSide'])
              }
            >
              <option value="front">Front</option>
              <option value="back">Back</option>
            </select>
          </label>
        )}
      </div>
    </>
  );
}
