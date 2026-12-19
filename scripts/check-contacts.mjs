import assert from 'node:assert/strict';
import { collectContacts, parseContactFilters, contactBatches } from '../lib/crm/contacts.ts';
const person = (id, org_id, mail, extra = {}) => ({
  id,
  org_id,
  name: 'Demo ' + id,
  emails: [{ value: mail, primary: true }],
  marketing_status: 'subscribed',
  notes: 'private note',
  ...extra,
});
const org = (id, brand) => ({
  id,
  name: 'Press ' + id,
  address: { country: 'France' },
  custom_fields: { Products: brand ? [{ label: brand }] : [] },
});
const fields = [
  'Products',
  'Department',
  'Contrôle email',
  'Segment emailing 24-11-2026',
  'Country Export',
].map((field_name) => ({ is_custom_field: true, field_code: field_name, field_name }));
const data = {
  pipelines: [
    { id: 1, name: 'Rutherford' },
    { id: 3, name: 'VEORIA' },
  ],
  personFields: fields,
  organizationFields: fields,
  persons: [
    person(10, 1, 'a@example.org'),
    person(11, 2, 'b@example.org', { marketing_status: 'unsubscribed' }),
    person(12, 3, 'invalid@example.coma'),
    person(13, 4, 'outside@example.org'),
    person(14, 3, 'd@example.org', {
      labels: [{ label: 'Rutherford' }],
      custom_fields: { 'Contrôle email': 'Rebond déjà signalé' },
    }),
    person(15, 1, 'B@example.org'),
    person(16, null, 'f@example.org', { labels: [{ label: 'Prospect' }] }),
    person(17, 2, 'example@example.org', { emails: [{ value: 'foo@example.org', primary: false }] }),
    person(18, 5, 'v@example.org', { job_title: 'Acheteur' }),
    person(19, 1, 'typo@example.coma'),
    person(20, 1, 'rev@example.org', { labels: [{ label: 'Reseller' }] }),
    person(21, 3, 'dual@example.org'),
  ],
  organizations: [org(1), org(2), org(3), org(4), org(5, 'VEORIA')],
  deals: [
    { org_id: 1, pipeline_id: 1, status: 'won' },
    { org_id: 2, pipeline_id: 3, status: 'open' },
    { org_id: 3, pipeline_id: 1, person_id: 21, status: 'open' },
    { org_id: 3, pipeline_id: 3, person_id: 21, status: 'won' },
    { org_id: 4, pipeline_id: 4, status: 'won' },
  ],
};
async function fake(url, options) {
  assert.equal(url.origin, 'https://api.pipedrive.com');
  assert.equal(options.method, 'GET');
  assert.equal(options.headers['x-api-token'], 'example');
  const endpoint = url.pathname.split('/').pop();
  if (endpoint === 'persons') assert.equal(url.searchParams.get('include_fields'), 'marketing_status');
  return Response.json({ success: true, data: data[endpoint], additional_data: { next_cursor: null } });
}
const rows = await collectContacts('example', fake);
const pick = (n) => rows.find((r) => r.data.id === n);
assert.equal(pick(10).data.kind, 'client');
assert.equal(pick(10).data.eligible, true);
assert.equal(pick(11).brand, 'V');
assert.equal(pick(11).data.eligible, false);
assert.equal(pick(12).brand, 'U');
assert.equal(pick(13), undefined);
assert.equal(pick(14).brand, 'R');
assert.equal(pick(14).data.eligible, false);
assert.equal(pick(15).data.eligible, false);
assert.equal(pick(16).brand, 'U');
assert.equal(pick(16).data.eligible, false);
assert.equal(pick(17).data.eligible, false);
assert.equal(pick(18).brand, 'V');
assert.equal(pick(18).data.job, 'Acheteur');
assert.equal(pick(19).data.eligible, false);
assert.equal(pick(20).data.kind, 'partner');
assert.deepEqual(
  rows.filter((r) => r.data.id === 21).map((r) => [r.brand, r.data.kind]),
  [
    ['R', 'prospect'],
    ['V', 'client'],
  ],
);
assert(!JSON.stringify(rows).includes('private note'));
assert.equal(parseContactFilters({ brand: 'V', q: 'Éric  Dupont' }).q, 'eric dupont');
for (const f of [
  {},
  { brand: 'U' },
  { brand: 'A', orgId: '-1' },
  { brand: 'R', page: 0 },
  { brand: 'V', all: true },
  { brand: 'V', q: 'x'.repeat(250) },
])
  assert.equal(parseContactFilters(f), null);
await assert.rejects(collectContacts('example', async () => new Response(null, { status: 429 })));
console.log('Contact separation, primary address, targeting checks passed');

const testRows = Array.from({ length: 601 }, (_, i) => ({
  brand: 'R',
  data: {
    id: i + 1,
    name: 'Imprimerie\u0000 🎨\ud800',
    email: 'a@example.org',
    labels: ['Client'],
    eligible: true,
  },
}));
const batches = Array.from(contactBatches(testRows));
assert.deepEqual(
  batches.map((b) => b.payload.length),
  [300, 300, 1],
);
assert.equal(batches[0].payload[0].data.name, 'Imprimerie 🎨');
assert.equal(batches[2].expected, 601);
