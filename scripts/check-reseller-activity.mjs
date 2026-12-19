import assert from 'node:assert/strict';
import { annual } from '../dist/checks/reseller-activity.js';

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
assert.equal(annual([{ref: 5,won:'2026-06-01'},{ref: 6,won:'2026-06-01'}],2026).orders.length,2);
console.log('Reseller activity checks passed');
