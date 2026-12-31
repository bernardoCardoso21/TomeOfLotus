'use client';

import { useRouter } from 'next/navigation';
import { useActionState } from 'react';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '@/lib/auth-errors';

type Values = { email: string; username: string; password: string };
type State = { values: Values; error?: string };

const empty: Values = { email: '', username: '', password: '' };

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter();
  const isSignUp = mode === 'sign-up';

  async function submit(_: State, form: FormData): Promise<State> {
    const values = {
      email: String(form.get('email')),
      username: String(form.get('username') ?? ''),
      password: String(form.get('password')),
    };
    const { email, username, password } = values;
    const request = isSignUp
      ? authClient.signUp.email({
          email,
          password,
          username,
          name: username,
        })
      : authClient.signIn.email({ email, password });
    const error = await request.then(
      (result) => result.error,
      () => ({ code: undefined }),
    );
    if (error) return { values, error: authErrorMessage(error.code) };
    router.push('/');
    router.refresh();
    return { values };
  }

  const [state, action, pending] = useActionState(submit, { values: empty });

  return (
    <form action={action} className="form">
      <label>
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values.email}
        />
      </label>
      {isSignUp && (
        <label>
          Username
          <input
            name="username"
            autoComplete="username"
            required
            defaultValue={state.values.username}
          />
        </label>
      )}
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          required
          defaultValue={state.values.password}
        />
      </label>
      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      <button className="primary" disabled={pending}>
        {isSignUp ? 'Sign up' : 'Sign in'}
      </button>
    </form>
  );
}
