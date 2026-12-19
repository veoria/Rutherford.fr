import assert from 'node:assert/strict';
import { collectContacts, parseContactFilters, contactBatches } from '../lib/crm/contacts.ts';
import { campaignRequest } from '../lib/crm/campaigns.ts';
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
  'Distributor',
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
const { contacts: rows, channels } = await collectContacts('example', fake);
const pick = (n) => rows.find((r) => r.data.id === n);
assert.equal(pick(10).data.kind, 'client');
assert.equal(pick(10).data.eligible, true);
assert.equal(pick(10).data.linkedin, '');
assert.equal(pick(10).data.firstName, '');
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
assert.equal(parseContactFilters({ brand: 'R', hasLinkedin: '0' }).hasLinkedin, '0');
assert.equal(parseContactFilters({ brand: 'V', hasLinkedin: '1' }).hasLinkedin, '1');
for (const dealRole of ['distributor', 'reseller', 'referrer', 'direct', 'end']) {
  const filters = { brand: 'R', role: 'review', dealRole, linkedDeal: '123', audience: '1' };
  assert.deepEqual(parseContactFilters(filters), filters);
  assert.deepEqual(parseContactFilters({ brand: 'V', dealRole }), { brand: 'V', dealRole });
}
assert.deepEqual(parseContactFilters({ brand: 'A', linkedDeal: '123' }), { brand: 'A', linkedDeal: '123' });
assert.deepEqual(parseContactFilters({ brand: 'V', dealRole: '', linkedDeal: '' }), { brand: 'V' });
const selection = { role: 'review', linkedDeal: '123', dealRole: 'end', audience: '1' };
const request = { brand: 'V', action: 'preview', filters: selection };
assert.deepEqual(campaignRequest(request)?.filters, selection);
assert.deepEqual(
  campaignRequest({
    ...request,
    action: 'save',
    name: 'Test',
    steps: [{ channel: 'call', delay: 0, body: 'Test', subject: '' }],
  })?.filters,
  selection,
);
assert.equal(campaignRequest({ ...request, filters: { ...selection, linkedDeal: '-2' } }), null);
for (const f of [
  {},
  { brand: 'U' },
  { brand: 'A', orgId: '-1' },
  { brand: 'R', page: 0 },
  { brand: 'V', all: true },
  { brand: 'R', hasLinkedin: 'true' },
  { brand: 'V', hasLinkedin: '2' },
  { brand: 'R', role: 'direct' },
  { brand: 'R', dealRole: 'review' },
  { brand: 'V', dealRole: 'other' },
  { brand: 'R', dealRole: ['direct', 'end'] },
  ...['0', '-1', '+2', '1.1', '03', '1e3', '9007199254740992', '123x'].map((linkedDeal) => ({
    brand: 'V',
    linkedDeal,
  })),
  { brand: 'V', q: 'x'.repeat(250) },
])
  assert.equal(parseContactFilters(f), null);
await assert.rejects(collectContacts('example', async () => new Response(null, { status: 429 })));
assert.equal(pick(10).data.role, 'end');
assert.equal(pick(20).data.role, 'reseller');
assert(!channels.some((x) => x.data.id === 4));
assert.equal(channels.filter((x) => x.data.id === 3).length, 2);
assert.equal(parseContactFilters({ brand: 'R', role: 'owner' }), null);
assert.equal(
  parseContactFilters({ brand: 'R', role: 'end', distributor: 'X-Rite', reseller: 'Digital View' }).reseller,
  'Digital View',
);
const makeOrg = (id, name, labels, parent, country = 'France') => ({
  ...org(id, 'Rutherford'),
  name,
  labels: labels.map((label) => ({ label })),
  address: { country },
  custom_fields: { Products: [{ label: 'Rutherford' }], Distributor: parent },
});
data.organizations.push(
  makeOrg(101, 'X Rite UK', [], 101),
  makeOrg(102, 'Digital View', ['Reseller'], 101),
  makeOrg(103, 'Press Co', ['Customer'], 102),
  makeOrg(104, 'Press Direct', ['Customer'], 101),
  makeOrg(105, 'Press South', ['Customer'], null, 'South Africa'),
  makeOrg(106, 'Indirect', ['Prospect'], 102),
  makeOrg(107, 'Intermédiaire', [], 101),
  makeOrg(108, 'Test press', ['Customer'], 107),
  makeOrg(109, 'Cycle', ['Customer'], 109),
  makeOrg(110, 'V supplier', ['Reseller'], 101),
  makeOrg(111, 'Press R', ['Customer'], 110),
  makeOrg(112, 'Other dealer', ['Reseller'], 101),
  makeOrg(113, 'Conflicting', ['Customer'], 112, 'South Africa'),
  makeOrg(114, 'Shared', ['Customer'], 102),
);
data.organizations.find((o) => o.id === 110).custom_fields.Products = [{ label: 'VEORIA' }];
data.deals.push(
  { org_id: 103, pipeline_id: 1, status: 'won' },
  { org_id: 114, pipeline_id: 1, status: 'won' },
  { org_id: 114, pipeline_id: 3, status: 'open' },
);
for (const o of data.organizations.filter((o) => o.id > 100))
  data.persons.push(person(o.id, o.id, o.id + '@example.org'));
data.persons.push(
  person(150, 103, 'contact@XRITE.COM'),
  person(151, 103, '102@example.org'),
  person(152, 103, 'partner@example.org', { labels: [{ label: 'Reseller' }] }),
);
const result = await collectContacts('example', fake);
const item = (id) => result.contacts.find((x) => x.data.id === id).data;
assert.equal(item(101).role, 'distributor');
assert.equal(item(102).role, 'reseller');
assert.equal(item(103).role, 'end');
assert.equal(item(103).endCustomer, 'Press Co');
assert.equal(item(103).reseller, 'Digital View');
assert.equal(item(103).distributor, 'X-Rite');
assert.equal(item(103).distributorOffice, 'X Rite UK');
assert.equal(item(104).reseller, '');
assert.equal(item(105).reseller, 'Digital View');
assert.match(item(105).channelNote, /Afrique/);
assert.equal(item(106).role, 'review');
assert.equal(item(107).role, 'review');
assert.equal(item(108).reseller, '');
assert.equal(item(109).reseller, '');
assert.ok(item(109).channelNote);
assert.equal(item(111).reseller, '');
assert.equal(item(113).reseller, '');
assert.equal(item(114).reseller, '');
assert.equal(item(150).role, 'distributor');
assert.equal(item(150).kind, 'partner');
assert.equal(item(150).endCustomer, '');
assert.equal(item(151).role, 'review');
assert.equal(item(152).role, 'reseller');
assert.ok(result.channels.some((c) => c.data.id === 103 && c.data.reseller === 'Digital View'));
assert.ok(!result.channels.some((c) => 'email' in c.data));
console.log('Channel roles, country rules and ambiguous contacts passed');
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
const batches = Array.from(contactBatches({ contacts: testRows, channels: [] }));
assert.deepEqual(
  batches.map((b) => b.payload.length),
  [300, 300, 1],
);
assert.equal(batches[0].payload[0].data.name, 'Imprimerie 🎨');
assert.equal(batches[2].expected, 601);

const surfe = { is_custom_field: true, field_code: 'profile_link', field_name: 'LinkedIn URL (Surfe)' };
const invalidUrls = [
  null,
  false,
  'javascript:alert(1)',
  'http://www.linkedin.com/in/sample',
  'https://linkedin.com.example.org/in/sample',
  'https://sales.linkedin.com/in/sample',
  'https://linkedin.com@evil.example/in/sample',
  'https://user:pass@linkedin.com/in/sample',
  'https://www.linkedin.com:443/in/sample',
  'https://www.linkedin.com/company/sample',
  'https://www.linkedin.com/in/../in/sample',
  'https://www.linkedin.com/in/sample/extra',
  'https://www.linkedin.com/in/sample%2fother',
  'https://www.linkedin.com/in/sample\u0000other',
  'https://www.linkedin.com/in/' + 'a'.repeat(101),
];
const samples = [
  {
    first_name: '  Zoé  ',
    custom_fields: { profile_link: ' https://fr.linkedin.com/in/test-01/?trk=remove#view ' },
  },
  { linkedin: 'https://linkedin.com/in/test-02/' },
  { linkedin_url: 'https://www.linkedin.com/in/test-03#fragment' },
  {
    linkedin: 'https://linkedin.com/in/alpha',
    custom_fields: { profile_link: 'https://linkedin.com/in/beta' },
  },
  {},
  ...invalidUrls.map((profile_link) => ({ custom_fields: { profile_link } })),
];
const profileFixture = async (url, opts) => {
  const endpoint = url.pathname.split('/').pop();
  const response = (data) => Response.json({ success: true, data, additional_data: { next_cursor: null } });
  if (endpoint === 'personFields') return response([...fields, surfe]);
  if (endpoint === 'persons') {
    assert.ok(url.searchParams.get('custom_fields').split(',').includes(surfe.field_code));
    return response(samples.map((extra, i) => person(500 + i, 1, 'same@example.org', extra)));
  }
  if (endpoint === 'organizations') {
    assert.ok(!url.searchParams.get('custom_fields').includes(surfe.field_code));
    return response(data.organizations.map((o) => ({ ...o, linkedin: 'https://linkedin.com/in/wrong' })));
  }
  return fake(url, opts);
};
const imported = await collectContacts('example', profileFixture);
assert.equal(imported.contacts[0].data.firstName, 'Zoé');
assert.equal(imported.contacts[1].data.firstName, '');
assert.deepEqual(
  imported.contacts.slice(0, 3).map((row) => row.data.linkedin),
  [1, 2, 3].map((n) => 'https://www.linkedin.com/in/test-0' + n),
);
assert.ok(imported.contacts.slice(3).every((row) => row.data.linkedin === ''));
assert.ok(imported.channels.every((row) => !('linkedin' in row.data)));
assert.equal(
  Array.from(contactBatches(imported))[0].payload[0].data.linkedin,
  'https://www.linkedin.com/in/test-01',
);
const fallback = await collectContacts('example', async (url, opts) => {
  if (url.pathname.endsWith('/personFields')) return profileFixture(url, opts);
  if (url.pathname.endsWith('/persons') && url.searchParams.get('custom_fields').includes(surfe.field_code))
    return new Response(null, { status: 422 });
  return fake(url, opts);
});
assert.ok(fallback.contacts.length && fallback.contacts.every((row) => row.data.linkedin === ''));
console.log('Optional personal LinkedIn URLs, profile filters and supplied first names passed');

const via = { brand: 'R', dealRole: 'end', viaParty: 'R:distributor:org:303' };
assert.deepEqual(parseContactFilters(via), via);
assert.equal(parseContactFilters({ ...via, brand: 'V' }), null);
for (const viaParty of [
  'R:end:org:1',
  'U:reseller:person:2',
  'R:referrer:org:0',
  'R:reseller:org:9007199254740992',
])
  assert.equal(parseContactFilters({ ...via, viaParty }), null);
