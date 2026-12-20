import { buildDay, dayRequest, digest, forAgent, parisDate } from '../lib/crm/briefing.ts';
import assert from 'node:assert/strict';
import { enrich } from '../lib/crm/model.ts';
import { planDay } from '../lib/crm/day-rules.ts';

const today = '2026-04-04'; // Covers the March daylight-saving transition in Paris.
const ago = (n) => new Date(Date.parse(today) - n * 86400000).toISOString().slice(0, 10);
const row = (id = 1, extra = {}) => ({
  ...enrich(
    {
      id,
      b: 'R',
      o: id,
      t: 'Private title person@example.org',
      s: 'open',
      g: 2,
      c: 'EUR',
      v: 1200,
      a: ago(25),
      u: ago(1),
      notes: 4,
      todo: 0,
      items: 1,
      mail: 8,
    },
    {
      ref: id,
      validated: ago(7),
      eligibility: 'eligible',
      press: { model: 'Heidelberg CD 102-5 UV', units: 5, serial: 'DONT-DISCLOSE' },
    },
  ),
  roles: ['direct'],
  emailCount: 1,
  orgName: 'Test Press ' + id,
  language: 'fr',
  ...extra,
});
const offer = (id, extra = {}) => row(id, { g: 4, val: undefined, elig: undefined, u: ago(12), ...extra });
const veoria = (id, extra = {}) =>
  offer(id, { b: 'V', g: 18, press: undefined, language: 'en-GB', ...extra });
const run = (d, ...others) => planDay(d.b, today, [d, ...others]);
const one = (d, agent) => run(d).find((x) => x.agent === agent);
const campaign = (d) => one(d, 'campaigns');

const eligible = row();
assert.deepEqual(planDay('R', '2026-02-31', [eligible]), []);
assert.deepEqual(planDay('V', today, [eligible]), []);
assert.deepEqual(run(row(1, { s: 'lost' })), []);
assert.deepEqual(run(row(1, { a: ago(400), u: ago(366), val: ago(390) })), []);
const sales = one(eligible, 'sales');
assert.equal(sales.id, 'sales:1');
assert.equal(sales.days, 7);
assert.match(sales.reason, /Demande .*7 jours/);
assert.doesNotMatch(sales.reason, /sans (?:réponse|activité)|éligible depuis/i);
for (const days of [6, 91, -1]) {
  const d = row(1, { val: ago(days) });
  assert.equal(one(d, 'sales'), undefined);
  assert.equal(campaign(d), undefined);
}
assert.equal(one(row(1, { a: ago(90), val: ago(90) }), 'sales').days, 90);
assert.equal(one(row(1, { elig: 'rejected' }), 'sales'), undefined);
assert.equal(one(row(1, { elig: 'review' }), 'sales'), undefined);
assert.equal(one(row(1, { todo: 1 }), 'sales'), undefined);
assert.equal(campaign(row(1, { todo: 1 })), undefined);
for (const g of [4, 5, 6]) assert.ok(one(offer(2, { g }), 'sales'));
for (const g of [15, 16, 17, 18, 19, 20]) assert.ok(one(veoria(2, { g }), 'sales'));
for (const d of [row(3, { po: 'PRIVATE-PO' }), row(3, { g: 13 }), row(3, { g: 14 }), veoria(3, { g: 20 })]) {
  assert.match(one(d, 'sales').title, /commande/i);
  assert.equal(campaign(d), undefined);
  assert.doesNotMatch(JSON.stringify(run(d)), /PRIVATE-PO/);
}
const fr = campaign(eligible);
assert.deepEqual(fr.filters, { dealRole: 'end', linkedDeal: '1' });
assert.match(fr.draft.body, /Heidelberg CD 102/);
assert.match(fr.draft.body, /encrage/);
assert.match(fr.draft.body, /\{\{prenom\}\}/);
const en = campaign(veoria(5));
assert.match(en.draft.body, /substrate/);
assert.match(en.draft.linkedin, /inline colour/);
for (const copy of [
  fr,
  en,
  campaign(offer(5, { language: 'English' })),
  campaign(veoria(5, { language: 'français' })),
]) {
  assert.ok(copy.draft.subject.length <= 160);
  assert.ok(copy.draft.linkedin.length <= 200);
  assert.match(copy.draft.body, /\?/);
}
const unsafe = row(7, {
  orgName: 'contact@example.org',
  press: { model: 'Unknown email@example.org', serial: 'PRIVATE' },
  partnerHint: 'someone@example.org',
});
assert.doesNotMatch(
  JSON.stringify([...run(unsafe), ...run(eligible)]),
  /@|PRIVATE|DONT-DISCLOSE|Private title/,
);
for (const options of [
  { roles: [] },
  { emailCount: 0 },
  { emailCount: -1 },
  { language: 'Non renseignée' },
  { language: 'Español' },
  { o: null },
  { press: { check: true } },
]) {
  const item = campaign(row(6, options));
  assert.equal(item.filters, undefined);
  assert.ok(item.draft && /interne/.test(item.title));
}
for (const hints of [
  { roles: ['end', 'reseller'] },
  { roles: ['direct', 'referrer'] },
  { roles: ['end', 'distributor'] },
  { src: 'X-Rite' },
  { country: 'South Africa' },
  { partnerHint: 'Known dealer' },
]) {
  const item = campaign(row(8, hints));
  assert.equal(item.filters, undefined);
  assert.match(item.draft.body, /partenaire/);
  assert.doesNotMatch(item.draft.body, /Bonjour|\{\{prenom\}\}/);
}
assert.match(one(row(8, { roles: [], country: 'South Africa' }), 'network').next, /Digital View/);
assert.doesNotMatch(one(row(8, { roles: [], country: 'Canada' }), 'network').next, /Digital View/);

for (const other of [row(2, { o: 1 }), row(2, { o: 1, todo: 1 }), row(2, { o: 1, s: 'won', w: ago(12) })]) {
  const items = run(eligible, other);
  assert.ok(items.every((x) => !x.filters));
  const links = items.filter((x) => x.agent === 'network');
  assert.equal(links.length, 1);
  assert.deepEqual([links[0].deal, ...links[0].related].sort(), [1, 2]);
}
assert.ok(run(eligible, veoria(2, { o: 1, s: 'won', w: ago(1) })).some((x) => x.filters));
assert.ok(run(eligible, row(2, { o: 1, s: 'won', w: ago(140), a: ago(150) })).some((x) => x.filters));
const many = Object.freeze(
  Array.from({ length: 60 }, (_, i) => Object.freeze(row(i + 1, { roles: ['end'] }))),
);
const items = planDay('R', today, [...many, many[0]]);
assert.deepEqual(items, planDay('R', today, [...many].reverse()));
assert.equal(new Set(items.map((x) => x.id)).size, items.length);
assert.equal(items.filter((x) => x.priority === 1).length, 5);
assert.equal(new Set(items.slice(0, 5).map((x) => x.deal)).size, 5);
assert.ok(items.every((x, i) => !i || x.priority >= items[i - 1].priority));
for (const agent of ['sales', 'network', 'campaigns'])
  assert.equal(items.filter((x) => x.agent === agent).length, 25);
assert.ok(items.every((item) => !item.filters || item.filters.linkedDeal === String(item.deal)));
console.log('Daily suggestions, sales windows, role checks and bilingual drafts passed');

const instant = new Date(today + 'T12:00:00Z');
const input = {
  brand: 'R',
  asOf: instant.toISOString(),
  contactsAt: instant.toISOString(),
  deals: [row(1, { orgName: 'Private Org', t: 'Untrusted text' })],
  actions: {},
};
const records = new Map([
  [
    1,
    {
      ref: 1,
      validated: ago(9),
      eligibility: 'eligible',
      press: { model: 'Manroland Manroland R706 HiPrint — Private', serial: 'PRIVATE_SERIAL' },
    },
  ],
]);
const list = buildDay('R', input, records, instant);
const output = forAgent(list, 'R', 'campaigns');
assert.match(output.results[0].draft.body, /Manroland R706 HiPrint/);
assert.doesNotMatch(JSON.stringify(output), /private|Untrusted/i);
assert.equal(forAgent(list, 'R', 'sales', 100).total, 0);
assert.throws(() => buildDay('V', input, records, instant));
const stale = buildDay('R', { ...input, contactsAt: null }, records, instant);
assert.ok(stale.stale && stale.items.every((i) => !i.filters && !i.draft));
assert.throws(() => digest(stale, null));
assert.ok(
  !/orgName|Private|@|draft":|email|address|receiver/.test(JSON.stringify(digest(list, input.contactsAt))),
);
assert.equal(
  forAgent(buildDay('R', { ...input, actions: { 'sales:1': 'done' } }, records, instant), 'R', 'sales').total,
  0,
);
assert.equal(parisDate(new Date('2026-07-14T22:30:00Z')), '2026-07-15');
for (const q of [
  { brand: 'A', action: 'list' },
  { brand: 'R', action: 'list', actor: 'injected' },
  { brand: 'R', action: 'send' },
  { brand: 'V', action: 'later', deal: 2, id: 'sales:1' },
])
  assert.equal(dayRequest(q), null);
assert.ok(dayRequest({ brand: 'R', action: 'reopen', deal: 1, id: 'sales:1' }));
assert.ok(!campaign(row(1, { roles: ['end'] })).filters);
console.log('Day API, aging, review gating, privacy and projections passed');

const first = Object.fromEntries(items.map((i) => [i.id, 'done']));
const next = planDay('R', today, many, first).filter((i) => !first[i.id]);
assert.equal(next.length, 75);
assert.equal(next.filter((i) => i.priority === 1).length, 5);
