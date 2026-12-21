// Server-only. The Microsoft 365 connection belongs to exactly one CRM login
// and one company. Never use the site's application-wide sending credentials.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { getVercelOidcToken } from '@vercel/oidc';

export const callback = 'https://rutherford.fr/account/crm/microsoft/callback';
export const stateCookie = '__Host-crm-outlook';
const profileScope = 'https://graph.microsoft.com/User.Read';
const scopes = 'offline_access https://graph.microsoft.com/User.Read https://graph.microsoft.com/Mail.ReadBasic';
const sendScope = 'https://graph.microsoft.com/Mail.Send';
const uuid = z.uuid();
export type Settings = { tenant: string; client: string; key: Buffer };

export function microsoftSettings(env: NodeJS.ProcessEnv = process.env): Settings | null {
  const tenant = env.CRM_M365_TENANT_ID?.trim();
  const client = env.CRM_M365_CLIENT_ID?.trim();
  const key = env.CRM_M365_KEY?.trim();
  if (!tenant || !client || !z.guid().safeParse(tenant).success || !z.guid().safeParse(client).success ||
      client.toLowerCase() === env.MSGRAPH_CLIENT_ID?.trim().toLowerCase() ||
      env.VERCEL_ENV !== 'production' || !key || !/^[0-9a-f]{64}$/i.test(key)) return null;
  return { tenant, client, key: Buffer.from(key, 'hex') };
}

export function microsoftSendEnabled(env: NodeJS.ProcessEnv = process.env) {
  return env.VERCEL_ENV === 'production' && env.CRM_M365_SEND_ENABLED === 'true';
}

function requestedScopes(profileOnly: boolean, canSend: boolean) {
  if (canSend && (profileOnly || !microsoftSendEnabled())) throw Error('Envoi indisponible.');
  return profileOnly ? profileScope : canSend ? scopes + ' ' + sendScope : scopes;
}

export type Binding = { user: string; brand: 'R'; account: string; email: string; canSend?: boolean };
function associated(s: Settings, owner?: Binding) {
  // Keep the original read-only envelopes usable. Changing the DB flag alone
  // cannot upgrade a read-only token or downgrade a sending credential.
  return Buffer.from(JSON.stringify(owner
    ? [owner.canSend === true ? 'refresh:send' : 'refresh', s.tenant, s.client,
      owner.user, owner.brand, owner.account, owner.email.toLowerCase()]
    : ['state', s.tenant, s.client, callback]));
}
export function seal(s: Settings, value: string, owner?: Binding) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', s.key, iv);
  c.setAAD(associated(s, owner));
  const body = Buffer.concat([c.update(value, 'utf8'), c.final()]);
  return 'v1.' + [iv, c.getAuthTag(), body].map(v => v.toString('base64url')).join('.');
}
export function unseal(s: Settings, blob: string, owner?: Binding) {
  if (blob.length > 32000 || !/^v1\.[\w-]{16}\.[\w-]{22}\.[\w-]+$/.test(blob)) throw Error('Invalid envelope');
  const [iv, tag, body] = blob.split('.').slice(1).map(part => Buffer.from(part, 'base64url'));
  const d = createDecipheriv('aes-256-gcm', s.key, iv);
  d.setAAD(associated(s, owner));
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString('utf8');
}
const state = z.strictObject({
  user: uuid, session: uuid, brand: z.literal('R'), at: z.number().int(),
  canSend: z.boolean().default(false),
  profileOnly: z.boolean(), nonce: z.string().regex(/^[\w-]{43}$/), verifier: z.string().regex(/^[\w-]{64}$/),
});
function oauth(s: Settings) {
  return 'https://login.microsoftonline.com/' + s.tenant + '/oauth2/v2.0/';
}
export function beginMicrosoft(s: Settings, user: string, session: string, brand: 'R', profileOnly = false, canSend = false) {
  const nonce = randomBytes(32).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  const payload = state.parse({ user, session, brand, profileOnly, canSend, nonce, verifier, at: Date.now() });
  const url = new URL(oauth(s) + 'authorize');
  url.search = new URLSearchParams({
    client_id: s.client, response_type: 'code', response_mode: 'query',
    redirect_uri: callback, scope: requestedScopes(profileOnly, canSend), prompt: canSend ? 'consent' : 'select_account', state: nonce,
    code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  }).toString();
  return { url: url.href, cookie: seal(s, JSON.stringify(payload)) };
}
export function readMicrosoftState(s: Settings, value: string, params: URLSearchParams, user: string, session: string) {
  const saved = state.parse(JSON.parse(unseal(s, value)));
  const age = Date.now() - saved.at;
  if (params.getAll('state').length !== 1 || saved.nonce !== params.get('state') ||
      age < -30000 || age > 600000 || saved.user !== user || saved.session !== session)
    throw Error('Expired or mismatched OAuth request');
  return { brand: saved.brand, verifier: saved.verifier, profileOnly: saved.profileOnly, canSend: saved.canSend };
}

export class Reconnect extends Error {}
const grant = z.object({
  access_token: z.string().min(1), refresh_token: z.string().min(1).max(23000).optional(),
  token_type: z.string().regex(/^bearer$/i), scope: z.string(),
});
type Exchange = { code: string; verifier: string } | { refresh: string };
export async function exchangeMicrosoft(s: Settings, input: Exchange, signal: AbortSignal, profileOnly = false, canSend = false) {
  const scope = requestedScopes(profileOnly, canSend);
  // Entra trusts only the production workload of rutherford-fr. The federated
  // assertion proves app identity, never user consent or permission to send.
  const assertion = await getVercelOidcToken({ audience: 'api://AzureADTokenExchange', signal });
  if (!assertion) throw Error('Microsoft app identity unavailable');
  const form = new URLSearchParams({
    client_id: s.client,
    client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    client_assertion: assertion,
    scope,
  });
  if ('code' in input) {
    form.set('grant_type', 'authorization_code');
    form.set('redirect_uri', callback);
    form.set('code', input.code);
    form.set('code_verifier', input.verifier);
  } else {
    form.set('grant_type', 'refresh_token');
    form.set('refresh_token', input.refresh);
  }
  const res = await fetch(oauth(s) + 'token', {
    method: 'POST', body: form, signal, cache: 'no-store', redirect: 'error',
  });
  const raw = await res.json();
  if (!res.ok) {
    if (['invalid_grant', 'interaction_required', 'consent_required'].includes(raw?.error))
      throw new Reconnect();
    // Record only the numerical Entra diagnostic. Descriptions may contain
    // account identifiers and must not go into function logs.
    const diagnostic = raw?.error_codes?.[0];
    console.error('CRM Microsoft OAuth', res.status, Number.isSafeInteger(diagnostic) ? diagnostic : 0);
    throw Error('Microsoft authentication unavailable');
  }
  const token = grant.parse(raw);
  const rights = token.scope.toLowerCase().trim().split(/\s+/).map(v => v.replace(/^https:\/\/graph\.microsoft\.com\//, ''));
  // Never rely on a consent screen alone. All requested resource rights must
  // be present and Shared, application-wide or unexpected rights are rejected.
  const required = ['user.read', ...(!profileOnly ? ['mail.readbasic'] : []), ...(canSend ? ['mail.send'] : [])];
  const allowed = [...required, 'openid', 'email', 'profile', ...(!profileOnly ? ['offline_access'] : [])];
  if (required.some(p => !rights.includes(p)) || rights.some(p => !allowed.includes(p))) throw new Reconnect();
  if (profileOnly) {
    return { access: token.access_token, refresh: '' }; // discard any unexpected refresh credential
  }
  const refresh = token.refresh_token || ('refresh' in input ? input.refresh : null);
  if (!refresh) throw new Reconnect();
  return { access: token.access_token, refresh };
}
export async function verifyMicrosoftAccount(access: string, expectedEmail: string, signal: AbortSignal) {
  const res = await fetch('https://graph.microsoft.com/v1.0/me?$select=id,mail,userPrincipalName', {
    headers: { Authorization: 'Bearer ' + access }, cache: 'no-store', redirect: 'error', signal,
  });
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new Reconnect();
    throw Error('Microsoft profile unavailable');
  }
  const me = z.object({
    id: z.guid(), mail: z.string().nullish(), userPrincipalName: z.string(),
  }).parse(await res.json());
  // Match the primary SMTP address, not a display name or an arbitrary alias.
  if ((me.mail || me.userPrincipalName).trim().toLowerCase() !== expectedEmail.toLowerCase()) return null;
  return me.id.toLowerCase();
}
