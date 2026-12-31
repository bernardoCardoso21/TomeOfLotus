import { expect, test } from 'vitest';
import { imageType } from './image-type';

const latin1 = (text: string) => Buffer.from(text, 'latin1');

test.each([
  ['image/png', '\x89PNG\r\n\x1a\n...'],
  ['image/jpeg', '\xff\xd8\xff\xe0...'],
  ['image/gif', 'GIF87a...'],
  ['image/gif', 'GIF89a...'],
  ['image/webp', 'RIFF\x10\x00\x00\x00WEBPVP8 '],
])('recognises %s by its first bytes', (type, bytes) => {
  expect(imageType(latin1(bytes))).toBe(type);
});

test.each([
  ['an SVG', '<svg xmlns="http://www.w3.org/2000/svg"></svg>'],
  ['HTML', '<!doctype html><script>alert(1)</script>'],
  ['an empty file', ''],
  ['a RIFF file that is not WebP', 'RIFF\x10\x00\x00\x00WAVEfmt '],
])('gives null for %s', (_, bytes) => {
  expect(imageType(latin1(bytes))).toBeNull();
});
