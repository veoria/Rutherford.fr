// Exercise the real Next handler against the socket-only PostgreSQL test DB.
// No browser cookies, deployment credentials, provider requests or live sessions.
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
assert.match(process.env.PGHOST || '', /^\/tmp\/rutherford-crm-test\.[a-zA-Z0-9]{8}$/);
function sql(s) {
  return execFileSync('psql', ['-XAtq', '-v', 'ON_ERROR_STOP=1'], { input: s, encoding: 'utf8' }).trim();
}
const actor = crypto.randomUUID(),
  session = crypto.randomUUID(),
  factor = crypto.randomUUID();
assert.equal(sql('select count(*) from public.marketing_test_fixture'), '0');
sql('delete from rutherford_crm.access;');
sql(
  "insert into auth.users(id,email,email_confirmed_at) values ('" +
    actor +
    "','test@rutherford.fr',now());" +
    "insert into auth.sessions values('" +
    session +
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
    "','team',true);" +
    "insert into rutherford_crm.access(actor,email,company) select '" +
    actor +
    "','test@rutherford.fr',unnest(array['R','V']);"
);
const bundle = await build({
  entryPoints: ['app/admin/crm/marketing/route.ts'],
  platform: 'node',
  bundle: true,
  write: false,
  format: 'cjs',
  plugins: [
    {
      name: 'fixture',
      setup(b) {
        b.onResolve({ filter: /^(?:@\/lib\/admin-access|@\/lib\/supabase\/server)$/ }, (args) => ({
          path: args.path,
          namespace: 'mock',
        }));
        b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({
          contents:
            'export const getAdminAccess=()=>globalThis.admin;export const createSupabaseAdminClient=()=>globalThis.mockDB;',
        }));
      },
    },
  ],
});
globalThis.mockDB = {
  rpc(name, args) {
    assert.equal(args.actor_id, actor);
    assert.equal(args.session_id, session);
    assert.ok(['admin_crm_scope', 'admin_crm_marketing'].includes(name));
    const command = args.request ? ",'" + JSON.stringify(args.request).replaceAll("'", "''") + "'::jsonb" : '';
    const raw = sql(
      'set role service_role;select to_json(public.' +
        name +
        "('" +
        actor +
        "','" +
        session +
        "'" +
        command +
        '));'
    );
    return { data: raw ? JSON.parse(raw) : null, error: null };
  },
};
const mod = {};
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(import.meta.url));
process.env.VERCEL_ENV = 'production';
delete process.env.BUFFER_API_KEY;
delete process.env.BUFFER_CHANNELS;
globalThis.fetch = () => {
  throw Error('Network disabled');
};
const call = async (body, status = 200, origin = 'https://rutherford.fr') => {
  const r = await mod.exports.POST(
    new Request('https://rutherford.fr/admin/crm/marketing', {
      method: 'POST',
      headers: {
        host: 'rutherford.fr',
        origin,
        'x-forwarded-proto': 'https',
        'content-type': 'application/json',
        'x-crm-request': '1',
      },
      body: JSON.stringify({ brand: 'R', ...body }),
    })
  );
  assert.equal(r.status, status);
  assert.match(r.headers.get('cache-control'), /no-store/);
  if (status === 200) return r.json();
  assert.equal(await r.text(), '');
};
const list = { action: 'list' };
globalThis.admin = { ok: false, reason: 'unauthenticated' };
await call(list, 401);
globalThis.admin = { ok: true, sessionId: session, userId: actor, canManage: true };
await call(list, 403, 'https://different.invalid');
const id = crypto.randomUUID();
const content = {
  channel: 'linkedin',
  title: 'Vérification',
  text: 'Dans l’atelier',
  language: 'fr',
  mediaUrl: '',
  track: false,
  scheduledAt: new Date(Date.now() - 60000).toISOString(),
};
await call({ action: 'create', id, content });
assert.equal((await call(list)).posts[0].title, content.title);
assert.deepEqual((await call({ ...list, brand: 'V' })).posts, []);
await call({ action: 'approve', id, revision: 1, confirm: true });
await call({ action: 'schedule', id, revision: 2, confirm: true }, 412);
await call({ action: 'claim', id, revision: 2, confirm: true }, 400);
await call({
  action: 'record',
  id,
  revision: 2,
  confirm: true,
  channel: 'linkedin',
  permalink: 'https://www.linkedin.com/posts/demo',
  metrics: { likes: 0 },
});
const p = (await call(list)).posts[0];
assert.equal(p.metrics.likes, 0);
assert.equal(p.conversions, null);
assert.equal(p.status, 'published');
assert.equal(p.revision, 3);
sql("update auth.sessions set aal='aal1' where id='" + session + "';");
await call(list, 403);
console.log('Marketing endpoint · PostgreSQL round trip, live admin checks and no Buffer configuration OK');
