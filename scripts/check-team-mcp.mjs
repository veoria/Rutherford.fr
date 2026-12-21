// Real OAuth, MCP SDK, SQL and consent forms on the isolated socket-only test DB.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { issuer, client, callback, teamAuth, privateAuth } from '../lib/mcp/config.ts';
import { browserPage } from '../lib/mcp/browser.ts';
import { secret, tokenRequest, digest } from '../lib/mcp/oauth.ts';
import { serveTeam } from '../lib/mcp/team-server.ts';
import { serve } from '../lib/mcp/server.ts';

assert.match(process.env.PGHOST || '', /^\/tmp\/rutherford-crm-test\.[a-zA-Z0-9]{8}$/);
assert.equal(process.env.PGPORT, '55357');
const sql = (input) =>
  execFileSync(
    'psql',
    [
      '-XqAt',
      '-h',
      process.env.PGHOST,
      '-p',
      '55357',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { env: { PATH: process.env.PATH }, input, encoding: 'utf8' }
  ).trim();
assert.equal(sql('select inet_server_addr() is null'), 't');
assert.equal(sql('select count(*) from public.marketing_test_fixture'), '0');
const actor = randomUUID(),
  sid = randomUUID(),
  factor = randomUUID();
const admin = randomUUID(),
  session = randomUUID(),
  adminFactor = randomUUID();
sql(
  'delete from rutherford_crm.access;' +
    "insert into auth.users(id,email,email_confirmed_at) values ('" +
    admin +
    "','team.owner@rutherford.fr',now());" +
    "insert into auth.sessions values('" +
    session +
    "','" +
    admin +
    "','" +
    adminFactor +
    "','aal2',null,null);" +
    "insert into auth.mfa_factors values('" +
    adminFactor +
    "','" +
    admin +
    "','verified');" +
    "insert into public.profiles values('" +
    admin +
    "','team',true);" +
    "insert into rutherford_crm.access(actor,email,company) select '" +
    admin +
    "','team.owner@rutherford.fr',unnest(array['R','V']);"
);
sql(
  "insert into auth.users(id,email,email_confirmed_at) values ('" +
    actor +
    "','staff@rutherford.fr',now());" +
    "insert into auth.sessions values('" +
    sid +
    "','" +
    actor +
    "','" +
    factor +
    "','aal2',null,null);" +
    "insert into auth.mfa_factors values('" +
    factor +
    "','" +
    actor +
    "','verified');" +
    "insert into public.profiles values('" +
    actor +
    "','team',false);"
);
const json = (args) =>
  "convert_from(decode('" + Buffer.from(JSON.stringify(args)).toString('hex') + "','hex'),'UTF8')::jsonb";
const api = (func, params) =>
  JSON.parse(sql('set role service_role;select public.' + func + '(' + params + ');') || 'null');
const storeFor = (prefix) => async (group, op, args) => {
  assert(['tool', 'access'].includes(group) && /^[a-z_]+$/.test(op));
  return api(prefix + '_mcp_' + group, "'" + op + "'," + json(args));
};
const store = storeFor('team');
const manage = (cmd) =>
  assert.deepEqual(api('admin_crm_team', "'" + admin + "','" + session + "'," + json({ ...cmd, id: actor })), {
    ok: true,
  });
const save = (revision) =>
  manage({
    action: 'save',
    revision,
    email: 'staff@rutherford.fr',
    R: { permissions: ['marketing', 'drafts'], chatgpt: true },
    V: { permissions: ['contacts'], chatgpt: false },
  });
const host = { host: 'rutherford.fr', 'x-forwarded-proto': 'https' };
process.env.RUTHERFORD_MCP_ENABLED = 'true';
process.env.VERCEL_ENV = 'production';
const { resource, scope } = teamAuth;
const verifier = secret(),
  challenge = createHash('sha256').update(verifier).digest('base64url');
const params = {
  client_id: client,
  redirect_uri: callback,
  resource,
  response_type: 'code',
  state: 'test-state',
  scope,
  code_challenge: challenge,
  code_challenge_method: 'S256',
};
const q = new URLSearchParams(params);
const post = (data) => ({ method: 'POST', body: new URLSearchParams(data) });
const page = (cookie = '', data, query = '', origin = issuer) =>
  browserPage(
    new NextRequest(resource + '/authorize' + query, {
      headers: { ...host, origin, cookie },
      ...(data ? post(data) : {}),
    }),
    'oauth',
    async () => ({ ok: true, userId: actor, sessionId: sid, canManage: false }),
    store,
    true
  );
const cookies = (r) =>
  r.cookies
    .getAll()
    .map((c) => c.name + '=' + c.value)
    .join('; ');
const start = async () => {
  const begin = await page('', null, '?' + q);
  assert.equal(begin.status, 303);
  return cookies(begin);
};
assert.equal((await page(await start())).status, 403);
assert.equal(
  (await page('', null, '?' + new URLSearchParams({ ...params, resource: privateAuth.resource }))).status,
  400
);
save(0);
const settings = async () => {
  const response = await browserPage(
    new NextRequest(issuer + '/account/crm/chatgpt', { headers: host }),
    'admin', async () => ({ ok: true, userId: actor, sessionId: sid, canManage: false }), store, true
  );
  assert.equal(response.status, 200);
  return response.text();
};
const disconnected = await settings();
assert.match(disconnected, /Aucune connexion active/);
assert.match(disconnected, /href="https:\/\/chatgpt.com\/plugins\/plugin_asdk_app_/);
assert.doesNotMatch(disconnected, /Déconnecter ChatGPT|name="csrf"|rutherford.fr\/mcp/);
const consent = async () => {
  const cookie = await start();
  const view = await page(cookie);
  assert.equal(view.status, 200);
  const html = await view.text();
  assert.doesNotMatch(html, /chatgpt.com\/plugins/);
  assert(html.includes('brouillons') && !html.includes('VEORIA'));
  const all = cookie + '; ' + cookies(view);
  const data = { csrf: html.match(/name="csrf" value="([a-f0-9]+)"/)?.[1], decision: 'allow' };
  assert(data.csrf);
  assert.equal((await page(all, data, '', 'https://other.invalid')).status, 403);
  return () => page(all, data);
};
const outdated = await consent();
manage({ action: 'disconnect', revision: 1 });
assert.equal((await outdated()).status, 403);
const token = (data) =>
  tokenRequest(
    new Request(resource + '/token', { headers: host, ...post({ client_id: client, resource, ...data }) }),
    store,
    false,
    teamAuth
  );
const issue = async () => {
  const out = await (await consent())();
  assert.equal(out.status, 303);
  const url = new URL(out.headers.get('location'));
  assert.equal(url.origin + url.pathname, callback);
  assert.equal(url.searchParams.get('iss'), teamAuth.issuer);
  const exchange = {
    code: url.searchParams.get('code'),
    grant_type: 'authorization_code',
    code_verifier: verifier,
    redirect_uri: callback,
  };
  assert.equal((await token({ ...exchange, resource: privateAuth.resource })).status, 400);
  const pair = await (await token(exchange)).json();
  assert.equal(pair.scope, scope);
  assert.equal(pair.expires_in, 900);
  return pair;
};
const pair = await issue();
const connected = await settings();
assert.match(connected, /1 connexion active/);
assert.match(connected, /Déconnecter ChatGPT/);
const request = (t, url = resource) => new Request(url, { headers: { ...host, authorization: 'Bearer ' + t } });
const verify = async (t, status) => assert.equal((await serveTeam(request(t), store)).status, status);
await verify(pair.access_token, 405);
assert.equal((await serve(request(pair.access_token, privateAuth.resource), storeFor('admin'))).status, 401);
const c = new Client({ name: 'test-team', version: '1' });
await c.connect(
  new StreamableHTTPClientTransport(new URL(resource), {
    fetch: async (url, init) => {
      const headers = new Headers(init?.headers);
      for (const [k, v] of Object.entries(host)) headers.set(k, v);
      headers.set('authorization', 'Bearer ' + pair.access_token);
      return serveTeam(new Request(url, { ...init, headers }), store);
    },
  })
);
const tools = (await c.listTools()).tools;
assert.deepEqual(tools.map((t) => t.name).sort(), ['create_marketing_draft', 'my_access', 'search_crm']);
assert.deepEqual(
  tools.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name),
  ['create_marketing_draft']
);
const call = (name, args) => c.callTool({ name, arguments: args });
assert.deepEqual((await call('my_access', {})).structuredContent, { companies: { R: ['marketing', 'drafts'] } });
for (const [brand, module] of [
  ['R', 'contacts'],
  ['V', 'contacts'],
  ['V', 'marketing'],
]) {
  assert.equal((await call('search_crm', { brand, module })).isError, true);
}
const draft = {
  brand: 'R',
  title: 'Equipe Test',
  text: 'Texte pour validation',
  channel: 'linkedin',
  language: 'fr',
};
assert.equal((await call('create_marketing_draft', { ...draft, brand: 'V' })).isError, true);
assert.deepEqual((await call('create_marketing_draft', draft)).structuredContent, { ok: true });
const list = (await call('search_crm', { brand: 'R', module: 'marketing', query: draft.title })).structuredContent;
assert.equal(list.total, 1);
assert.equal(list.rows[0].state, 'Brouillon');
assert(!JSON.stringify(list).includes(draft.text));
await c.close();
const rotated = await (await token({ grant_type: 'refresh_token', refresh_token: pair.refresh_token })).json();
await verify(pair.access_token, 401);
await verify(rotated.access_token, 405);
const auth = await store('access', 'authenticate', { digest: digest(rotated.access_token) });
manage({ action: 'revoke', revision: 2 });
assert.equal(await store('tool', 'my_access', { ...auth, digest: digest(rotated.access_token) }), null);
await verify(rotated.access_token, 401);
assert.equal((await token({ grant_type: 'refresh_token', refresh_token: rotated.refresh_token })).status, 400);
assert.equal((await page(await start())).status, 403);
console.log(
  'CRM team MCP: individual consent, scope, PKCE, restricted tools, admin isolation, rotation & revocation OK'
);
