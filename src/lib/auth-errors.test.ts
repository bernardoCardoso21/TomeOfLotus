import { expect, test } from 'vitest';
import { authError, authErrorMessage } from './auth-errors';

test.each([
  ['USERNAME_IS_ALREADY_TAKEN', 'That username is taken'],
  ['INVALID_EMAIL_OR_PASSWORD', 'Invalid email or password'],
  ['USERNAME_TOO_SHORT', 'Usernames need at least 3 characters'],
  ['USERNAME_TOO_LONG', 'Usernames can have at most 30 characters'],
  [
    'INVALID_USERNAME',
    'Usernames can use letters, numbers, dots and underscores',
  ],
  ['PASSWORD_TOO_SHORT', 'Passwords need at least 8 characters'],
  [
    'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
    'An account with that email already exists',
  ],
  ['PASSWORD_TOO_LONG', 'Passwords can have at most 128 characters'],
  ['INVALID_TOKEN', 'This link no longer works. Ask for a new one.'],
  ['SOMETHING_NEW', 'Something went wrong. Try again.'],
  [undefined, 'Something went wrong. Try again.'],
])('%s is shown as "%s"', (code, message) => {
  expect(authErrorMessage(code)).toBe(message);
});

test('a request that works has no error', async () => {
  expect(await authError(Promise.resolve({ error: null }))).toBeUndefined();
});

test('a refused request gives its message', async () => {
  const refused = Promise.resolve({
    error: { code: 'USERNAME_IS_ALREADY_TAKEN' },
  });
  expect(await authError(refused)).toBe('That username is taken');
});

test('a lost connection is an error too', async () => {
  const lost = Promise.reject(new TypeError('Failed to fetch'));
  expect(await authError(lost)).toBe('Something went wrong. Try again.');
});
