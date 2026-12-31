'use client';

import { useEffect, useState } from 'react';
import { browserStores } from '@/lib/browser-stores';
import { maxTitleLength } from '@/lib/title';
import type { ArticleSettings as Settings } from '@/server/articles';
import { VisibilityOptions } from './VisibilityOptions';

export default function ArticleSettings({
  article,
}: {
  article: Settings & { id: string; settingsUpdatedAt: Date };
}) {
  const [store] = useState(() => browserStores.articleStoreFor(article));
  const [initial] = useState(() => store.settings(article));
  const [title, setTitle] = useState(initial.title);
  const [titleBefore, setTitleBefore] = useState(initial.title);
  const [visibility, setVisibility] = useState(initial.visibility);

  useEffect(() => () => store.flush(), [store]);

  function changeTitle(next: string) {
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

  return (
    <>
      <h1 className="visually-hidden">{title.trim() ? title : titleBefore}</h1>
      <input
        className="article-title"
        aria-label="Article title"
        maxLength={maxTitleLength}
        value={title}
        onFocus={() => setTitleBefore(title)}
        onBlur={leaveTitle}
        onChange={(event) => changeTitle(event.target.value)}
      />
      <label className="article-visibility">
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
    </>
  );
}
