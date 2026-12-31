'use client';

import { useActionState } from 'react';

type State = { value: string; error?: string };

export function SingleFieldForm({
  label,
  type,
  autoComplete,
  button,
  submit,
}: {
  label: string;
  type: 'text' | 'email' | 'password';
  autoComplete: string;
  button: string;
  submit: (value: string) => Promise<string | undefined>;
}) {
  const [state, action, pending] = useActionState(
    async (_: State, form: FormData): Promise<State> => {
      const value = String(form.get('value'));
      return { value, error: await submit(value) };
    },
    { value: '' },
  );

  return (
    <form action={action} className="form">
      <label>
        {label}
        <input
          name="value"
          type={type}
          autoComplete={autoComplete}
          required
          defaultValue={state.value}
        />
      </label>
      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      <button className="primary" disabled={pending}>
        {button}
      </button>
    </form>
  );
}
