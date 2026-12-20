import assert from 'node:assert/strict';
import { pressTrace, pressTraces, readPressTraces } from '../lib/crm/press-traces.ts';

const row = {
  id: 'press-1', date: '2024-02-29', kind: 'lead', machine: 'Presse de démonstration',
  origin: '', seller: '', buyer: '', destination: '', evidence: 'Modèle identifié',
  next: 'Vérifier la plaque', source: 'Dossier test', orgs: [1, 2], deals: [],
};
for (const kind of ['lead', 'auction', 'lease', 'sale']) {
  const sample = { ...row, kind, buyer: 'Atelier test', deals: [3] };
  assert.deepEqual(pressTrace.parse(sample), sample);
}
for (const field of Object.keys(row)) {
  const partial = { ...row };
  delete partial[field];
  assert.equal(pressTrace.safeParse(partial).success, false, field);
}
for (const patch of [
  { id: 'a'.repeat(56) }, { id: 'A' }, { id: 'foo/bar' }, { id: '' }, { id: '-x' },
  { date: '2023-02-29' }, { kind: 'sold' }, { raw: 'private' }, { origin: null },
  { seller: 'contact@example.org' }, { source: 'See https://example.org/' }, { machine: '<html>' },
  { evidence: 'a'.repeat(601) }, { next: '   ' }, { orgs: [0] }, { deals: [1.5] }, { deals: ['2'] },
]) assert.equal(pressTrace.safeParse({ ...row, ...patch }).success, false, JSON.stringify(patch));
assert.equal(pressTraces.safeParse([row, row]).success, false);

let calls = 0;
const read = async () => {
  calls++;
  return { data: [row], error: null };
};
for (const scopes of [[], ['R'], ['V'], ['V', 'R']]) {
  assert.deepEqual(await readPressTraces(scopes, read), {});
}
assert.equal(calls, 0);
const full = ['R', 'V'];
assert.deepEqual(await readPressTraces(full, read), { traces: [row] });
assert.equal(calls, 1);
assert.deepEqual(await readPressTraces(full, async () => ({ data: [], error: null })), { traces: [] });
for (const unavailable of [
  () => { throw new Error('RPC unavailable'); },
  async () => { throw new Error('network'); },
  async () => ({ data: [row], error: { code: 'PGRST202' } }),
  async () => ({ data: null, error: null }),
  async () => ({ data: [row, { ...row, id: 'press-2', extra: 'raw notes' }], error: null }),
]) assert.deepEqual(await readPressTraces(full, unavailable), { traces: null });
console.log('CRM press traces, strict projection, scoped read and unavailable service OK');
