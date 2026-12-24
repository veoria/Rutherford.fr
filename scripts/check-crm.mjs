import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { project } from '../lib/crm/model.ts';
import { refresh } from '../lib/crm/refresh.ts';
import { countryFromDealTitle } from '../lib/crm/deal-country.ts';

for (const [title, expected] of [
  ['Switzerland - Example', 'Suisse'], ['  Affaire France – Exemple', 'France'],
  ['Usa - Sample', 'États-Unis'], ['United States — Sample', 'États-Unis'],
  ['États-Unis-Exemple', 'États-Unis'], ['Pays-Bas - Exemple', 'Pays-Bas'],
  ['Netherland - Example', 'Pays-Bas'], ['Korea South - Sample', 'Corée du Sud'],
  ['UK Print Upgrade', 'Royaume-Uni'], ['UAE- Sample', 'Émirats arabes unis'],
  ['South Africa   Print', 'Afrique du Sud'], ['algerie - Exemple', 'Algérie'],
  ['Spain/PT - Group', undefined], ['USA or South America? - Sample', undefined],
  ['Spain / Portugal - Sample', undefined], ['France & UK - Group', undefined],
  ['Company France - Press', undefined], ['Indiana - Customer', undefined],
  ['PRIVATE - Name', undefined], ['', undefined], [undefined, undefined],
]) assert.equal(countryFromDealTitle(title), expected, title);

const org = { id: 1, name: 'Shared' };
const r = { company: 'R', as_of: '2026-03-01', deals: [{ id: 1, b: 'R', o: 1 }], orgs: [org] };
const v = { company: 'V', as_of: '2026-03-01', deals: [{ id: 2, b: 'V', o: 1 }], orgs: [org] };
const h = new Map([
  [1, { validated: '2025-01-02' }],
  [2, { validated: '2020-03-15' }],
]);
assert.equal(project(['V'], [v], h).ds[0].val, undefined);
assert.equal(project(['R'], [r], h).ds[0].val, '2025-01-02');
assert.equal(Object.keys(project(['R', 'V'], [r, v], h).orgs).length, 1);
assert.throws(() => project(['R'], [r, v], h));
assert.throws(() => project(['V'], [{ ...v, deals: r.deals }], h));
assert.throws(() => project(['R'], [{ ...r, orgs: [{ id: 3 }] }], h));
const sites = project(['R'], [{ ...r, orgs: [{...org, country: 'France'}],
  deals: [{...r.deals[0], t: 'Spain - Example'}, {...r.deals[0], id: 2, t: 'Italy - Example'}],
}], new Map([[1, {validated: '2025-01-02', country: 'Belgium'}]]));
assert.deepEqual(sites.ds.map(d => d.country), ['Espagne', 'Italie']);
assert.equal(sites.ds[0].validationCountry, 'Belgium');
assert.equal(sites.orgs[1].country, 'France');
let n = 0;
async function fake(url, options) {
  assert.equal(url.origin, 'https://api.pipedrive.com');
  assert.equal(options.method, 'GET');
  assert.equal(options.headers['x-api-token'], 'example');
  const route = url.pathname.split('/').pop();
  const second = url.searchParams.has('cursor');
  const row = {
    id: second ? 9 : 8,
    title: second ? 'Company only' : 'Switzerland - Company',
    org_id: 1,
    pipeline_id: 1,
    stage_id: 2,
    status: 'open',
    add_time: '2025-03-04',
    person_id: 123,
    products_count: second ? 0 : 2,
    custom_fields: { Press: [{ label: 'Test' }] },
  };
  if (route === 'deals') {
    assert.equal(url.searchParams.get('pipeline_id'), '1');
    n++;
  }
  if (route === 'products') assert.equal(url.searchParams.get('deal_ids'), '8');
  const data = {
    products: [
      {deal_id:8, name:'Example A', is_enabled:true, comments:'PRIVATE'},
      {deal_id:8, name:'Example A', is_enabled:true},
      {deal_id:8, name:'Disabled', is_enabled:false},
    ],
    deals: [row],
    organizations: [org],
    pipelines: [{ id: 1, name: 'Rutherford' }],
    dealFields: ['Press', 'Press Year', 'Number of units', 'Number of Keys', 'Order number'].map(
      (field_name) => ({ field_name, field_code: field_name, is_custom_field: true }),
    ),
  };
  return Response.json({
    success: true,
    data: data[route],
    additional_data: { next_cursor: route === 'deals' && !second ? 'second' : null },
  });
}
const [page] = await refresh([r], 'example', fake);
assert.equal(n, 2);
assert.equal(page.deals.length, 2);
assert.equal(page.deals[0].pr, 'Test');
assert.deepEqual(page.deals.map(d=>d.products), [['Example A'], []]);
assert.ok(!JSON.stringify(page).includes('PRIVATE'));
assert.equal(page.deals[0].titleCountry, 'Suisse');
assert.equal(page.deals[1].titleCountry, undefined);
assert.ok(!JSON.stringify(page).includes('person_id'));
await assert.rejects(refresh([v], 'example', fake));
await assert.rejects(refresh([r], 'example', async () => new Response(null, { status: 429 })));

// Exercise the real route handlers with only the session and database stubbed.
// This script runs in its own tsx process. No network or Next.js server is needed.
const require = createRequire(import.meta.url);
const admin = { ok: true, canManage: true, userId: 'test', sessionId: 'test' };
require.cache[require.resolve('../lib/admin-access.ts')] = {
  loaded: true,
  exports: { getAdminAccess: async () => admin },
};
require.cache[require.resolve('../lib/supabase/server.ts')] = {
  loaded: true,
  exports: {
    createSupabaseAdminClient: () => ({
      rpc: async (name) => ({ data: name === 'admin_crm_scope' ? ['R'] : {} }),
    }),
  },
};
process.env.VERCEL_ENV = 'production';
const { GET } = require('../app/admin/crm/route.ts');
const url = 'https://rutherford.fr/admin/crm';
const headers = { host: 'rutherford.fr', 'x-forwarded-proto': 'https' };
const html = await GET(new Request(url, { headers }));
assert.equal(html.status, 200);
assert.match(html.headers.get('content-type'), /^text\/html/);
// With no-referrer, WebKit can send Origin: null on these same-origin POSTs.
assert.equal(html.headers.get('referrer-policy'), 'same-origin');
for (const [path, payload] of [
  ['contacts', { brand: 'R', orgId: 1 }],
  ['parties', { brand: 'R', action: 'get', deal: 1 }],
]) {
  const { POST } = require('../app/admin/crm/' + path + '/route.ts');
  for (const origin of ['https://rutherford.fr', 'null', 'https://example.org']) {
    const response = await POST(
      new Request(url + '/' + path, {
        method: 'POST',
        headers: { ...headers, origin, 'content-type': 'application/json', 'x-crm-request': '1' },
        body: JSON.stringify(payload),
      }),
    );
    assert.equal(response.status, origin === 'https://rutherford.fr' ? 200 : 403, path + ' ' + origin);
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  }
}
admin.canManage = false;
const denied = await GET(new Request(url, { headers }));
assert.equal(denied.status, 403);
assert.equal(denied.headers.get('referrer-policy'), 'no-referrer');
console.log('CRM permissions, partitioning, read-only refresh and browser access passed');

const { publicProfiles, socialReader } = await import('../lib/crm/organisation-social.ts');
const socialFields = ['LinkedIn URL (Surfe)','Instagram société','TikTok société','Qualification et sources']
  .map((field_name,i)=>({field_name,field_code:'k'+i,is_custom_field:true}));
const reader = socialReader(socialFields);
assert.equal(reader.query,'k0,k1,k2,k3');
const publicOrg = {
  linkedin:'https://fr.linkedin.com/company/demo/?trk=private',
  custom_fields:{k0:'https://www.linkedin.com/company/demo/',k1:'https://instagram.com/demo.press/',k2:'https://www.tiktok.com/@press',
    k3:'Revue commerciale du 20/12/2026\nX https://twitter.com/demo_fr\nhttps://www.youtube.com/@democompany et https://www.facebook.com/factory/\n\nHistorique des vérifications\nhttps://x.com/obsolete',other:'private text'},
};
const publicLinks = {linkedin:'https://www.linkedin.com/company/demo',instagram:'https://www.instagram.com/demo.press',
  tiktok:'https://www.tiktok.com/@press',x:'https://x.com/demo_fr',youtube:'https://www.youtube.com/@democompany',facebook:'https://www.facebook.com/factory'};
assert.deepEqual(reader.read(publicOrg),publicLinks);
assert.deepEqual(publicProfiles(publicLinks),publicLinks);
assert.equal(reader.read({...publicOrg,linkedin:'https://www.linkedin.com/company/other'}).linkedin,undefined);
assert.equal(publicProfiles({x:'javascript:alert(1)',instagram:'https://www.instagram.com.example.org/user',
  linkedin:'https://www.linkedin.com/in/person',tiktok:'https://www.tiktok.com/@bad/redirect',
  youtube:'https://www.youtube.com/redirect?url=private',facebook:'https://facebook.com/l.php?u=other'}),undefined);
assert.equal(reader.read({custom_fields:{k3:'Other notes https://x.com/unrelated'}}),undefined);
const [enriched]=await refresh([r],'example',async (url,options)=>{
  if(url.pathname.endsWith('/organizationFields')) return Response.json({success:true,data:socialFields});
  if(url.pathname.endsWith('/organizations')){
    assert.equal(url.searchParams.get('custom_fields'),reader.query);
    return Response.json({success:true,data:[{...org,...publicOrg}]});
  }
  return fake(url,options);
});
assert.deepEqual(enriched.orgs[0].social,publicLinks);
assert.ok(!/private|obsolete|custom_fields/.test(JSON.stringify(enriched)));
assert.deepEqual(project(['R'],[enriched],h).orgs[1].social,publicLinks);
console.log('Public company profiles, link restrictions and scoped refresh passed');
