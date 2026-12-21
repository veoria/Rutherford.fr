import assert from 'node:assert/strict';
import { campaignRequest as parse } from '../lib/crm/campaigns.ts';
const id = '22222222-1111-4333-8444-555555555555';
const action = {
  id,
  brand: 'V',
  action: 'approve',
  revision: 1,
  person: 100,
  text: 'Bonjour',
  connected: false,
};
assert.deepEqual(parse(action), action);
for (const patch of [
  { brand: 'A' },
  { brand: 'U' },
  { action: 'send' },
  { revision: 0 },
  { text: '{{prenom}}' },
  { connected: null },
  { person: 0 },
  { text: ' ' },
  { text: 'x'.repeat(3001) },
]) {
  assert.equal(parse({ ...action, ...patch }), null);
}
const step = { channel: 'invite', delay: 0, subject: '', body: 'Bonjour {{prenom}}' };
const draft = {
  brand: 'R',
  action: 'save',
  name: 'Test',
  filters: { role: 'end', hasLinkedin: '1' },
  steps: [step],
};
assert.deepEqual(parse(draft), draft);
const invite = { ...step, assignee: id };
const chain = { ...draft, steps: [invite, { ...invite, channel: 'linkedin', delay: 2 }] };
assert.deepEqual(parse(chain), chain);
for (const patch of [
  { steps: [invite, { ...step, channel: 'linkedin' }] },
  { steps: [invite, { ...step, channel: 'linkedin', assignee: '11111111-2222-4333-8444-555555555555' }] },
  { steps: [{ ...step, assignee: 'unknown' }] },
  { steps: [{ ...step, assignee: null }] },
  { filters: { brand: 'V' } },
  { filters: { assignment: 'unassigned' } },
  { filters: { hasLinkedin: 'x' } },
  { steps: [] },
  { steps: [{ ...step, delay: 1 }] },
  { steps: [{ ...step, body: 'a'.repeat(201) }] },
  { steps: [{ ...step, channel: 'other' }] },
  { steps: Array(9).fill(step) },
]) {
  assert.equal(parse({ ...draft, ...patch }), null);
}
assert.equal(parse({ ...action, action: 'prepare' }), null);
const prepare = { id, brand: 'V', action: 'prepare', revision: 1, asOf: '2026-03-01T10:00:00Z' };
assert.deepEqual(parse(prepare), prepare);
const scoped = { ...prepare, audienceRevision: '0abc'.repeat(16) };
assert.deepEqual(parse(scoped), scoped);
for (const audienceRevision of [null, 1, 'x'.repeat(64), 'a'.repeat(63), 'a'.repeat(65)]) {
  assert.equal(parse({ ...prepare, audienceRevision }), null);
}
console.log('Campaign commands, input limits and LinkedIn review passed');
