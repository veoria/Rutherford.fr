import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { adminPolicy, sameSiteWrite } from '../lib/admin-policy.ts';
import {
  issuer,
  resource,
  client,
  callback,
  scope,
  issuerInfo,
  resourceInfo,
  metadata,
} from '../lib/mcp/config.ts';
import { browserPage } from '../lib/mcp/browser.ts';
import { secret, tokenRequest, authorization, digest } from '../lib/mcp/oauth.ts';
import { serve } from '../lib/mcp/server.ts';

assert.match(process.env.PGHOST || '', /^\/tmp\/rutherford-mcp-test\.\w{8}$/);
const sql = (input) =>
  execFileSync('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' }).trim();
const actor = randomUUID(),
  sid = randomUUID(),
  factor = randomUUID(),
  partner = randomUUID(),
  other = randomUUID();
const check = { internal: true, team: true, confirmed: true, verifiedFactor: true, admin: true, aal2: true };
assert.equal(adminPolicy(check), 'manage');
for (const field of Object.keys(check)) assert.notEqual(adminPolicy({ ...check, [field]: false }), 'manage');
assert.equal(adminPolicy({ ...check, admin: false }), 'read');
assert.equal(adminPolicy({ ...check, team: false }), 'forbidden');
assert(!sameSiteWrite(new Headers({ host: 'rutherford.fr', origin: 'https://example.org' })));
assert(!sameSiteWrite(new Headers({ host: 'rutherford.fr' })));
assert(!sameSiteWrite(new Headers({ host: 'rutherford.fr', origin: 'null', 'sec-fetch-site': 'same-origin' })));
assert(!sameSiteWrite(new Headers({ host: 'rutherford.fr', origin: issuer, 'sec-fetch-site': 'cross-site' })));
assert(sameSiteWrite(new Headers({ host: 'rutherford.fr', origin: issuer, 'sec-fetch-site': 'same-origin' })));
const host = { host: 'rutherford.fr', 'x-forwarded-proto': 'https' };
const off = () => metadata(new Request(resource, { headers: host }), resourceInfo).status;
delete process.env.RUTHERFORD_MCP_ENABLED;
assert.equal(off(), 404);
process.env.RUTHERFORD_MCP_ENABLED = 'true';
delete process.env.VERCEL_ENV;
assert.equal(off(), 404);
process.env.VERCEL_ENV = 'preview';
assert.equal(off(), 404);
process.env.VERCEL_ENV = 'production';
assert.equal(off(), 200);
assert.equal(metadata(new Request(resource, { headers: { host: host.host } }), resourceInfo).status, 404);
assert.deepEqual(resourceInfo.scopes_supported, ['rutherford.crm.read']);
assert.equal(issuerInfo.issuer, issuer);
assert.equal(resourceInfo.resource, resource);
assert.equal(metadata(new Request(resource, { headers: { ...host, host: 'example.org' } }), resourceInfo).status, 404);
sql(
  "insert into auth.users values ('" +
    actor +
    "','test@rutherford.fr',now(),null,null);" +
    "insert into auth.mfa_factors values('" +
    factor +
    "','" +
    actor +
    "','verified');" +
    "insert into auth.sessions values('" +
    sid +
    "','" +
    actor +
    "','" +
    factor +
    "','aal2',null,null);" +
    "insert into profiles values('" +
    actor +
    "','team',true);" +
    "insert into organizations values('" +
    partner +
    "','Test & Co','reseller','ZZ'),('" +
    other +
    "','Company','client','ZZ');" +
    "insert into reseller_activity(key,ref,country,company,machine,version,validated,snapshot,gid,source) values('cv:7',7,'ZZ','<Test>','B1',0,'2026-03-01','2026-12-01','7','X-Rite');",
);
const second = randomUUID();
sql(`
  insert into auth.users values ('${second}','other@veoria.fr',now(),null,null);
  insert into rutherford_crm.access(actor,email,company) values
    ('${actor}','test@rutherford.fr','R'), ('${actor}','test@rutherford.fr','V');
`);
for (const role of ['anon', 'authenticated']) {
  assert.equal(sql("select has_schema_privilege('" + role + "','rutherford_mcp','usage')"), 'f');
  for (const name of ['tool', 'access'])
    assert.equal(
      sql(
        "select has_function_privilege('" + role + "','public.admin_mcp_" + name + "(text,jsonb)','execute')",
      ),
      'f',
    );
}
sql(
  `update reseller_activity set press='{"model":"Speedmaster","serial":"PRIVATE_SERIAL","units":7}',po='INV-PRIVATE',domain='private.invalid'`,
);
const safe = JSON.parse(sql('set role service_role;select row_to_json(v) from admin_mcp_activity v'));
assert.equal(safe.press.units, 7);
assert.equal(safe.gid, null);
assert(!JSON.stringify(safe).includes('PRIVATE'));
assert(!JSON.stringify(safe).includes('private.invalid'));
assert.equal(sql("select has_table_privilege('authenticated','public.admin_mcp_activity','select')"), 'f');
const webRole = () => sql("set role service_role;select admin_session_role('" + actor + "','" + sid + "')");
assert.equal(webRole(), 'manage');
sql('update profiles set is_admin=false');
assert.equal(webRole(), 'read');
sql("update profiles set is_admin=true, account_type='client'");
assert.equal(webRole(), '');
sql("update profiles set account_type='team'");
const store = async (group, op, args) => {
  assert(['tool', 'access'].includes(group) && /^[a-z_]+$/.test(op));
  const hex = Buffer.from(JSON.stringify(args)).toString('hex');
  return JSON.parse(
    sql(
      'set role service_role; select public.admin_mcp_' +
        group +
        "('" +
        op +
        "',convert_from(decode('" +
        hex +
        "','hex'),'UTF8')::jsonb);",
    ) || 'null',
  );
};
const row = {
  key: 'cv:7',
  ref: 7,
  country: 'ZZ',
  company: '<Test> hidden@private.invalid +33 1 11 22 33 44',
  machine: 'B1',
  version: 0,
  validated: '2026-03-01',
  source: 'X-Rite',
  domain: 'private.invalid',
  gid: 'hidden',
  press: { model: 'Speedmaster', units: 7, serial: 'PRIVATE_SERIAL' },
  org_id: null,
};
const load = async () => ({
  asOf: '2026-12-01',
  partners: [{ id: partner, name: 'Test & Co', country: 'ZZ' }],
  rows: [
    row,
    { ...row, org_id: partner, key: 'deal:12', ref: 12, won: '2026-03-05', po: 'ONE' },
    { ...row, org_id: partner, key: 'deal:13', ref: 13, won: '2026-03-06', po: 'ONE' },
    { ...row, org_id: partner, excluded: true, key: 'cv:14', ref: 14 },
    { ...row, org_id: partner, key: 'ticket:20', validated: null, ticket: '2026-01-11' },
  ],
});
let checkDuringRead = false;
const agentCalls = [];
const agentMcp = async (user, session, brand, agent, deal) => {
  agentCalls.push([user, session, brand, agent, deal]);
  if (checkDuringRead) sql("delete from rutherford_crm.access where company='V'");
  return { asOf: '2026-12-01', brand, agent, total: 3 };
};
const gate = async () => ({ ok: true, userId: actor, sessionId: sid, canManage: true });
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
assert(authorization(q));
for (const k of Object.keys(params))
  assert.equal(authorization(new URLSearchParams({ ...params, [k]: k === 'state' ? '' : 'invalid' })), null);
const dupe = new URLSearchParams(q);
dupe.append('state', 'another');
assert.equal(authorization(dupe), null);
const post = (data) => ({ method: 'POST', body: new URLSearchParams(data) });
const page = (url, cookie = '', data = null, access = gate, origin = issuer) =>
  browserPage(
    new NextRequest(issuer + url, {
      headers: { ...host, origin, cookie },
      ...(data ? post(data) : {}),
    }),
    url.startsWith('/admin') ? 'admin' : 'oauth',
    access,
    store,
  );
const authorize = '/mcp/authorize',
  admin = '/admin/mcp';
const cookies = (r) =>
  r.cookies
    .getAll()
    .map((c) => c.name + '=' + c.value)
    .join('; ');
const csrf = (html) => html.match(/name="csrf" value="([a-f0-9]+)"/)?.[1];
const issue = async () => {
  const begin = await page(authorize + '?' + q);
  assert.equal(begin.status, 303);
  assert.equal(begin.headers.get('referrer-policy'), 'no-referrer');
  const cookie = cookies(begin);
  const consent = await page(authorize, cookie);
  assert.equal(consent.status, 200);
  assert.equal(consent.headers.get('referrer-policy'), 'same-origin');
  const all = cookie + '; ' + cookies(consent);
  const html = await consent.text();
  assert(html.includes('Lecture seule') && html.includes('VEORIA'));
  const data = { csrf: csrf(html), decision: 'allow' };
  assert.equal((await page(authorize, all, { ...data, csrf: 'no' })).status, 403);
  assert.equal((await page(authorize, all, data, gate, 'https://example.org')).status, 403);
  const out = await page(authorize, all, data);
  assert.equal(out.status, 303);
  assert.equal(out.headers.get('referrer-policy'), 'no-referrer');
  const url = new URL(out.headers.get('location'));
  assert.equal(url.origin + url.pathname, callback);
  assert.equal(url.searchParams.get('iss'), issuer);
  assert.equal(url.searchParams.get('state'), params.state);
  return url.searchParams.get('code');
};
const initial = cookies(await page(authorize + '?' + q));
for (const g of [
  { ok: false, reason: 'forbidden' },
  { ...(await gate()), canManage: false },
  { ...(await gate()), userId: other },
])
  assert.equal((await page(authorize, initial, null, async () => g)).status, 403);
assert.match(
  (
    await page(authorize, initial, null, async () => ({ ok: false, reason: 'needs_2fa_challenge' }))
  ).headers.get('location'),
  /verify-2fa/,
);
const addSecond = `insert into rutherford_crm.access(actor,email,company) values ('${second}','other@veoria.fr','R')`;
const removeSecond = `delete from rutherford_crm.access where actor='${second}'`;
const restoreV = `insert into rutherford_crm.access(actor,email,company) values ('${actor}','test@rutherford.fr','V')`;
assert.equal((await page(admin + '?proposal=' + partner)).status, 400);
sql(addSecond);
assert.equal((await page(admin)).status, 403);
sql(removeSecond);
sql("delete from rutherford_crm.access where company='V'");
assert.equal((await page(authorize, initial)).status, 403);
sql(restoreV);
for (const state of [
  "update auth.users set email='different@rutherford.fr'",
  'update profiles set is_admin=false',
  "update profiles set account_type='reseller'",
  "update profiles set account_type='client'",
  "update auth.sessions set aal='aal1'",
  "update auth.mfa_factors set status='unverified'",
  "update auth.users set email='admin@external.invalid'",
  "update auth.users set banned_until=now()+interval '1 hour'",
]) {
  sql(state);
  assert.equal((await page(authorize, initial)).status, 403);
  sql(
    "update profiles set is_admin=true,account_type='team'; update auth.sessions set aal='aal2'; update auth.mfa_factors set status='verified'; update auth.users set email='test@rutherford.fr',banned_until=null;",
  );
}
const token = (data, revoke = false) =>
  tokenRequest(
    new Request(resource + '/token', { headers: host, ...post({ client_id: client, ...data }) }),
    store,
    revoke,
  );
const exchange = (code) => ({
  code,
  grant_type: 'authorization_code',
  code_verifier: verifier,
  redirect_uri: callback,
  resource,
});
const expiredCode = await issue();
sql("update rutherford_mcp.credentials set expires_at=now()-interval '1 second' where kind='code'");
assert.equal((await token(exchange(expiredCode))).status, 400);
const replayCode = await issue();
const originally = await (await token(exchange(replayCode))).json();
assert.equal((await token(exchange(replayCode))).status, 400);
assert.equal(await store('access', 'authenticate', { digest: digest(originally.access_token) }), null);
const code = await issue();
for (const change of [
  { code_verifier: secret() },
  { resource: 'https://other.invalid' },
  { redirect_uri: issuer },
  { scope: 'write' },
])
  assert.equal((await token({ ...exchange(code), ...change })).status, 400);
const pair = await (await token(exchange(code))).json();
assert.equal(pair.expires_in, 900);
assert.equal(pair.scope, 'rutherford.crm.read');
assert(!JSON.stringify(pair).includes(actor) && !JSON.stringify(pair).includes(sid));
assert(!sql('select * from rutherford_mcp.credentials').includes(pair.access_token));
const request = (t = '', origin = issuer) =>
  serve(new Request(resource, { headers: { ...host, origin, authorization: 'Bearer ' + t } }), store, load, agentMcp);
assert.equal((await request()).status, 401);
assert.equal((await request(secret())).status, 401);
assert.equal((await request(pair.access_token, 'https://other.invalid')).status, 403);
sql('update rutherford_mcp.links set hits=60,window_start=now()');
assert.equal((await request(pair.access_token)).status, 429);
sql("update rutherford_mcp.links set window_start=now()-interval '61 seconds'");
assert.equal((await request(pair.access_token)).status, 405);
const connect = async (access) => {
  const c = new Client({ name: 'local-qa', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(resource), {
    fetch: async (url, init) => {
      const h = new Headers(init?.headers);
      h.set('host', 'rutherford.fr');
      h.set('x-forwarded-proto', 'https');
      h.set('authorization', 'Bearer ' + access);
      return serve(new Request(url, { ...init, headers: h }), store, load, agentMcp);
    },
  });
  await c.connect(transport);
  return c;
};
const c = await connect(pair.access_token);
const tools = (await c.listTools()).tools;
assert.deepEqual(tools.map((t) => t.name).sort(), [
  'campaign_drafts', 'list_resellers', 'partner_network', 'reseller_report', 'sales_manager', 'search_activity',
]);
assert(tools.every((t) => t.annotations.readOnlyHint && !t.annotations.destructiveHint));
const call = (name, args) => c.callTool({ name, arguments: args });
assert.equal((await call('list_resellers', {})).structuredContent.total, 1);
const report = (await call('reseller_report', { year: 2026 })).structuredContent.results[0];
assert.deepEqual([report.validations, report.orders, report.converted, report.support], [2, 1, 2, 1]);
const found = (await call('search_activity', { xriteOnly: true })).structuredContent;
assert.equal(found.total, 1);
assert(!/PRIVATE_SERIAL|private\.invalid|hidden|33 1 11/.test(JSON.stringify(found)));
assert.equal((await call('search_activity', { query: 'hidden' })).structuredContent.total, 0);
assert.equal((await call('search_activity', { actor })).isError, true);
assert.equal((await call('search_activity', { query: 'PRIVATE_SERIAL' })).structuredContent.total, 0);
for (const args of [
  {}, { brand: 'A' }, { brand: 'R', deal: -1 }, { brand: 'R', deal: 1.5 },
  { brand: 'V', actor }, { brand: 'V', sid }, { brand: 'R', agent: 'sales' },
]) assert.equal((await call('sales_manager', args)).isError, true);
assert.equal(agentCalls.length, 0);
for (const [name, agent, brand, deal] of [
  ['sales_manager', 'sales', 'R', 12],
  ['partner_network', 'network', 'V', undefined],
  ['campaign_drafts', 'campaigns', 'V', 16],
]) {
  const result = await call(name, { brand, deal });
  assert.equal(result.structuredContent?.agent, agent);
  assert.equal(result.structuredContent?.brand, brand);
  assert.deepEqual(agentCalls.at(-1), [actor, sid, brand, agent, deal]);
  assert(!JSON.stringify(result).includes(actor) && !JSON.stringify(result).includes(sid));
  assert.equal(sql(`select metadata->>'brand' from admin_audit_log where action='mcp.${name}'`), brand);
}
const grant = await store('access','authenticate',{digest: digest(pair.access_token)});
for (const op of ['prepare_assignment','approve','send','update']) {
  assert.equal(await store('tool', op, { ...grant, digest: digest(pair.access_token) }), null);
}
assert.equal(await store('tool','list_resellers',{...grant, sid: other, digest: digest(pair.access_token)}), null);
assert.equal(sql('select (org_id is null) from reseller_activity'), 't');
checkDuringRead = true;
const blocked = await call('sales_manager', { brand: 'R' });
assert.equal(blocked.isError, true);
assert(!JSON.stringify(blocked).includes('2026-12-01'));
checkDuringRead = false;
sql(restoreV);
await c.close();
const refresh = { grant_type: 'refresh_token', refresh_token: pair.refresh_token };
const renewed = await (await token(refresh)).json();
assert.equal((await request(pair.access_token)).status, 401);
assert.equal((await request(renewed.access_token)).status, 405);
assert.equal((await token(refresh)).status, 400);
assert.equal((await request(renewed.access_token)).status, 401);
const pair2 = await (await token(exchange(await issue()))).json();
assert.equal((await token({ token: pair2.refresh_token }, true)).status, 200);
assert.equal((await request(pair2.access_token)).status, 401);
const pair3 = await (await token(exchange(await issue()))).json();
sql('update profiles set is_admin=false');
assert.equal((await request(pair3.access_token)).status, 401);
sql('update profiles set is_admin=true');
const pair4 = await (await token(exchange(await issue()))).json();
const accessPage = await page(admin);
assert.equal(
  (await page(admin, cookies(accessPage), { decision: 'disconnect', csrf: csrf(await accessPage.text()) }))
    .status,
  303,
);
assert.equal((await request(pair4.access_token)).status, 401);
const withoutAccess = await (await token(exchange(await issue()))).json();
sql(addSecond);
assert.equal((await request(withoutAccess.access_token)).status, 401);
sql(removeSecond);
const pair5 = await (await token(exchange(await issue()))).json();
sql('delete from auth.sessions');
assert.equal(webRole(), '');
assert.equal((await request(pair5.access_token)).status, 401);
console.log(
  'PASS · local PostgreSQL, OAuth, MCP SDK, roles, MFA, sole dual-company access, six read-only tools, revocation and session termination',
);
