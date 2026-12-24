export interface AuthEnv {
  CLIENT_ID: string;
  CLIENT_SECRET: string;
  ALLOWED_ORIGINS: string;
}

interface PackedState {
  s: string;
  r: string;
}

function text(body: string, status: number): Response {
  return new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });
}

function redirect(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location } });
}

function isAllowedReturnTo(value: string, env: AuthEnv): boolean {
  let origin: string;
  try {
    origin = new URL(value).origin;
  } catch {
    return false;
  }
  return env.ALLOWED_ORIGINS.split(',')
    .map((o) => o.trim())
    .includes(origin);
}

function encodeState(state: PackedState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeState(packed: string): PackedState | null {
  try {
    const b64 = packed.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (
      typeof value === 'object' &&
      value !== null &&
      typeof (value as PackedState).s === 'string' &&
      typeof (value as PackedState).r === 'string'
    ) {
      return { s: (value as PackedState).s, r: (value as PackedState).r };
    }
  } catch {
    return null;
  }
  return null;
}

function login(url: URL, env: AuthEnv): Response {
  const returnTo = url.searchParams.get('return_to') ?? '';
  if (!isAllowedReturnTo(returnTo, env)) return text('invalid return_to', 400);
  const state = url.searchParams.get('state') ?? '';
  if (!state) return text('missing state', 400);
  const authorize = new URL('https://github.com/login/oauth/authorize');
  authorize.searchParams.set('client_id', env.CLIENT_ID);
  authorize.searchParams.set('redirect_uri', `${url.origin}/callback`);
  authorize.searchParams.set('state', encodeState({ s: state, r: returnTo }));
  return redirect(authorize.toString());
}

async function callback(url: URL, env: AuthEnv, fetchImpl: typeof fetch): Promise<Response> {
  const state = decodeState(url.searchParams.get('state') ?? '');
  if (!state) return text('invalid state', 400);
  if (!isAllowedReturnTo(state.r, env)) return text('invalid return_to', 400);
  const suffix = `&state=${encodeURIComponent(state.s)}`;

  let data: { access_token?: unknown; error?: unknown; error_description?: unknown } = {};
  let ok = false;
  try {
    const res = await fetchImpl('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: env.CLIENT_ID,
        client_secret: env.CLIENT_SECRET,
        code: url.searchParams.get('code') ?? '',
      }),
    });
    ok = res.status === 200;
    data = await res.json();
  } catch {
    ok = false;
  }

  if (ok && typeof data.access_token === 'string' && data.access_token) {
    return redirect(`${state.r}#token=${encodeURIComponent(data.access_token)}${suffix}`);
  }
  const message =
    (typeof data.error_description === 'string' && data.error_description) ||
    (typeof data.error === 'string' && data.error) ||
    'login failed';
  return redirect(`${state.r}#error=${encodeURIComponent(message)}${suffix}`);
}

export async function handleRequest(
  request: Request,
  env: AuthEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname === '/login') return login(url, env);
  if (request.method === 'GET' && url.pathname === '/callback') return callback(url, env, fetchImpl);
  return text('not found', 404);
}

export default { fetch: (request: Request, env: AuthEnv) => handleRequest(request, env) };
