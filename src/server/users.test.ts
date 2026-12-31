import { beforeEach, expect, test } from 'vitest';
import { makeUser, resetDb } from '@/test/db';
import { findUser } from './users';

beforeEach(resetDb);

test('finds a user by username, in any case', async () => {
  const { id } = await makeUser();
  expect(await findUser(id)).toEqual({ id, username: id });
  expect(await findUser(id.toUpperCase())).toEqual({ id, username: id });
});

test.each(['nobody', '', '%'])('"%s" is nobody', async (username) => {
  await makeUser();
  expect(await findUser(username)).toBeNull();
});
