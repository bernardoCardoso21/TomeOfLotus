import { expect, test } from 'vitest';
import { authErrorMessage } from './auth-errors';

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
  ['SOMETHING_NEW', 'Something went wrong. Try again.'],
  [undefined, 'Something went wrong. Try again.'],
])('%s is shown as "%s"', (code, message) => {
  expect(authErrorMessage(code)).toBe(message);
});
