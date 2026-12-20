import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  canReadArchives, filterSales, journalSummary, maxArchiveBytes, parseArchive,
} from '../crm-ui/archives.mjs';

for (const scopes of [undefined, [], ['R'], ['V'], ['R', 'R'], ['V', 'V'], ['R', 'V', 'X']])
  assert.equal(canReadArchives(scopes), false);
for (const scopes of [['R', 'V'], ['V', 'R']]) assert.equal(canReadArchives(scopes), true);

// Fictional references only. The test never opens a CRM export.
const demo = {
  format: 'plf-cogilog-1',
  company: 'PLF DAVID',
  sales: [
    { ref: 'FA189998', year: 2018, type: 'invoice', orders: ['00001', '0000002'], ids: [123] },
    { ref: 'AV239999', year: 2023, type: 'credit_note', orders: [], ids: [] },
  ],
  journals: [
    { year: 2021, code: 'VE', count: 2, debit: 0.1, credit: 0.1 },
    { year: 2018, code: 'B1', count: 3, debit: 0.2, credit: 0.2 },
  ],
};
const parse = (data) => parseArchive(Buffer.from(JSON.stringify(data)));
const { sales, journals } = parse(demo);
assert.equal(filterSales(sales, '', 'av-239999')[0].type, 'credit_note');
assert.equal(filterSales(sales, '', '00001')[0].orders[0], '00001');
assert.equal(filterSales(sales, '', '123')[0].year, 2018);
assert.equal(filterSales(sales, '2018', '239999').length, 0);
assert.deepEqual(journalSummary(journals, '').total, { count: 5, debit: 0.3, credit: 0.3 });
assert.equal(journalSummary(journals, '2021').total.count, 2);
assert.equal(journalSummary(journals, '2023').total, null);
assert.throws(() => parseArchive(Buffer.from('not JSON')));
assert.throws(() => parseArchive(Buffer.alloc(maxArchiveBytes + 1)));
for (const override of [
  { format: 'other' }, { company: 'other' }, { source: 'forbidden' }, { sales: null },
  { journals: {} }, { sales: [], journals: [] }, { sales: Array(10001).fill(demo.sales[0]) },
  { sales: [...demo.sales, demo.sales[0]] }, { journals: [...demo.journals, demo.journals[0]] },
]) assert.throws(() => parse({ ...demo, ...override }));
for (const override of [
  { ref: 'FA1899900' }, { ref: 'FA179999', year: 2017 }, { type: 'credit_note' }, { year: 2022 },
  { year: '2018' }, { orders: [12345] }, { orders: ['12345', '12345'] }, { orders: ['https://example.test'] },
  { ids: [0] }, { ids: [1.01] }, { ids: [Number.MAX_SAFE_INTEGER + 1] }, { customer: 'forbidden' },
]) assert.throws(() => parse({ ...demo, sales: [{ ...demo.sales[0], ...override }] }));
for (const override of [
  { code: 'PAIE' }, { code: 'OTHER' }, { year: 2023 }, { year: 2017 }, { entries: [] }, { account: 'forbidden' },
  { count: 0 }, { count: 1.5 }, { count: 1e10 }, { debit: -1 }, { debit: 1.001 }, { debit: 1e12 },
  { credit: null }, { credit: '12' },
]) assert.throws(() => parse({ ...demo, journals: [{ ...demo.journals[0], ...override }] }));

for (const file of ['archives.jsx', 'archives.mjs', 'archives.css']) {
  const code = readFileSync(new URL('../crm-ui/' + file, import.meta.url), 'utf8');
  assert.doesNotMatch(code, /\b(fetch|sendBeacon|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|caches|cookie|postMessage|dangerouslySetInnerHTML|href|src)\b|url\s*\(|console\./);
}
console.log('Archive access, strict JSON, local search and journal checks passed');
