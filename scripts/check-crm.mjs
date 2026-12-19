import assert from 'node:assert/strict';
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
console.log('CRM permissions, partitioning and read-only refresh passed');
