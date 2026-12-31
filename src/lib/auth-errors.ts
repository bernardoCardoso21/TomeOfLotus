const messages: Record<string, string> = {
  USERNAME_IS_ALREADY_TAKEN: 'That username is taken',
  INVALID_EMAIL_OR_PASSWORD: 'Invalid email or password',
  USERNAME_TOO_SHORT: 'Usernames need at least 3 characters',
  USERNAME_TOO_LONG: 'Usernames can have at most 30 characters',
  INVALID_USERNAME: 'Usernames can use letters, numbers, dots and underscores',
  PASSWORD_TOO_SHORT: 'Passwords need at least 8 characters',
  PASSWORD_TOO_LONG: 'Passwords can have at most 128 characters',
  INVALID_TOKEN: 'This link no longer works. Ask for a new one.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    'An account with that email already exists',
};

export function authErrorMessage(code: string | undefined): string {
  return (code && messages[code]) || 'Something went wrong. Try again.';
}

export async function authError(
  request: Promise<{ error: { code?: string } | null }>,
): Promise<string | undefined> {
  const error = await request.then(
    (result) => result.error,
    () => ({ code: undefined }),
  );
  return error ? authErrorMessage(error.code) : undefined;
}
