import { expect, test } from 'vitest';
import { ownImageUrl } from './own-image-url';

const origin = 'http://localhost:3000';
const path = '/images/0b0e3c9e-5f0a-4a52-9a54-0d6a3f3c1a11';

test.each([path, `${origin}${path}`])('keeps an uploaded image: %s', (url) => {
  expect(ownImageUrl(url, origin)).toBe(path);
});

test.each([
  `https://elsewhere.test${path}`,
  '/images/not-a-uuid',
  '/other.png',
  'data:image/png;base64,AAAA',
  '',
  undefined,
])('gives null for %s', (url) => {
  expect(ownImageUrl(url, origin)).toBeNull();
});
