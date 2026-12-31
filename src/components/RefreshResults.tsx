'use client';

import { useState, useTransition } from 'react';
import { refreshResultsAction } from '@/app/actions/record';

export function RefreshResults({ listId }: { listId: string }) {
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function refreshResults() {
    setFailed(false);
    startTransition(async () => {
      const refreshed = await refreshResultsAction(listId).catch(() => false);
      setFailed(!refreshed);
    });
  }

  return (
    <>
      <button type="button" disabled={pending} onClick={refreshResults}>
        Refresh results
      </button>
      {failed && (
        <p role="alert" className="error">
          The results could not be refreshed. Try again later.
        </p>
      )}
    </>
  );
}
