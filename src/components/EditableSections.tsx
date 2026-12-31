'use client';

import { useEffect, useState } from 'react';
import { browserStores } from '@/lib/browser-stores';
import type { SectionStore } from '@/lib/section-store';
import type { SectionView } from '@/server/sections';
import { AddSection } from './AddSection';
import { SectionDate } from './SectionDate';
import SectionEditor from './SectionEditor';

export default function EditableSections({
  articleId,
  sections,
}: {
  articleId: string;
  sections: SectionView[];
}) {
  return (
    <>
      {sections.map(browserStores.storeFor).map((store) => (
        <EditableSection key={store.key} store={store} />
      ))}
      <AddSection articleId={articleId} />
    </>
  );
}

function EditableSection({ store }: { store: SectionStore }) {
  const [initial] = useState(() => store.section());
  const [title, setTitle] = useState(initial.title);
  const [titleBefore, setTitleBefore] = useState(initial.title);

  useEffect(() => () => store.flush(), [store]);

  function changeTitle(next: string) {
    setTitle(next);
    if (next.trim()) store.change({ title: next });
  }

  function leaveTitle() {
    if (!title.trim()) changeTitle(titleBefore);
  }

  const name = title.trim() ? title : titleBefore;
  return (
    <section aria-label={name} className="section" onBlur={() => store.flush()}>
      <header>
        <h2 className="visually-hidden">{name}</h2>
        <input
          className="section-title"
          aria-label="Section title"
          maxLength={200}
          value={title}
          onFocus={() => setTitleBefore(title)}
          onBlur={leaveTitle}
          onChange={(event) => changeTitle(event.target.value)}
        />
        <SectionDate date={initial.createdOn} />
      </header>
      <SectionEditor
        initialContent={initial.content}
        onChange={(content) => store.change({ content })}
      />
    </section>
  );
}
