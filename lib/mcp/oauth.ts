import { createHash, randomBytes } from 'node:crypto';
import { accepts, client, callback, empty, json, privateAuth } from './config';
import type { Actor, Store } from './store';

export const secret = () => randomBytes(32).toString('base64url');
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const fixed = (s: URLSearchParams, name: string, value: string) => s.get(name) === value;
const single = (s: URLSearchParams) => Array.from(s.keys()).every((k) => s.getAll(k).length === 1);
const validScope = (s: URLSearchParams, scope: string) => !s.has('scope') || fixed(s, 'scope', scope);

export function authorization(s: URLSearchParams, { resource, scope } = privateAuth) {
  const state = s.get('state');
  const challenge = s.get('code_challenge');
  if (
    !single(s) ||
    !fixed(s, 'client_id', client) ||
    !fixed(s, 'redirect_uri', callback) ||
    !fixed(s, 'response_type', 'code') ||
    !fixed(s, 'resource', resource) ||
    !validScope(s, scope) ||
    !fixed(s, 'code_challenge_method', 'S256') ||
    !challenge ||
    !tokenPattern.test(challenge) ||
    !state ||
    !/^[\x21-\x7e]{1,1024}$/.test(state) ||
    s.has('request') ||
    s.has('request_uri') ||
    s.has('client_secret') ||
    (s.has('response_mode') && !fixed(s, 'response_mode', 'query'))
  )
    return null;
  return { state, challenge };
}

export async function decide(
  store: Store,
  actor: Actor & { revision?: number },
  oauth: { state: string; challenge: string },
  approve: boolean,
  { issuer } = privateAuth
) {
  const url = new URL(callback);
  url.searchParams.set('iss', issuer);
  url.searchParams.set('state', oauth.state);
  if (!approve) {
    url.searchParams.set('error', 'access_denied');
  } else {
    const code = secret();
    const result = await store('access', 'issue', {
      ...actor,
      challenge: oauth.challenge,
      digest: digest(code),
    });
    if (!result?.actor || result.actor !== actor.actor) return null;
    url.searchParams.set('code', code);
  }
  return url;
}

export async function form(req: Request) {
  if (
    req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded' ||
    Number(req.headers.get('content-length')) > 8192 ||
    !req.body
  )
    return null;
  const reader = req.body.getReader();
  const segments: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) {
      await reader.cancel();
      return null;
    }
    segments.push(value);
  }
  const params = new URLSearchParams(Buffer.concat(segments).toString('utf8'));
  return single(params) ? params : null;
}

export async function tokenRequest(req: Request, store: Store, revoke = false, { scope, resource } = privateAuth) {
  if (!accepts(req)) return empty(404);
  const origin = req.headers.get('origin');
  if (origin && origin !== 'https://chatgpt.com') return empty(403);
  if (new URL(req.url).search || req.headers.has('authorization')) return json({ error: 'invalid_request' }, 400);
  try {
    const s = await form(req);
    if (!s || !fixed(s, 'client_id', client) || s.has('client_secret') || s.has('client_assertion'))
      return json({ error: 'invalid_client' }, 400);
    if (revoke) {
      const t = s.get('token') || '';
      if (tokenPattern.test(t)) await store('access', 'revoke', { digest: digest(t) });
      return empty(200);
    }
    const refresh = fixed(s, 'grant_type', 'refresh_token');
    if (!refresh && !fixed(s, 'grant_type', 'authorization_code'))
      return json({ error: 'unsupported_grant_type' }, 400);
    if (!validScope(s, scope)) return json({ error: 'invalid_scope' }, 400);
    if ((!refresh || s.has('resource')) && !fixed(s, 'resource', resource))
      return json({ error: 'invalid_target' }, 400);
    const credential = s.get(refresh ? 'refresh_token' : 'code') || '';
    const verifier = s.get('code_verifier') || '';
    if (
      !tokenPattern.test(credential) ||
      (!refresh && (!fixed(s, 'redirect_uri', callback) || !/^[a-zA-Z0-9._~-]{43,128}$/.test(verifier)))
    )
      return json({ error: 'invalid_grant' }, 400);
    const access = secret(),
      next = secret();
    const result = await store('access', refresh ? 'refresh' : 'code', {
      digest: digest(credential),
      access: digest(access),
      refresh: digest(next),
      challenge: refresh ? null : createHash('sha256').update(verifier).digest('base64url'),
    });
    if (!result?.actor || typeof result.ttl !== 'number' || result.ttl < 1)
      return json({ error: 'invalid_grant' }, 400);
    return json({
      access_token: access,
      token_type: 'Bearer',
      scope,
      expires_in: result.ttl,
      refresh_token: next,
    });
  } catch {
    return json({ error: 'temporarily_unavailable' }, 503);
  }
}
