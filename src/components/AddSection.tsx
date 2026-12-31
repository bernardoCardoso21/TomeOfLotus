'use client';

import { useRef, useState, useTransition } from 'react';
import { addSectionAction } from '@/app/actions/sections';

export function AddSection({ articleId }: { articleId: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const isSubmitting = useRef(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get('title'));
    if (!title.trim() || isSubmitting.current) return;
    isSubmitting.current = true;
    startTransition(async () => {
      const added = await addSectionAction(articleId, title).catch(() => false);
      isSubmitting.current = false;
      setFailed(!added);
      if (added) setOpen(false);
    });
  }

  if (!open) {
    return (
      <button type="button" className="primary" onClick={() => setOpen(true)}>
        Add section
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="add-section">
      <input
        name="title"
        aria-label="New section title"
        placeholder="Section title, then Enter"
        maxLength={200}
        autoFocus
        readOnly={pending}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
        }}
      />
      {failed && (
        <p role="alert" className="error">
          The section could not be added. Try again.
        </p>
      )}
    </form>
  );
}
