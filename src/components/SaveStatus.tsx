'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import type { SaveState } from '@/lib/autosave';
import { browserStores } from '@/lib/browser-stores';

const statusText: Record<SaveState, string> = {
  idle: '',
  saving: 'Saving…',
  saved: 'Saved',
  failed: 'Save failed. Retrying…',
  'signed-out': 'You are signed out. Sign in from another tab to save.',
  refused: 'This section is too large to save. Shorten it.',
  conflict: 'Changed in another tab. Copy your text, then reload.',
  deleted:
    'This section was deleted in another tab. Copy your text to keep it.',
};

/** In the root layout, so unsaved text still warns after leaving the article. */
export function SaveStatus() {
  const state = useSyncExternalStore(
    browserStores.subscribe,
    browserStores.state,
    () => 'idle' as const,
  );

  const router = useRouter();
  // The record table comes with the page, so it is behind until this.
  useEffect(
    () => browserStores.subscribeToLists(() => router.refresh()),
    [router],
  );

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const isSafe = browserStores.isSafeToLeave();
      browserStores.flush();
      browserStores.persist();
      if (!isSafe) event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', browserStores.flush);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', browserStores.flush);
    };
  }, []);

  return (
    <p role="status" className="save-status" data-state={state}>
      {statusText[state]}
    </p>
  );
}
