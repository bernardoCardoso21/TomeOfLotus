export interface DirFs {
  existsSync(p: string): boolean;
  readdirSync(p: string): string[];
  readFileSync(p: string, encoding: 'utf8'): string;
}

export function readDeckFiles(articleDir: string, fs: DirFs): Record<string, string> {
  const dir = `${articleDir}/decks`;
  if (!fs.existsSync(dir)) return {};
  const files: Record<string, string> = {};
  for (const name of fs.readdirSync(dir).sort()) {
    if (name.endsWith('.txt')) files[name] = fs.readFileSync(`${dir}/${name}`, 'utf8');
  }
  return files;
}

// @types/node is not installed, so fs is typed locally (same as cards.ts).
const loadFs = (): Promise<DirFs> => import(/* @vite-ignore */ 'node:fs' as string);

export async function loadDeckFiles(slug: string): Promise<Record<string, string>> {
  return readDeckFiles(`src/content/articles/${slug}`, await loadFs());
}
