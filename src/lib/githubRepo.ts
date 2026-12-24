export interface RepoRef {
  owner: string;
  repo: string;
  branch: string;
}

export type FileChange = { path: string; content: string } | { path: string; delete: true };

export class GitHubError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
  }
}

const MAX_ATTEMPTS = 3;

async function request<T>(
  repo: RepoRef,
  token: string,
  method: string,
  path: string,
  fetchImpl: typeof fetch,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetchImpl(`https://api.github.com/repos/${repo.owner}/${repo.repo}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new GitHubError(res.status, `GitHub ${res.status}: ${data.message ?? res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function commitChanges(
  repo: RepoRef,
  token: string,
  changes: FileChange[],
  message: string,
  fetchImpl?: typeof fetch,
): Promise<{ sha: string }> {
  if (changes.length === 0) throw new Error('nothing to commit');
  const f = fetchImpl ?? globalThis.fetch;
  const tree = changes.map((c) =>
    'delete' in c
      ? { path: c.path, mode: '100644', type: 'blob', sha: null }
      : { path: c.path, mode: '100644', type: 'blob', content: c.content },
  );
  let lastError: GitHubError | undefined;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const ref = await request<{ object: { sha: string } }>(repo, token, 'GET', `/git/ref/heads/${repo.branch}`, f);
    const head = ref.object.sha;
    const headCommit = await request<{ tree: { sha: string } }>(repo, token, 'GET', `/git/commits/${head}`, f);
    const newTree = await request<{ sha: string }>(repo, token, 'POST', '/git/trees', f, {
      base_tree: headCommit.tree.sha,
      tree,
    });
    const commit = await request<{ sha: string }>(repo, token, 'POST', '/git/commits', f, {
      message,
      tree: newTree.sha,
      parents: [head],
    });
    try {
      await request(repo, token, 'PATCH', `/git/refs/heads/${repo.branch}`, f, { sha: commit.sha, force: false });
      return { sha: commit.sha };
    } catch (error) {
      if (!(error instanceof GitHubError) || error.status !== 422) throw error;
      lastError = error;
    }
  }
  throw lastError!;
}

export async function listPaths(
  repo: RepoRef,
  token: string,
  prefix: string,
  fetchImpl?: typeof fetch,
): Promise<string[]> {
  const data = await request<{ tree: { path: string; type: string }[] }>(
    repo,
    token,
    'GET',
    `/git/trees/${repo.branch}?recursive=1`,
    fetchImpl ?? globalThis.fetch,
  );
  return data.tree
    .filter((e) => e.type === 'blob' && e.path.startsWith(prefix))
    .map((e) => e.path)
    .sort();
}

export async function listArticleSlugs(repo: RepoRef, token: string, fetchImpl?: typeof fetch): Promise<string[]> {
  try {
    const entries = await request<{ name: string; type: string }[]>(
      repo,
      token,
      'GET',
      `/contents/src/content/articles?ref=${encodeURIComponent(repo.branch)}`,
      fetchImpl ?? globalThis.fetch,
    );
    return entries
      .filter((e) => e.type === 'dir')
      .map((e) => e.name)
      .sort();
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return [];
    throw error;
  }
}
