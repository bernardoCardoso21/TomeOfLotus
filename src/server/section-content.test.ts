import { expect, test } from 'vitest';
import { parseContent } from './section-content';

function paragraph(...content: unknown[]) {
  return { id: 'b1', type: 'paragraph', props: {}, content, children: [] };
}
function link(href: string) {
  return {
    type: 'link',
    href,
    content: [{ type: 'text', text: 'here', styles: {} }],
  };
}

test.each([
  'https://fabtcg.com',
  'mailto:a@b.test',
  'ftp://example.com/x',
  'sms:123',
  '/articles/1',
  'fabtcg',
])('keeps blocks with a link to %s', (href) => {
  const blocks = [paragraph(link(href))];
  expect(parseContent(blocks)).toEqual(blocks);
});

test.each([
  'javascript:alert(1)',
  ' JavaScript:alert(1)',
  'java\nscript:alert(1)',
  'data:text/html,x',
  ['javascript:alert(1)'],
])('turns a link to %j into plain text, also in a nested block', (href) => {
  const unsafe = { ...link('x'), href };
  const plain = { type: 'text', text: 'here', styles: {} };
  const nested = { ...paragraph(), children: [paragraph(unsafe)] };
  expect(parseContent([paragraph(unsafe), nested])).toEqual([
    paragraph(plain),
    { ...paragraph(), children: [paragraph(plain)] },
  ]);
});

test('empties a script URL in block properties', () => {
  const image = { ...paragraph(), props: { url: 'javascript:alert(1)' } };
  expect(parseContent([image])).toEqual([
    { ...paragraph(), props: { url: '' } },
  ]);
});

test.each([[{}], ['text'], [null], [[1]], [[null]]])(
  'rejects %j, which is not a list of blocks',
  (input) => {
    expect(parseContent(input)).toBeNull();
  },
);

test('rejects content over 1 MB', () => {
  const text = { type: 'text', text: 'a'.repeat(1024 * 1024), styles: {} };
  expect(parseContent([paragraph(text)])).toBeNull();
});

test('an image block keeps only the address of an uploaded image', () => {
  const own = '/images/0b0e3c9e-5f0a-4a52-9a54-0d6a3f3c1a11';
  const image = (url: string) => ({
    ...paragraph(),
    type: 'image',
    props: { url },
  });
  const nested = (url: string) => ({ ...paragraph(), children: [image(url)] });
  expect(
    parseContent([
      image(own),
      image('https://elsewhere.test/spy.png'),
      image(`//elsewhere.test${own}`),
      nested('https://elsewhere.test/spy.png'),
    ]),
  ).toEqual([image(own), image(''), image(''), nested('')]);
});
