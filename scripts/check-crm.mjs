import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { project } from '../lib/crm/model.ts';
import { refresh } from '../lib/crm/refresh.ts';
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
let n = 0;
async function fake(url, options) {
  assert.equal(url.origin, 'https://api.pipedrive.com');
  assert.equal(options.method, 'GET');
  assert.equal(options.headers['x-api-token'], 'example');
  const route = url.pathname.split('/').pop();
  const second = url.searchParams.has('cursor');
  const row = {
    id: second ? 9 : 8,
    org_id: 1,
    pipeline_id: 1,
    stage_id: 2,
    status: 'open',
    add_time: '2025-03-04',
    person_id: 123,
    custom_fields: { Press: [{ label: 'Test' }] },
  };
  if (route === 'deals') {
    assert.equal(url.searchParams.get('pipeline_id'), '1');
    n++;
  }
  const data = {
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
