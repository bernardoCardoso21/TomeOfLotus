'use client';

import Link from 'next/link';
import { useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { authError } from '@/lib/auth-errors';
import { SingleFieldForm } from './SingleFieldForm';

export function ResetPasswordForm({ token }: { token: string }) {
  const [isDone, setIsDone] = useState(false);

  async function submit(newPassword: string) {
    const error = await authError(
      authClient.resetPassword({ newPassword, token }),
    );
    if (!error) setIsDone(true);
    return error;
  }

  if (isDone) {
    return (
      <p role="status">
        Your password has been changed. <Link href="/">Sign in</Link>
      </p>
    );
  }
  return (
    <>
      <SingleFieldForm
        label="New password"
        type="password"
        autoComplete="new-password"
        button="Reset password"
        submit={submit}
      />
      <p>
        Need a new link? <Link href="/forgot-password">Forgot password</Link>
      </p>
    </>
  );
}
