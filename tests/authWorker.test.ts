import { describe, expect, it } from 'vitest';
import { handleRequest, type AuthEnv } from '../auth-worker/index';

const env: AuthEnv = {
  CLIENT_ID: 'cid',
  CLIENT_SECRET: 'sec',
  ALLOWED_ORIGINS: 'https://site.example, http://localhost:4321',
};

const returnTo = 'https://site.example/TomeOfLotus/';

function pack(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unpack(state: string): unknown {
  const b64 = state.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
}

function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return { calls, impl };
}

function get(path: string): Request {
  return new Request(`https://auth.example${path}`);
}

describe('auth worker', () => {
  it('login redirects to GitHub with packed state', async () => {
    const res = await handleRequest(get(`/login?return_to=${encodeURIComponent(returnTo)}&state=abc`), env);
    expect(res.status).toBe(302);
    const location = res.headers.get('Location')!;
    expect(location.startsWith('https://github.com/login/oauth/authorize?client_id=cid')).toBe(true);
    const url = new URL(location);
    expect(url.searchParams.get('redirect_uri')).toBe('https://auth.example/callback');
    expect(unpack(url.searchParams.get('state')!)).toEqual({ s: 'abc', r: returnTo });
  });

  it('login rejects a return_to on another origin', async () => {
    for (const bad of ['https://evil.example/', 'https://site.example.evil.example/', 'not a url']) {
      const res = await handleRequest(get(`/login?return_to=${encodeURIComponent(bad)}&state=abc`), env);
      expect(res.status).toBe(400);
      expect(await res.text()).toBe('invalid return_to');
    }
  });

  it('login rejects missing state', async () => {
    const res = await handleRequest(get(`/login?return_to=${encodeURIComponent(returnTo)}`), env);
    expect(res.status).toBe(400);
    expect(await res.text()).toBe('missing state');
  });

  it('callback exchanges the code and returns the token in the fragment', async () => {
    const { calls, impl } = fakeFetch({ access_token: 'ghu_x' });
    const res = await handleRequest(get(`/callback?code=c1&state=${pack({ s: 'abc', r: returnTo })}`), env, impl);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://github.com/login/oauth/access_token');
    expect(calls[0].init?.method).toBe('POST');
    const headers = new Headers(calls[0].init?.headers);
    expect(headers.get('Accept')).toBe('application/json');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ client_id: 'cid', client_secret: 'sec', code: 'c1' });
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://site.example/TomeOfLotus/#token=ghu_x&state=abc');
  });

  it('callback reports GitHub errors in the fragment', async () => {
    const { impl } = fakeFetch({ error: 'bad_verification_code', error_description: 'The code is incorrect' });
    const res = await handleRequest(get(`/callback?code=c1&state=${pack({ s: 'abc', r: returnTo })}`), env, impl);
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')!.endsWith('#error=The%20code%20is%20incorrect&state=abc')).toBe(true);
  });

  it('callback rejects a tampered state', async () => {
    const { calls, impl } = fakeFetch({ access_token: 'ghu_x' });
    const res = await handleRequest(
      get(`/callback?code=c1&state=${pack({ s: 'abc', r: 'https://evil.example/' })}`),
      env,
      impl,
    );
    expect(res.status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('unknown path is 404', async () => {
    const res = await handleRequest(get('/other'), env);
    expect(res.status).toBe(404);
  });
});
