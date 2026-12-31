'use client';

import { authClient } from '@/lib/auth-client';
import { browserStores } from '@/lib/browser-stores';

export function SignOutButton() {
  async function signOut() {
    const isSaved = await browserStores.settle();
    if (
      !isSaved &&
      !window.confirm(
        'Some changes are not saved. Sign out anyway and lose them?',
      )
    ) {
      return;
    }
    await authClient.signOut();
    browserStores.clear();
    // A full page load, so nothing of this account stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/');
  }

  return (
    <button type="button" onClick={signOut}>
      Sign out
    </button>
  );
}
