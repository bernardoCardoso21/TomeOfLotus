'use client';

import { useEffect, useState, useTransition } from 'react';
import { deleteSectionAction } from '@/app/actions/sections';
import { browserStores } from '@/lib/browser-stores';
import type { SectionStore } from '@/lib/section-store';
import { uploadImage } from '@/lib/upload-image';
import type { SectionView } from '@/server/sections';
import { AddSection } from './AddSection';
import { ConfirmDialog } from './ConfirmDialog';
import SectionEditor from './SectionEditor';
import { SectionFrame } from './SectionFrame';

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
        <EditableSection key={store.key} articleId={articleId} store={store} />
      ))}
      <AddSection articleId={articleId} />
    </>
  );
}

function EditableSection({
  articleId,
  store,
}: {
  articleId: string;
  store: SectionStore;
}) {
  const [initial] = useState(() => store.section());
  const [title, setTitle] = useState(initial.title);
  const [titleBefore, setTitleBefore] = useState(initial.title);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, startDeleting] = useTransition();
  const [deleteFailed, setDeleteFailed] = useState(false);

  useEffect(() => () => store.flush(), [store]);

  function changeTitle(next: string) {
    setTitle(next);
    // Also when it is empty, or the last letter deleted would still be saved.
    store.change({ title: next.trim() ? next : titleBefore });
  }

  function leaveTitle() {
    if (!title.trim()) changeTitle(titleBefore);
  }

  function deleteSection() {
    setIsConfirming(false);
    setDeleteFailed(false);
    startDeleting(async () => {
      const deleted = await deleteSectionAction(initial.id).catch(() => false);
      if (deleted) browserStores.remove(initial.id);
      else setDeleteFailed(true);
    });
  }

  const name = title.trim() ? title : titleBefore;
  return (
    <>
      <SectionFrame
        name={name}
        createdOn={initial.createdOn}
        onBlur={() => store.flush()}
        title={
          <>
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
          </>
        }
        actions={
          <button
            type="button"
            className="quiet"
            disabled={isDeleting}
            onClick={() => setIsConfirming(true)}
          >
            Delete section
          </button>
        }
      >
        <SectionEditor
          initialContent={initial.content}
          onChange={(content) => store.change({ content })}
          upload={(file) => browserStores.track(uploadImage(articleId, file))}
        />
      </SectionFrame>
      {deleteFailed && (
        <p role="alert" className="error">
          The section could not be deleted. Try again.
        </p>
      )}
      {isConfirming && (
        <ConfirmDialog
          question={`Delete "${name}" and everything in it?`}
          onConfirm={deleteSection}
          onCancel={() => setIsConfirming(false)}
        />
      )}
    </>
  );
}
