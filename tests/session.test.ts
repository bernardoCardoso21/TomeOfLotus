import { describe, expect, it, vi } from 'vitest';
import type { EditorConfig } from '../src/lib/editorConfig';
import { REPO } from '../src/lib/editorConfig';
import { canEdit, finishLogin, getToken, loginUrl, signOut, type Stores } from '../src/lib/session';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

const config: EditorConfig = { authUrl: 'https://auth.example', clientId: 'x', repo: REPO };

function stores(): Stores {
  return { local: new MemoryStorage(), session: new MemoryStorage() };
}

function jsonFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

describe('session', () => {
  it('loginUrl stores the state and builds the worker URL', () => {
    const s = stores();
    const url = loginUrl(config, 'https://site.example/TomeOfLotus/', s, () => 's1');
    expect(url).toBe('https://auth.example/login?return_to=https%3A%2F%2Fsite.example%2FTomeOfLotus%2F&state=s1');
    expect(s.session.getItem('tol-login-state')).toBe('s1');
  });

  it('finishLogin stores the token when the state matches', () => {
    const s = stores();
    loginUrl(config, 'https://site.example/', s, () => 's1');
    s.session.setItem('tol-can-edit', 'no');
    expect(finishLogin('#token=abc&state=s1', s)).toEqual({ ok: true });
    expect(getToken(s)).toBe('abc');
    expect(s.session.getItem('tol-login-state')).toBeNull();
    expect(s.session.getItem('tol-can-edit')).toBeNull();
  });

  it('finishLogin rejects a state mismatch', () => {
    const s = stores();
    loginUrl(config, 'https://site.example/', s, () => 's1');
    expect(finishLogin('#token=abc&state=other', s)).toEqual({
      ok: false,
      error: 'Sign-in failed: state mismatch. Try again.',
    });
    expect(getToken(s)).toBeNull();
    expect(s.session.getItem('tol-login-state')).toBeNull();
  });

  it('finishLogin reports worker errors', () => {
    const s = stores();
    loginUrl(config, 'https://site.example/', s, () => 's1');
    expect(finishLogin('#error=access_denied&state=s1', s)).toEqual({
      ok: false,
      error: 'Sign-in failed: access_denied',
    });
    expect(getToken(s)).toBeNull();
  });

  it('finishLogin ignores unrelated hashes', () => {
    const s = stores();
    loginUrl(config, 'https://site.example/', s, () => 's1');
    expect(finishLogin('#entry-2026-12-02', s)).toBeNull();
    expect(s.session.getItem('tol-login-state')).toBe('s1');
  });

  it('signOut removes all keys', () => {
    const s = stores();
    s.local.setItem('tol-github-token', 't');
    s.session.setItem('tol-login-state', 's');
    s.session.setItem('tol-can-edit', 'yes');
    signOut(s);
    expect(s.local.length + s.session.length).toBe(0);
  });

  it('canEdit is signed-out without a token', async () => {
    const f = jsonFetch(200, {});
    expect(await canEdit(config, stores(), f)).toBe('signed-out');
    expect(f).not.toHaveBeenCalled();
  });

  it('canEdit yes when permissions.push', async () => {
    const s = stores();
    s.local.setItem('tol-github-token', 'abc');
    const f = jsonFetch(200, { permissions: { push: true } });
    expect(await canEdit(config, s, f)).toBe('yes');
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.github.com/repos/bernardoCardoso21/TomeOfLotus');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc');
    expect(s.session.getItem('tol-can-edit')).toBe('yes');
    expect(await canEdit(config, s, f)).toBe('yes');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('canEdit no without push', async () => {
    const s = stores();
    s.local.setItem('tol-github-token', 'abc');
    expect(await canEdit(config, s, jsonFetch(200, { permissions: { push: false } }))).toBe('no');
    expect(s.session.getItem('tol-can-edit')).toBe('no');
  });

  it('canEdit expired on 401', async () => {
    const s = stores();
    s.local.setItem('tol-github-token', 'abc');
    expect(await canEdit(config, s, jsonFetch(401, { message: 'Bad credentials' }))).toBe('expired');
    expect(getToken(s)).toBeNull();
  });
});
