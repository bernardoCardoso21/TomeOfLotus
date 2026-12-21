import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { describe, expect, it } from 'vitest';
import type { Card, CardIndex, Pitch } from '../src/lib/cards';
import { remarkCardMentions } from '../src/lib/remarkCardMentions';

const fileURL = new URL('file:///C:/site/src/content/articles/viserai/article.md');

const known: Record<string, Card> = {
  'card name': { name: 'Card Name', pitch: 'red', types: ['Action'], imageUrl: 'https://img.example/card.png' },
  'other card': { name: 'Other Card', pitch: null, types: ['Action'], imageUrl: 'https://img.example/other.png' },
  'no image': { name: 'No Image', pitch: null, types: ['Action'], imageUrl: null },
  'a & <b>': { name: 'A & <b>', pitch: null, types: ['Action'], imageUrl: null },
};

function stubIndex(calls: [string, Pitch | undefined, string][] = []): CardIndex {
  const findAny = (name: string, pitch: Pitch | undefined, context: string) => {
    calls.push([name, pitch, context]);
    const card = known[name.toLowerCase()];
    if (!card) throw new Error(`${context}: unknown card "${name}"`);
    return card;
  };
  return { find: findAny, findAny, resolveHero: (name, context) => findAny(name, undefined, context) };
}

async function render(md: string, cards: CardIndex = stubIndex()) {
  const processor = await createMarkdownProcessor({ remarkPlugins: [[remarkCardMentions, { cards }]] });
  return (await processor.render(md, { fileURL })).code;
}

describe('remarkCardMentions', () => {
  it('"[[Card Name]]" becomes a card-mention span with the card image', async () => {
    expect(await render('Play [[Card Name]] now.')).toBe(
      '<p>Play <span class="card-mention" tabindex="0">Card Name<img class="card-mention__preview" src="https://img.example/card.png" alt="Card Name" loading="lazy"></span> now.</p>',
    );
  });

  it('"[[Card Name (red)]]" passes pitch red to findAny and shows "Card Name"', async () => {
    const calls: [string, Pitch | undefined, string][] = [];
    const html = await render('[[Card Name (red)]]', stubIndex(calls));
    expect(calls).toEqual([['Card Name', 'red', expect.stringContaining('article.md')]]);
    expect(html).toContain('<span class="card-mention card-mention--red" tabindex="0">Card Name<img');
    expect(html).not.toContain('(red)');
  });

  it('several mentions in one paragraph are all replaced', async () => {
    const html = await render('[[Card Name]] then [[Other Card]] and [[Card Name (red)]].');
    expect(html.match(/class="card-mention[ "]/g)).toHaveLength(3);
    expect(html).not.toContain('[[');
    expect(html).toContain(' then ');
  });

  it('mentions inside inline code are left alone', async () => {
    const html = await render('Write `[[Card Name]]` to mention.\n\n```\n[[Card Name]]\n```');
    expect(html).not.toContain('card-mention');
    expect(html).toContain('<code>[[Card Name]]</code>');
  });

  it('unknown card fails naming the file path and the card', async () => {
    await expect(render('[[Nope]]')).rejects.toThrow(/article\.md.*unknown card "Nope"/);
  });

  it('card with null imageUrl renders no img', async () => {
    expect(await render('[[No Image]]')).toBe('<p><span class="card-mention" tabindex="0">No Image</span></p>');
  });

  it('card names are HTML-escaped', async () => {
    const html = await render('[[A &amp; &lt;b>]]');
    expect(html).toContain('A &#x26; &#x3C;b>');
    expect(html).not.toContain('<b>');
  });
});
