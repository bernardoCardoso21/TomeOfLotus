import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { localStorage, type Storage } from './storage';

let directory: string;
let storage: Storage;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'tol-storage-'));
  storage = localStorage(path.join(directory, 'uploads'));
});
afterEach(() => rm(directory, { recursive: true }));

test('returns what was put, until it is deleted', async () => {
  const key = randomUUID();
  await storage.put(key, Buffer.from('bytes'));
  expect(Buffer.from((await storage.get(key))!).toString()).toBe('bytes');
  await storage.delete(key);
  expect(await storage.get(key)).toBeNull();
});

test('gives null for an unknown key, and deleting it is no error', async () => {
  expect(await storage.get(randomUUID())).toBeNull();
  await storage.delete(randomUUID());
});

test.each(['../secret', 'a/b', '', 'C:\\secret'])(
  'refuses the key %j, which could leave the directory',
  async (key) => {
    await expect(storage.put(key, Buffer.from('x'))).rejects.toThrow();
    await expect(storage.get(key)).rejects.toThrow();
    await expect(storage.delete(key)).rejects.toThrow();
  },
);
