import { describe, expect, it } from 'vitest';
import { readDeckFiles, type DirFs } from '../src/lib/deckFiles';

function fakeFs(files: Record<string, string>): DirFs {
  return {
    existsSync: (p) => Object.keys(files).some((f) => f.startsWith(`${p}/`)),
    readdirSync: (p) =>
      Object.keys(files)
        .filter((f) => f.startsWith(`${p}/`))
        .map((f) => f.slice(p.length + 1)),
    readFileSync: (p) => {
      if (!(p in files)) throw new Error(`missing ${p}`);
      return files[p];
    },
  };
}

const dir = 'src/content/articles/viserai';

describe('deckFiles', () => {
  it('returns {} when decks/ is missing', () => {
    expect(readDeckFiles(dir, fakeFs({ [`${dir}/article.md`]: '' }))).toEqual({});
  });

  it('reads only .txt files keyed by file name', () => {
    const fs = fakeFs({
      [`${dir}/decks/v1.txt`]: 'one',
      [`${dir}/decks/v2.txt`]: 'two',
      [`${dir}/decks/notes.md`]: 'skip',
    });
    expect(readDeckFiles(dir, fs)).toEqual({ 'v1.txt': 'one', 'v2.txt': 'two' });
  });
});
