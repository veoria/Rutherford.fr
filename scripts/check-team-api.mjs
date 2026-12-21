// Run last in test-crm.sh on its disposable socket-only database. Mock the
// session lookup and Supabase transport only. Authorization still runs in SQL.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const socket = process.env.PGHOST || '';
assert.match(socket, /^\/tmp\/rutherford-crm-test\.[a-zA-Z0-9]{8}$/);
assert.equal(process.env.PGPORT, '55357');
function sql(input) {
  return execFileSync(
    'psql',
    ['-XAtq', '-h', socket, '-p', '55357', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'],
    {
      env: { PATH: process.env.PATH },
      input,
      encoding: 'utf8',
    }
  ).trim();
}
assert.equal(sql('select count(*) from public.marketing_test_fixture'), '0');
assert.equal(sql('select inet_server_addr() is null'), 't');
const owner = JSON.parse(
  sql(`select json_build_object('userId',actor,'email',email)
    from rutherford_crm.access group by actor,email having count(*)=2`)
);
assert.equal(sql('select count(distinct actor) from rutherford_crm.access'), '1');
assert.match(owner.userId, /^[0-9a-f-]{36}$/);
const admin = { ...owner, ok: true, sessionId: randomUUID(), canManage: true };
const staff = {
  ok: true,
  userId: randomUUID(),
  email: 'web-fixture@veoria.fr',
  sessionId: randomUUID(),
  canManage: false,
};
sql(`insert into auth.users(id,email,email_confirmed_at) values ('${staff.userId}','${staff.email}',now());
  insert into public.profiles values ('${staff.userId}','team',false);`);
for (const person of [admin, staff]) {
  const factor = randomUUID();
  sql(`insert into auth.mfa_factors values ('${factor}','${person.userId}','verified');
    insert into auth.sessions values ('${person.sessionId}','${person.userId}','${factor}','aal2',null,null);`);
}

// Use an in-memory bundle so no handlers or test records are written to disk.
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    export {POST as admin} from './app/admin/crm/team/route.ts';
    export {GET as previewPage} from './app/admin/crm/apercu/route.ts';
    export {POST as preview} from './app/admin/crm/apercu/data/route.ts';
    export {POST as staff} from './app/account/crm/data/route.ts';
    export {GET as page} from './app/account/crm/route.ts';
    export {GET as privatePage} from './app/admin/crm/route.ts';`,
  },
  platform: 'node',
  bundle: true,
  format: 'cjs',
  write: false,
  plugins: [
    {
      name: 'fixture',
      setup(b) {
        b.onResolve({ filter: /\/(?:admin-access|supabase\/server)$/ }, (args) => ({
          path: args.path,
          namespace: 'mock',
        }));
        b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({
          contents:
            'export const getAdminAccess=()=>globalThis.identity;export const createSupabaseAdminClient=()=>globalThis.mockDB;',
        }));
      },
    },
  ],
});
process.env.VERCEL_ENV = 'production';
process.env.RUTHERFORD_MCP_ENABLED = 'true';
globalThis.fetch = () => {
  throw Error('Network disabled');
};
globalThis.mockDB = {
  rpc(name, args) {
    assert.ok(['admin_crm_team', 'team_crm_web', 'team_crm_workspace', 'admin_crm_scope', 'admin_crm_preview', 'team_crm_dashboard', 'team_crm_acquisition', 'team_crm_ideas'].includes(name));
    const { userId, sessionId } = globalThis.identity;
    assert.equal(args.actor_id, userId);
    assert.equal(args.session_id, sessionId);
    const cmd = args.request ? ",'" + JSON.stringify(args.request).replaceAll("'", "''") + "'::jsonb" : '';
    const raw = sql(`set role service_role;select to_json(public.${name}('${userId}','${sessionId}'${cmd}));`);
    return { data: raw ? JSON.parse(raw) : null, error: null };
  },
};
const mod = {};
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(import.meta.url));
const root = 'https://rutherford.fr';
const paths = {
  admin: '/admin/crm/team',
  staff: '/account/crm/data',
  page: '/account/crm',
  privatePage: '/admin/crm',
  previewPage: '/admin/crm/apercu',
  preview: '/admin/crm/apercu/data',
};
async function check(user, endpoint, body, status = 200, extra = {}) {
  globalThis.identity = user;
  const req = new Request(root + paths[endpoint], {
    method: body ? 'POST' : 'GET',
    headers: {
      host: 'rutherford.fr',
      'x-forwarded-proto': 'https',
      origin: root,
      'content-type': 'application/json',
      'x-crm-request': '1',
      ...extra,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await mod.exports[endpoint](req);
  assert.equal(result.status, status, endpoint + ' ' + (body?.action || 'GET') + ' returned ' + result.status);
  assert.match(result.headers.get('cache-control'), /no-store/);
  if (!body) return result;
  if (status === 200) return result.json();
  assert.equal(await result.text(), '');
}
const guest = { ok: false, reason: 'unauthenticated' };
const me = { action: 'me' },
  list = { action: 'list' };
const view = { ...me, id: staff.userId, revision: 1 };
for (const [endpoint, body, user] of [
  ['admin', list, admin],
  ['staff', me, staff],
  ['preview', view, admin],
]) {
  await check(guest, endpoint, body, 401);
  await check(user, endpoint, body, 403, { origin: 'https://other.invalid' });
  await check(user, endpoint, body, 403, { 'x-crm-request': '' });
  await check(user, endpoint, body, 415, { 'content-type': 'text/plain' });
}
await check(guest, 'page', null, 303);
await check(admin, 'privatePage', null);
await check(guest, 'previewPage', null, 401);
await check(staff, 'previewPage', null, 403);
await check({ ...staff, canManage: true }, 'previewPage', null, 403);
await check(admin, 'previewPage', null, 404, { host: 'another.invalid' });
const shell = await (await check(admin, 'previewPage', null)).text();
assert.match(shell, /internal-crm\/team\.js/);
assert.match(shell, /data-crm-view="preview"/);
assert(!shell.includes(staff.email) && !shell.includes('/main.js'));
await check(admin, 'preview', view, 403);
assert.equal((await check(admin, 'page', null, 303)).headers.get('location'), root + '/admin/crm');
await check({ ...staff, canManage: true }, 'page', null, 403);
await check(staff, 'page', null, 403);
await check(staff, 'staff', me, 403);
await check(staff, 'admin', list, 403);
await check({ ...staff, canManage: true }, 'admin', list, 403);
const directory = await check(admin, 'admin', list);
assert.equal(directory.admin.email, admin.email);
assert(!directory.members.some((m) => m.id === admin.userId));
const member = directory.members.find((m) => m.id === staff.userId);
assert(member.eligible && member.mfa);
const none = { permissions: [], chatgpt: false };
assert.deepEqual(member.R, none);
assert.deepEqual(member.V, none);
const save = {
  action: 'save',
  revision: 0,
  id: staff.userId,
  email: staff.email,
  R: { permissions: ['marketing'], chatgpt: false },
  V: none,
};
await check(admin, 'admin', { ...save, id: admin.userId, email: admin.email }, 409);
await check(admin, 'admin', { ...save, R: { permissions: ['admin'], chatgpt: true } }, 400);
await check(admin, 'admin', { ...save, V: { permissions: ['drafts'], chatgpt: false } }, 400);
await check(admin, 'admin', { ...save, V: { permissions: ['technical'], chatgpt: false } }, 400);
await check(admin, 'admin', save);
await check(admin, 'admin', save, 409);
const rights = await check(staff, 'staff', me);
assert.deepEqual(rights, { email: staff.email, revision: 1, R: save.R, V: none, mcpEnabled: true });
assert.deepEqual(await check(admin, 'preview', view), rights);
await check(staff, 'preview', view, 403);
await check({ ...staff, canManage: true }, 'preview', view, 403);
await check(admin, 'preview', { ...view, id: admin.userId }, 403);
await check(admin, 'preview', { ...view, id: randomUUID() }, 403);
await check(staff, 'staff', view, 400);
await check(admin, 'admin', view, 400);
for (const invalid of [me, list, save, { ...view, revision: 0 }, { ...view, actor_id: admin.userId },
  { ...view, session_id: admin.sessionId }, { ...view, email: staff.email }, { ...view, R: save.R },
  { ...view, action: 'revoke' }, { ...view, action: 'disconnect' }])
  await check(admin, 'preview', invalid, 400);
const teamHtml = await (await check(staff, 'page', null)).text();
assert.match(teamHtml, /internal-crm\/team\.js/);
assert.match(teamHtml, /data-crm-view="staff"/);
await check(staff, 'privatePage', null, 403);
await check(staff, 'admin', save, 403);
await check(staff, 'staff', save, 400);
const search = { action: 'search', brand: 'R', module: 'marketing', query: '', offset: 0 };
await check(staff, 'staff', { ...search, brand: 'V' }, 403);
await check(staff, 'staff', { ...search, module: 'contacts' }, 403);
await check(staff, 'staff', { ...search, offset: 1 }, 400);
await check(staff, 'staff', { ...search, actor_id: admin.userId }, 400);
const draft = {
  action: 'draft',
  id: randomUUID(),
  brand: 'R',
  title: "L'atelier test web",
  text: 'Private draft body',
  channel: 'linkedin',
  language: 'fr',
};
await check(staff, 'staff', draft, 403);
await check(admin, 'admin', { ...save, revision: 1, R: { permissions: ['marketing', 'drafts'], chatgpt: true } });
await check(admin, 'preview', view, 403);
await check(admin, 'preview', draft, 400);
await check(admin, 'preview', { ...draft, id: staff.userId, revision: 2 }, 400);
await check(staff, 'staff', { ...draft, status: 'approved' }, 400);
await check(staff, 'staff', { ...draft, brand: 'V' }, 403);
await check(staff, 'staff', draft);
await check(staff, 'staff', draft, 409);
const results = await check(staff, 'staff', { ...search, query: draft.title });
assert.equal(results.total, 1);
assert.equal(results.rows[0].title, draft.title);
assert.equal(results.rows[0].state, 'Brouillon');
assert(!JSON.stringify(results).includes(draft.text));
assert.equal((await check(staff, 'staff', { ...search, query: draft.text })).total, 0);
await check(staff, 'staff', { action: 'approve', id: draft.id }, 400);
const workspace = { action: 'workspace', brand: 'R', module: 'marketing', revision: 2, offset: 0 };
const calendar = await check(staff, 'staff', workspace);
const preview = { ...workspace, id: staff.userId };
assert.deepEqual(await check(admin, 'preview', preview), calendar);
await check(admin, 'preview', { ...preview, revision: 1 }, 403);
await check(admin, 'preview', { ...preview, brand: 'V' }, 403);
await check(admin, 'preview', { ...preview, module: 'orders' }, 403);
await check(staff, 'staff', preview, 400);
await check(staff, 'preview', preview, 403);
await check({ ...admin, sessionId: staff.sessionId }, 'preview', preview, 403);
sql(`update auth.sessions set aal='aal1' where id='${admin.sessionId}'`);
await check(admin, 'previewPage', null, 403);
await check(admin, 'preview', preview, 403);
sql(`update auth.sessions set aal='aal2' where id='${admin.sessionId}'`);
const events = (await check(admin, 'admin', list)).events;
assert(events.some((e) => e.action === 'crm.team.preview' && e.email === admin.email && e.subject === staff.email));
assert.deepEqual(Object.keys(calendar).sort(), ['rows', 'total']);
assert.deepEqual(calendar.rows.find((row) => row.title === draft.title), {
  title: draft.title,
  channel: draft.channel,
  language: draft.language,
  date: '',
  status: 'draft',
});
assert(!JSON.stringify(calendar).includes(draft.text));
await check(guest, 'staff', workspace, 401);
await check(staff, 'staff', workspace, 403, { origin: 'https://other.invalid' });
await check(staff, 'staff', workspace, 403, { 'x-crm-request': '' });
await check(staff, 'staff', { ...workspace, revision: 1 }, 403);
await check(staff, 'staff', { ...workspace, brand: 'V' }, 403);
await check(staff, 'staff', { ...workspace, module: 'sales' }, 403);
await check(admin, 'admin', workspace, 400);
for (const invalid of [
  { brand: 'A' }, { module: 'drafts' }, { offset: 100500 }, { offset: 1 }, { revision: undefined },
  { revision: '2' }, { actor_id: admin.userId }, { fields: ['email'] }, { query: '' },
]) {
  await check(staff, 'staff', { ...workspace, ...invalid }, 400);
  await check(admin, 'preview', { ...preview, ...invalid }, 400);
}
const realDB = globalThis.mockDB;
const enveloped = { ...calendar, brand: 'R', module: 'marketing', revision: 2 };
for (const invalid of [
  { brand: 'V' }, { module: 'contacts' }, { revision: 1 }, { total: calendar.total + 1 },
  { rows: calendar.rows.map((row) => ({ ...row, text: draft.text })) },
]) {
  globalThis.mockDB = { rpc: () => ({ data: { ...enveloped, ...invalid }, error: null }) };
  await check(staff, 'staff', workspace, 503);
  await check(admin, 'preview', preview, 503);
}
globalThis.mockDB = { rpc: () => ({ data: { ...rights, unexpected: 'extra' }, error: null }) };
await check(admin, 'preview', view, 503);
globalThis.mockDB = { rpc: () => ({ data: { email: staff.email, revision: 2, R: save.R, V: none }, error: null }) };
await check(admin, 'preview', view, 403);
globalThis.mockDB = realDB;
sql(`update auth.sessions set aal='aal1' where id='${staff.sessionId}'`);
await check(staff, 'staff', me, 403);
await check(staff, 'staff', workspace, 403);
sql(`update auth.sessions set aal='aal2' where id='${staff.sessionId}'`);
await check(admin, 'admin', { action: 'revoke', id: staff.userId, revision: 2 });
await check(admin, 'preview', preview, 403);
await check(admin, 'preview', { ...view, revision: 2 }, 403);
await check(staff, 'staff', me, 403);
await check(staff, 'staff', search, 403);
await check(staff, 'staff', workspace, 403);
await check(staff, 'page', null, 403);
assert.equal(sql(`select count(*)=2 and bool_and(actor='${owner.userId}') from rutherford_crm.access`), 't');
assert.equal(sql(`select is_admin from public.profiles where id='${staff.userId}'`), 'f');

// Personal actions must follow the employee, even in a read-only preview.
const revision = (await check(admin, 'admin', list)).members.find(m => m.id === staff.userId).revision;
await check(admin, 'admin', { ...save, revision, R: {permissions:['sales'],chatgpt:false} });
const today = sql("select (now() at time zone 'Europe/Paris')::date");
sql(`insert into rutherford_crm.snapshots(company,as_of,deals,orgs) values ('R',now(),
  '[{"id":182501,"o":773,"b":"R","s":"open","g":5,"a":"${today}","u":"${today}","due":"0000-00-00","t":"PRIVATE","v":13499,"po":"PRIVATE"},
    {"id":182503,"o":775,"b":"R","s":"open","g":5,"a":"${today}","u":"${today}","due":"2024-01-01"},
    {"id":182502,"o":774,"b":"R","s":"lost","g":2,"l":"${today}","a":"${today}","u":"${today}"}]',
  '[{"id":773,"name":"Imprimerie test","email":"PRIVATE"}]')
  on conflict(company) do update set as_of=excluded.as_of,deals=excluded.deals,orgs=excluded.orgs`);
const dayCmd = {action:'day',brand:'R',revision:revision+1};
const overview = {...dayCmd,action:'overview'};
const task = {...dayCmd,action:'dayStatus',deal:182501,agent:'sales',state:'later'};
const asMember = (cmd) => ({...cmd,id:staff.userId});
for (const cmd of [dayCmd,overview]) {
  const person = await check(staff,'staff',cmd);
  const viewed = await check(admin,'preview',asMember(cmd));
  assert.deepEqual({...person,generatedAt:null},{...viewed,generatedAt:null});
  assert.doesNotMatch(JSON.stringify(person),/PRIVATE|13499|campaigns|draft|roles|emailCount|partnerHint|notes|filters|orgName/);
  await check(staff,'staff',asMember(cmd),400);
  await check(admin,'preview',cmd,400);
  await check(staff,'preview',asMember(cmd),403);
  await check(staff,'staff',{...cmd,brand:'V'},403);
  await check(admin,'preview',asMember({...cmd,revision}),403);
  if (cmd===dayCmd) {
    const sales = (id) => person.items.find(i=>i.agent==='sales' && i.deal===id);
    assert.equal(sales(182501).company,'Imprimerie test');
    assert.equal(sales(182501).status,'open');
    assert.doesNotMatch(sales(182501).reason,/clôture prévue est passée/);
    assert.match(sales(182503).reason,/clôture prévue est passée/);
    assert(!person.deals);
  } else {
    assert.deepEqual(person.closed,[{id:182502,w:'',l:today}]);
    assert.equal(person.orgCounts,null);
    assert.deepEqual(person.shared,[]);
  }
}
await check(admin,'preview',asMember(task),400);
await check(admin,'preview',task,400);
await check(admin,'staff',task,403);
await check(staff,'staff',asMember(task),400);
await check(staff,'staff',{...task,agent:'campaigns'},400);
for (const [state,status] of [['later','later'],['done','done'],['reopen','open']]) {
  await check(staff,'staff',{...task,state});
  const viewed = await check(admin,'preview',asMember(dayCmd));
  assert.equal(viewed.items.find(i=>i.agent==='sales' && i.deal===task.deal).status,status);
}
const ideas = { ...dayCmd, action:'ideas', offset:0, filter:'all' };
const ownerView = (cmd) => ({...cmd,revision:0});
const proposal = { ...dayCmd, action:'suggest', idea:randomUUID(), title:'Idée test',description:'Tester la navigation' };
await check(staff,'staff',proposal);
await check(staff,'staff',proposal);
const board = await check(staff,'staff',ideas);
assert.equal(board.total,1);
assert.equal(board.items[0].mine,true);
assert.deepEqual(await check(admin,'preview',asMember(ideas)),board);
assert.equal((await check(admin,'admin',ownerView(ideas))).items[0].mine,false);
assert.equal((await check(admin,'admin',{...ownerView(ideas),brand:'V'})).total,0);
await check(admin,'preview',asMember(proposal),400);
await check(staff,'staff',{...ideas,brand:'V'},403);
const decision = { ...dayCmd, action:'decide', idea:proposal.idea, version:1, status:'declined',response:'Déjà disponible' };
await check(staff,'staff',decision,400);
await check(admin,'admin',{...ownerView(decision),response:'  '},400);
await check(admin,'admin',ownerView(decision));
await check(admin,'admin',ownerView(decision),409);
assert.equal((await check(staff,'staff',ideas)).items[0].response,decision.response);
const queue = { ...dayCmd, action:'acquisition',offset:0 };
assert.deepEqual(await check(staff,'staff',queue),{total:0,items:[]});
await check(staff,'staff',ownerView(queue),400);
await check(admin,'admin',queue,400);
await check(admin, 'admin', { ...save, revision:dayCmd.revision, R: {permissions:['sales','contacts'],chatgpt:false} });
queue.revision++;
const campaign = randomUUID();
sql(`update rutherford_crm.jobs set succeeded_at=now() where source='contacts';
  insert into rutherford_crm.contacts(company,person,data) values ('R',546789,
  '{"id":546789,"name":"Jeanne Test","firstName":"Jeanne","orgName":"Atelier","marketing":"Abonné","eligible":true,
    "linkedin":"https://www.linkedin.com/in/jeanne-test","email":"private@example.org","phone":"123456789"}');
  insert into rutherford_crm.campaigns(company,id,name,filters,steps,state)
  values('R','${campaign}','Découverte','{}','[{"assignee":"${staff.userId}","channel":"invite","delay":0,"body":"Bonjour {{prenom}}"}]','active');
  insert into rutherford_crm.campaign_members(company,campaign,person,destination)
    select 'R','${campaign}',person,rutherford_crm.destination(data) from rutherford_crm.contacts where person=546789 and company='R';`);
const assigned = await check(staff,'staff',queue);
assert.equal(assigned.total,1);
assert.equal(assigned.items[0].body,'Bonjour Jeanne');
assert.equal(assigned.items[0].destination,'https://www.linkedin.com/in/jeanne-test');
assert.doesNotMatch(JSON.stringify(assigned),/private@|123456789|firstName|vars|assignee/);
assert.deepEqual(await check(admin,'preview',asMember(queue)),assigned);
assert.equal((await check(admin,'admin',ownerView(queue))).total,0);
const confirmStep = {action:'acquisitionStatus',brand:'R',revision:queue.revision,campaign,step:0,version:1,person:546789,state:'done'};
await check(admin,'preview',asMember(confirmStep),400);
await check(staff,'staff',confirmStep,409);
await check(staff,'staff',{...confirmStep,state:'approve',text:'Bonjour',connected:false});
await check(staff,'staff',{...confirmStep,version:2});
assert.equal((await check(staff,'staff',queue)).total,0);
await check(admin, 'admin', { action: 'revoke', id: staff.userId, revision:queue.revision });
await check(staff,'staff',queue,403);
await check(staff,'staff',{...ideas,revision:queue.revision},403);
await check(staff,'staff',dayCmd,403);
await check(admin,'preview',asMember(overview),403);
await check(staff,'staff',task,403);
console.log('Shared overview, restricted day, personal states, preview parity and revocation OK');
console.log(
  'Team routes · sole owner, opt-in access, AAL2, company boundaries, draft-only creation and revocation OK'
);
