'use client';

import { useState, useTransition } from 'react';

export function FriendAction({
  label,
  name = label,
  action,
}: {
  label: string;
  /** What assistive technology reads, where the label alone is not enough. */
  name?: string;
  action: () => Promise<boolean>;
}) {
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function run() {
    setFailed(false);
    startTransition(async () => {
      const done = await action().catch(() => false);
      setFailed(!done);
    });
  }

  return (
    <>
      <button type="button" aria-label={name} disabled={pending} onClick={run}>
        {label}
      </button>
      {failed && (
        <p role="alert" className="error">
          That did not work. Try again.
        </p>
      )}
    </>
  );
}
