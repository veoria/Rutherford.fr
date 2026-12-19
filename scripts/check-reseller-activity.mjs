import assert from 'node:assert/strict';
import {
  annual,
  processInk,
  readClientFile,
  clientBook,
  canFollow,
  matchesActivity,
  clientKey,
  blankClient,
} from '../dist/checks/reseller-activity.js';

const sample = [
  { ref: 1, validated: '2025-12-29', won: '2026-01-03', po: 'A15' },
  { ref: 2, validated: '2026-01-02', won: '2026-01-03', po: ' a15 ' },
  { ref: 3, validated: '2026-03-26', won: null, source: 'X-Rite' },
  { ref: 4, won: '2026-02-01', po: 'B20' },
  { ticket: '2026-07-04' },
];
const now = annual(sample, 2026);
assert.equal(now.validations.length, 2);
assert.equal(now.converted.length, 1);
assert.equal(now.tickets.length, 1);
assert.equal(now.deals.length, 3);
assert.equal(now.orders.length, 2);
assert.equal(now.orders[0].length, 2);
assert.equal(now.rate, 50);
const prior = annual(sample, 2025);
assert.equal(prior.rate, 100);
assert.equal(prior.orders.length, 0);
assert.equal(annual([], 2026).rate, null);
assert.equal(
  annual(
    [
      { ref: 5, won: '2026-06-01' },
      { ref: 6, won: '2026-06-01' },
    ],
    2026
  ).orders.length,
  2
);

const file = blankClient('Print & Co', 'ZA');
const primary = { ...file, stages: { 3: 'quoted' }, action: 'Check proofs', due: '2026-01-30' };
const assertFile = readClientFile({ ...primary, org_id: 'not-from-the-server' });
assert.deepEqual(assertFile, primary);
assert.equal(readClientFile({ ...primary, due: '2026-02-31' }), null);
assert.equal(readClientFile({ ...primary, action: ' ' }), null);
assert.equal(readClientFile({ ...file, email: 'a@bad' }), null);
assert.equal(readClientFile({ ...file, stages: { 3: 'won' } }), null);
assert.equal(readClientFile({ ...file, stages: { unknown: 'open' } }), null);
assert.equal(clientKey(file), clientKey({ company: 'print&co ', country: 'ZA' }));
assert.notEqual(clientKey(file), clientKey({ ...file, country: 'IE' }));
assert.notEqual(clientKey(file), clientKey({ ...file, company: 'Print & Co Cape' }));
const press = { model: 'Sample 102-8', serial: 'FS000456', units: 8, format: 'B1', year: 2005 };
const row = { company: file.company, country: file.country, press, ref: 3, validated: '2025-01-01' };
const order = { ...row, ref: 4, validated: '2026-01-02', won: '2026-01-06', po: 'RG01' };
const second = { ...order, ref: 5, press: { ...press, serial: 'FS000457' } };
const ticket = { company: 'Print&Co', country: 'ZA', ticket: '2026-01-07' };
const clients = clientBook([row, order, second, ticket, { ...order, country: 'IE' }], [primary]);
assert.equal(clients.length, 2);
assert.equal(clients[0].counts.cv, 3);
assert.equal(clients[0].counts.orders.length, 1);
assert.equal(clients[0].counts.support, 1);
assert.equal(clients[0].machines.length, 2);
assert.equal(clients[0].machines[0].length, 2);
assert.equal(clients[0].related.get(3)?.ref, 4);
assert.equal(clients[1].related.size, 0);
assert.equal(clientBook([row, second], [])[0].related.size, 0);
assert.equal(clientBook([row, { ...order, won: '2024-01-01' }], [])[0].related.size, 0);
assert.equal(clientBook([row, { ...order, country: 'IE' }], [])[0].related.size, 0);

assert.equal(clients[1].file.notes, '');
assert.equal(clients[1].file.action, '');
assert.ok(matchesActivity(row, 'FS 000-456') && matchesActivity(row, '2005'));
assert.ok(!matchesActivity(row, 'FS000457'));
assert.ok(
  canFollow(row) && !canFollow(ticket) && !canFollow(order) && !canFollow({ ...row, eligibility: 'rejected' })
);
assert.equal(annual([row], 2025).converted.length, 0);
assert.equal(readClientFile({ ...file, email: 'example@gmail.coma' }), null);
assert.ok(readClientFile({ ...file, email: 'example@company.co.za' }));
for (let n = 1; n < 13; n++) assert.equal(processInk(1, n), 'K');
assert.equal([1, 2, 3, 4].map((i) => processInk(i, 4)).join(''), 'KCMY');
assert.equal([1, 2, 3, 4, 5, 6, 7].map((i) => processInk(i, 7)).join(''), 'KCMYOGV');
assert.equal(processInk(5, 6), null);
assert.equal(processInk(5, 8), null);
console.log('Reseller activity and CRM checks passed');
