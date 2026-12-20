import assert from 'node:assert/strict';
import { billingInfo } from '../lib/crm/order-notes.ts';
import { orderLinks } from '../crm-ui/order-links.mjs';
const a = { b: 'R', id: 11, po: 'PO-01', s: 'open' };
const b = { b: 'R', id: 12, po: ' po-01 ', s: 'won' };
const c = { b: 'R', id: 13, po: 'PO-02', s: 'won' };
const d = { b: 'V', id: 14, po: 'PO-01' };
const e = { b: 'R', id: 15, po: 'PO-01' };
const deals = [a, b, c, d, e, { b: 'R', id: 16, po: 'PO-1' }];
const note = {
  company: 'R',
  po: 'PO-01',
  invoice: 'INV',
  issuer: 'Example',
  invoiced_on: '2024-12-01',
  checked_on: '2026-03-01',
  included: [12, 13],
  replaced: [11],
  note: 'Checked with original invoice',
};
assert.deepEqual(billingInfo(['V'], deals, [note]).orderNotes, []);
assert.equal(billingInfo(['V'], deals, [note]).billingGuide, undefined);
assert.deepEqual(billingInfo(['R'], [e], [note]).orderNotes, []);
assert.equal(billingInfo(['R'], deals, null).orderNotes, null);
const info = billingInfo(['R', 'V'], deals, [note]);
assert.equal(info.orderNotes.length, 1);
assert.ok(info.billingGuide);
const { matches, evidence, byId } = orderLinks(a, deals, info.orderNotes);
assert.deepEqual(matches, [a, b, e]);
assert(!byId.has(14));
assert.equal(evidence[0].replaced[0], 11);
assert.deepEqual(evidence[0].included, [12, 13]);
assert.equal(orderLinks(c, deals, info.orderNotes).evidence[0].invoice, 'INV');
assert.deepEqual(orderLinks(e, deals, info.orderNotes).evidence, []);
assert.deepEqual(orderLinks(d, deals, info.orderNotes).evidence, []);
assert.deepEqual(orderLinks({ b: 'R', po: ' ' }, [{ b: 'R', po: '' }], null).matches, []);
assert.equal(a.s, 'open');
console.log('Order references, invoice ID membership, replacements and company boundaries passed');
