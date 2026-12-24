import assert from 'node:assert/strict';
import { available, companyData, collectPages, navigation } from '../crm-ui/team-model.mjs';
import { previewTarget, previewCommand } from '../crm-ui/team-preview.mjs';
import { measure } from '../crm-ui/sales-overview.mjs';
const id = 'a032ca8c-e81b-46c7-b0a2-29b0604643db';
const target = { id, revision: 7 };
assert.deepEqual(previewTarget('#' + id + ':7'), target);
assert.deepEqual(previewTarget('#' + id + ':7/orders'), target);
for (const fragment of ['', '#bad', '#' + id, '#' + id + ':0', '#' + id + ':7?email=test']) {
  assert.equal(previewTarget(fragment), null);
}
assert.deepEqual(previewCommand(target, { action: 'me' }), { ...target, action: 'me' });
assert.throws(() => previewCommand(null, { action: 'me' }));
assert.throws(() => previewCommand(target, { action: 'workspace', revision: 8 }));
for (const action of ['draft', 'save', 'disconnect', 'revoke', 'search', 'dayStatus', 'acquisitionStatus', 'suggest', 'decide']) {
  assert.throws(() => previewCommand(target, { action }));
}
for (const action of ['day', 'overview', 'acquisition', 'ideas']) {
  const cmd = { action, revision: 7, brand: 'R' };
  assert.deepEqual(previewCommand(target, cmd), { ...cmd, id });
  assert.throws(() => previewCommand(target, { ...cmd, revision: 6 }));
}
const grants = {
  R: { permissions: ['sales', 'technical', 'drafts'] },
  V: { permissions: ['contacts', 'technical'] },
};
assert.deepEqual(navigation(available(grants, 'V')), ['home', 'org', 'contacts', 'academy', 'ideas']);
assert.deepEqual(navigation(available(grants, 'R')), [
  'day',
  'home',
  'pipeline',
  'org',
  'val',
  'press',
  'support',
  'academy',
  'ideas',
]);
assert.deepEqual(navigation(['sales'], true), ['day', 'home', 'pipeline', 'org', 'shared', 'academy', 'ideas']);
assert.deepEqual(navigation(['marketing', 'drafts']), ['home', 'marketing', 'academy', 'ideas']);
assert.deepEqual(navigation(['orders']), ['home', 'org', 'orders', 'academy', 'ideas']);
const helpers = {
  fr: (v) => v,
  norm: (v) => v.toLowerCase(),
  stages: { 1: 'Prospection' },
  status: { open: 'Ouverte' },
};
const row = { id: 50, o: 63, name: 'Demo', country: 'FR', g: 1, s: 'open', a: '2026-03-10', u: '2026-11-02' };
const separate = companyData('R', {
  sales: [{ ...row, country: 'Italie', orgCountry: 'France' }],
  orders: [{ ...row, country: 'Suisse', orgCountry: 'France', w: '2026-03-11' }],
}, helpers);
assert.equal(separate.orgs[63].country, 'France');
assert.equal(separate.ds[0].country, 'Italie');
assert.equal(separate.orders[0].country, 'Suisse');
const facts = [
  row,
  { ...row, id: 51, s: 'won', a: '2025-01-03', w: '2026-05-03', v: 112, c: 'EUR' },
  { ...row, id: 52, s: 'lost', l: '2026-05-05' },
  { ...row, id: 53, s: 'won', w: '2026-07-12', v: 200, c: 'USD' },
  { ...row, id: 54, s: 'won', w: '2025-12-11', a: '2025-12-10', v: 300, c: 'EUR' },
  { ...row, id: 55, s: 'won', w: '2026-03-01', v: 225, c: 'USD' },
];
const teamRows = companyData(
  'R',
  {
    sales: facts.map(({ v, c, w, l, ...x }) => x),
    overview: {
      closed: facts.filter((x) => x.s !== 'open').map(({ id, w, l }) => ({ id, w, l })),
      shared: [63, 200],
    },
  },
  helpers
);
assert.equal(teamRows.shared.length, 1);
const through = '2026-06-02';
const adminTotals = measure(facts, '2026', 'EUR', through);
const staffTotals = measure(teamRows.ds, '2026', undefined, through);
assert.equal(adminTotals.values[0], 112);
assert.equal(staffTotals.values[0], 1);
assert.deepEqual(adminTotals.values.slice(1), staffTotals.values.slice(1));
assert.deepEqual(staffTotals.values.slice(1, 3), [4, 2]);
assert.equal(staffTotals.values[3], 200 / 3);
assert.equal(measure(facts, '2025', 'EUR', through, '2026').values[2], 0);
assert.equal(measure(facts, '2025', 'EUR', through).values[2], 1);
const contact = { orgName: row.name, orgId: 63, name: 'Example', country: 'FR', kind: 'client' };
const demo = companyData(
  'R',
  {
    sales: [row],
    contacts: [
      contact,
      { ...contact, name: 'Other', orgId: 87 },
      { ...contact, name: 'Unassigned', orgId: null },
    ],
    orders: [
      { ...row, w: '2026-12-01', po: '101' },
      { ...row, id: 51, w: '2026-12-01', po: '101' },
    ],
    technical: [
      { ref: '50', company: 'Demo', state: 'Éligible', date: '2026-04-04', machine: 'Example 5' },
      { ref: '50', company: 'Demo', state: 'Support', date: '2026-04-05' },
    ],
  },
  helpers
);
assert.equal(demo.orgs[63].contacts.length, 1);
assert.equal(demo.orgs[63].orders.length, 2);
assert.equal(demo.orgs[87].deals.length, 0);
assert.equal(demo.organizations.length, 2);
assert.equal(demo.validationsByDeal.get(50).state, 'Éligible');
assert.equal(demo.press.length, 1);
assert.equal(demo.support.length, 1);
const other = companyData('V', { sales: [{ ...row, name: 'Independent' }] }, helpers);
assert.equal(other.byId.get(50).t, 'Independent');
assert.equal(other.orgs[63].contacts.length, 0);
assert.equal(other.orderById.size, 0);
assert.equal(other.validationsByDeal.size, 0);
const { signal } = new AbortController();
const pages = await collectPages(
  async (offset) => ({ total: 501, rows: Array(offset === 0 ? 500 : 1).fill(offset) }),
  signal
);
assert.equal(pages.length, 501);
assert.equal(pages.at(-1), 500);
await assert.rejects(collectPages(async () => ({ total: 500, rows: [] }), signal));
await assert.rejects(
  collectPages(
    async (offset) => ({ total: offset === 0 ? 501 : 502, rows: Array(offset === 0 ? 500 : 2) }),
    signal
  )
);
await assert.rejects(collectPages(async () => ({ total: 0, rows: [] }), AbortSignal.abort()));
console.log('CRM shared workspace: navigation, scoped links, pagination and interruption OK');
