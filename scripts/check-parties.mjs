import assert from 'node:assert/strict';
import { partiesRequest as parse } from '../lib/crm/parties.ts';
const person = { id: 1, role: 'direct', entity: 'person' };
const referral = { id: 9, role: 'referrer', entity: 'org' };
const save = { action: 'save', revision: 0, brand: 'R', deal: 12, parties: [person, referral] };
assert.deepEqual(parse(save), save);
assert.deepEqual(
  parse({ ...save, parties: [{ ...person, name: 'forged', orgName: 'forged', email: 'forged' }, referral] }),
  save,
);
for (const patch of [
  { action: 'remove' },
  { brand: 'A' },
  { brand: 'U' },
  { deal: '12' },
  { deal: 0 },
  { parties: null },
  { revision: -1 },
  { revision: undefined },
  { parties: [person, person] },
  { parties: [{ ...person, id: 0 }] },
  { parties: [{ ...person, role: 'admin' }] },
  { parties: [{ ...person, entity: 'external' }] },
  { parties: Array.from({ length: 31 }, (_, i) => ({ ...person, id: i + 1 })) },
])
  assert.equal(parse({ ...save, ...patch }), null);
assert.deepEqual(parse({ action: 'list', brand: 'R' }), { action: 'list', brand: 'R' });
assert.equal(parse({ action: 'list', brand: 'V', orgId: '-1' }), null);
assert.equal(parse({ ...save, action: 'search', q: ' a ' }), null);
assert.deepEqual(parse({ ...save, action: 'search', q: ' ab ' }), {
  action: 'search',
  q: 'ab',
  brand: 'R',
  deal: 12,
});
console.log('Scoped party requests, clean payloads, duplicate checks passed');
