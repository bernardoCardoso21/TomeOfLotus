'use client';

import { useActionState, useState } from 'react';
import { createArticleAction } from '@/app/actions/articles';
import { maxTitleLength } from '@/lib/title';
import { VisibilityOptions } from './VisibilityOptions';

export function CreateArticle() {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="primary" onClick={() => setOpen(true)}>
        Create article
      </button>
    );
  }
  return <CreateArticleForm onCancel={() => setOpen(false)} />;
}

function CreateArticleForm({ onCancel }: { onCancel: () => void }) {
  const [state, action, pending] = useActionState(createArticleAction, {
    url: '',
    title: '',
    visibility: 'public',
  });
  return (
    <form action={action} className="form create-article">
      <label>
        Fabrary deck URL
        <input
          name="url"
          required
          autoFocus
          placeholder="https://fabrary.net/decks/…"
          defaultValue={state.url}
        />
      </label>
      <label>
        Title
        <input
          name="title"
          required
          maxLength={maxTitleLength}
          defaultValue={state.title}
        />
      </label>
      <label>
        Visibility
        {/* React resets forms after an action; the key makes the select keep its choice. */}
        <select
          key={state.visibility}
          name="visibility"
          defaultValue={state.visibility}
        >
          <VisibilityOptions />
        </select>
      </label>
      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      <div className="actions">
        <button className="primary" disabled={pending}>
          Create
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
