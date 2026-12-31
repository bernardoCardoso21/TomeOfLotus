'use client';

import { useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { authError } from '@/lib/auth-errors';
import { SingleFieldForm } from './SingleFieldForm';

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string>();

  async function submit(email: string) {
    const error = await authError(
      authClient.requestPasswordReset({
        email,
        redirectTo: '/reset-password',
      }),
    );
    if (!error) setSentTo(email);
    return error;
  }

  if (sentTo) {
    return (
      <p role="status">
        Check your email. If {sentTo} has an account, a link to set a new
        password is on its way. If nothing arrives in a few minutes, try again.
      </p>
    );
  }
  return (
    <SingleFieldForm
      label="Email"
      type="email"
      autoComplete="email"
      button="Send reset link"
      submit={submit}
    />
  );
}
