import { describe, expect, it } from 'vitest';
import { commitChanges, GitHubError, listArticleSlugs, listPaths, type RepoRef } from '../src/lib/githubRepo';

const repo: RepoRef = { owner: 'me', repo: 'tome', branch: 'main' };
const base = 'https://api.github.com/repos/me/tome';

type Reply = { status?: number; body: unknown };
type Route = (call: Call) => Reply;
interface Call {
  method: string;
  path: string;
  headers: Headers;
  body: any;
}

function fakeGitHub(routes: Record<string, Route>) {
  const calls: Call[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    expect(url.startsWith(base)).toBe(true);
    const call: Call = {
      method: init?.method ?? 'GET',
      path: url.slice(base.length),
      headers: new Headers(init?.headers),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(call);
    const route = routes[`${call.method} ${call.path}`];
    if (!route) throw new Error(`unexpected ${call.method} ${call.path}`);
    const { status = 200, body } = route(call);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return { calls, impl, count: (key: string) => calls.filter((c) => `${c.method} ${c.path}` === key).length };
}

function commitRoutes(overrides: Partial<Record<string, Route>> = {}): Record<string, Route> {
  return {
    'GET /git/ref/heads/main': () => ({ body: { object: { sha: 'head1' } } }),
    'GET /git/commits/head1': () => ({ body: { tree: { sha: 'tree1' } } }),
    'GET /git/commits/head2': () => ({ body: { tree: { sha: 'tree2' } } }),
    'POST /git/trees': () => ({ status: 201, body: { sha: 'newtree' } }),
    'POST /git/commits': () => ({ status: 201, body: { sha: 'newcommit' } }),
    'PATCH /git/refs/heads/main': () => ({ body: { object: { sha: 'newcommit' } } }),
    ...overrides,
  } as Record<string, Route>;
}

const changes = [
  { path: 'a/article.md', content: 'x' },
  { path: 'b/old.txt', delete: true as const },
];

describe('commitChanges', () => {
  it('commits additions and deletions in one commit', async () => {
    const gh = fakeGitHub(commitRoutes());
    const result = await commitChanges(repo, 'tok', changes, 'msg', gh.impl);
    expect(result).toEqual({ sha: 'newcommit' });
    const tree = gh.calls.find((c) => c.method === 'POST' && c.path === '/git/trees')!;
    expect(tree.body).toEqual({
      base_tree: 'tree1',
      tree: [
        { path: 'a/article.md', mode: '100644', type: 'blob', content: 'x' },
        { path: 'b/old.txt', mode: '100644', type: 'blob', sha: null },
      ],
    });
    const commit = gh.calls.find((c) => c.method === 'POST' && c.path === '/git/commits')!;
    expect(commit.body).toEqual({ message: 'msg', tree: 'newtree', parents: ['head1'] });
    const patch = gh.calls.find((c) => c.method === 'PATCH')!;
    expect(patch.body).toEqual({ sha: 'newcommit', force: false });
  });

  it('sends the token and API headers', async () => {
    const gh = fakeGitHub(commitRoutes());
    await commitChanges(repo, 'tok', changes, 'msg', gh.impl);
    expect(gh.calls.length).toBe(5);
    for (const call of gh.calls) {
      expect(call.headers.get('Authorization')).toBe('Bearer tok');
      expect(call.headers.get('Accept')).toBe('application/vnd.github+json');
      expect(call.headers.get('X-GitHub-Api-Version')).toBe('2022-11-28');
    }
  });

  it('retries on a moved branch', async () => {
    let refs = 0;
    let patches = 0;
    const gh = fakeGitHub(
      commitRoutes({
        'GET /git/ref/heads/main': () => ({ body: { object: { sha: ++refs === 1 ? 'head1' : 'head2' } } }),
        'PATCH /git/refs/heads/main': () =>
          ++patches === 1
            ? { status: 422, body: { message: 'Update is not a fast forward' } }
            : { body: { object: { sha: 'newcommit' } } },
      }),
    );
    const result = await commitChanges(repo, 'tok', changes, 'msg', gh.impl);
    expect(result).toEqual({ sha: 'newcommit' });
    const commits = gh.calls.filter((c) => c.method === 'POST' && c.path === '/git/commits');
    expect(commits[1].body.parents).toEqual(['head2']);
    const trees = gh.calls.filter((c) => c.method === 'POST' && c.path === '/git/trees');
    expect(trees[1].body.base_tree).toBe('tree2');
    expect(gh.count('PATCH /git/refs/heads/main')).toBe(2);
  });

  it('gives up after three non-fast-forward attempts', async () => {
    const gh = fakeGitHub(
      commitRoutes({
        'PATCH /git/refs/heads/main': () => ({ status: 422, body: { message: 'Update is not a fast forward' } }),
      }),
    );
    const error = await commitChanges(repo, 'tok', changes, 'msg', gh.impl).catch((e) => e);
    expect(error).toBeInstanceOf(GitHubError);
    expect(error.status).toBe(422);
    expect(gh.count('PATCH /git/refs/heads/main')).toBe(3);
  });

  it('throws GitHubError on 401', async () => {
    const gh = fakeGitHub(
      commitRoutes({ 'GET /git/ref/heads/main': () => ({ status: 401, body: { message: 'Bad credentials' } }) }),
    );
    const error = await commitChanges(repo, 'tok', changes, 'msg', gh.impl).catch((e) => e);
    expect(error).toBeInstanceOf(GitHubError);
    expect(error.status).toBe(401);
    expect(error.message).toContain('Bad credentials');
  });

  it('rejects an empty change list', async () => {
    const gh = fakeGitHub(commitRoutes());
    await expect(commitChanges(repo, 'tok', [], 'msg', gh.impl)).rejects.toThrow('nothing to commit');
    expect(gh.calls.length).toBe(0);
  });
});

describe('listPaths', () => {
  it('listPaths filters blobs by prefix', async () => {
    const gh = fakeGitHub({
      'GET /git/trees/main?recursive=1': () => ({
        body: {
          tree: [
            { path: 'src/content/articles/x/decks/v1.txt', type: 'blob' },
            { path: 'src/content/articles/x/article.md', type: 'blob' },
            { path: 'src/content/articles/xy/article.md', type: 'blob' },
            { path: 'src/content/articles/x/decks', type: 'tree' },
          ],
        },
      }),
    });
    const paths = await listPaths(repo, 'tok', 'src/content/articles/x/', gh.impl);
    expect(paths).toEqual(['src/content/articles/x/article.md', 'src/content/articles/x/decks/v1.txt']);
  });
});

describe('listArticleSlugs', () => {
  it('listArticleSlugs returns folders, and [] on 404', async () => {
    const gh = fakeGitHub({
      'GET /contents/src/content/articles?ref=main': () => ({
        body: [
          { name: 'zeta', type: 'dir' },
          { name: 'README.md', type: 'file' },
          { name: 'alpha', type: 'dir' },
        ],
      }),
    });
    expect(await listArticleSlugs(repo, 'tok', gh.impl)).toEqual(['alpha', 'zeta']);

    const missing = fakeGitHub({
      'GET /contents/src/content/articles?ref=main': () => ({ status: 404, body: { message: 'Not Found' } }),
    });
    expect(await listArticleSlugs(repo, 'tok', missing.impl)).toEqual([]);
  });
});
