import { afterEach, expect, test, vi } from 'vitest';
import { formatDate, localDate } from './dates';

afterEach(() => vi.unstubAllEnvs());

test('late in the evening the local date is used, not the UTC date', () => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');
  expect(localDate(new Date('2026-12-31T01:30:00Z'))).toBe('2026-12-30');
});

test.each(['America/Sao_Paulo', 'UTC', 'Asia/Tokyo'])(
  'a date reads the same in %s',
  (zone) => {
    vi.stubEnv('TZ', zone);
    expect(formatDate('2026-12-30')).toBe('30 Dec 2026');
    expect(formatDate('2026-01-05')).toBe('5 Jan 2026');
  },
);
