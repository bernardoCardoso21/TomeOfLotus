'use client';

import { useState, useTransition } from 'react';
import { deleteArticleAction } from '@/app/actions/articles';
import { ConfirmDialog } from './ConfirmDialog';

export function DeleteArticle({ id, title }: { id: string; title: string }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, startDeleting] = useTransition();
  const [failed, setFailed] = useState(false);

  function deleteArticle() {
    setIsConfirming(false);
    setFailed(false);
    startDeleting(async () => {
      const deleted = await deleteArticleAction(id).catch(() => false);
      if (!deleted) setFailed(true);
    });
  }

  return (
    <>
      {failed && (
        <p role="alert" className="error">
          Not deleted. Try again.
        </p>
      )}
      <button
        type="button"
        className="quiet"
        aria-label={`Delete ${title}`}
        disabled={isDeleting}
        onClick={() => setIsConfirming(true)}
      >
        Delete
      </button>
      {isConfirming && (
        <ConfirmDialog
          question={`Delete "${title}" and everything in it?`}
          onConfirm={deleteArticle}
          onCancel={() => setIsConfirming(false)}
        />
      )}
    </>
  );
}
