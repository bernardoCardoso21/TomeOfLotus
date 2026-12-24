import type { EditorConfig } from './editorConfig';

export interface Stores {
  local: Storage;
  session: Storage;
}

const TOKEN = 'tol-github-token';
const STATE = 'tol-login-state';
const CAN_EDIT = 'tol-can-edit';

export function loginUrl(
  config: EditorConfig,
  returnTo: string,
  stores: Stores,
  random: () => string = () => crypto.randomUUID(),
): string {
  const state = random();
  stores.session.setItem(STATE, state);
  return `${config.authUrl}/login?return_to=${encodeURIComponent(returnTo)}&state=${encodeURIComponent(state)}`;
}

export function finishLogin(
  hash: string,
  stores: Stores,
): { ok: true } | { ok: false; error: string } | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const token = params.get('token');
  const error = params.get('error');
  if (token === null && error === null) return null;
  const expected = stores.session.getItem(STATE);
  stores.session.removeItem(STATE);
  if (!expected || params.get('state') !== expected) {
    return { ok: false, error: 'Sign-in failed: state mismatch. Try again.' };
  }
  if (error !== null) return { ok: false, error: `Sign-in failed: ${error}` };
  stores.local.setItem(TOKEN, token as string);
  stores.session.removeItem(CAN_EDIT);
  return { ok: true };
}

export function getToken(stores: Stores): string | null {
  return stores.local.getItem(TOKEN);
}

export function signOut(stores: Stores): void {
  stores.local.removeItem(TOKEN);
  stores.session.removeItem(STATE);
  stores.session.removeItem(CAN_EDIT);
}

export async function canEdit(
  config: EditorConfig,
  stores: Stores,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<'yes' | 'no' | 'expired' | 'signed-out'> {
  const token = getToken(stores);
  if (!token) return 'signed-out';
  const cached = stores.session.getItem(CAN_EDIT);
  if (cached === 'yes' || cached === 'no') return cached;
  const res = await fetchImpl(`https://api.github.com/repos/${config.repo.owner}/${config.repo.repo}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (res.status === 401) {
    signOut(stores);
    return 'expired';
  }
  const data = (res.ok ? await res.json().catch(() => ({})) : {}) as { permissions?: { push?: boolean } };
  const result = data.permissions?.push === true ? 'yes' : 'no';
  stores.session.setItem(CAN_EDIT, result);
  return result;
}
