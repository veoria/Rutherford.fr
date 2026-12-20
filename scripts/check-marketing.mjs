import assert from 'node:assert/strict';
import { marketingRequest, socialAttribution, revenueByPost } from '../lib/crm/marketing.ts';
import {
  copyFor,
  socialLink,
  scheduleTime,
  parisTime,
  permalinkAllowed,
  mediaAllowed,
} from '../lib/crm/marketing-content.ts';
const id = crypto.randomUUID();
const ref = { id, brand: 'R', revision: 2 };
const approval = { ...ref, action: 'approve', confirm: true };
const content = {
  title: 'Titre',
  channel: 'linkedin',
  language: 'en',
  text: 'Press check',
  scheduledAt: null,
  track: true,
  mediaUrl: '',
};
const valid = (x) => marketingRequest.safeParse(x).success;
assert(valid(approval));
assert(valid({ ...ref, action: 'save', content }));
assert(valid({ ...approval, action: 'schedule' }));
for (const bad of [
  { confirm: false },
  { brand: 'A' },
  { revision: 0 },
  { text: 'injected' },
  { content },
  { action: 'claim' },
  { action: 'settle' },
  { action: 'sync' },
  { action: 'lookup' },
])
  assert(!valid({ ...approval, ...bad }));
assert(!valid({ ...ref, action: 'save', content: { ...content, providerId: 'private' } }));
assert(
  !valid({
    ...ref,
    action: 'record',
    metrics: { views: -1 },
    channel: 'x',
    permalink: 'https://x.com/1',
    confirm: true,
  })
);
const href = socialLink('R', id, 'linkedin');
assert.equal(copyFor('R', id, content), 'Press check\n\n' + href);
assert.equal(copyFor('V', id, { ...content, track: false }), 'Press check');
assert.equal(new URL(socialLink('V', id, 'x')).hostname, 'veoria.com');
const attribution = Object.fromEntries([...new URL(href).searchParams].map(([k, v]) => [k.slice(4), v]));
assert.deepEqual(socialAttribution(attribution), { post: id, network: 'linkedin' });
for (const bad of [{ source: 'n/a' }, { content: '1' }, { medium: 'other' }, { campaign: 'different' }])
  assert(!socialAttribution({ ...attribution, ...bad }));
for (const url of [
  'https://rutherford.fr/admin/crm/x.jpg',
  'https://rutherford.fr/images/../x.jpg',
  'https://rutherford.fr/images/a.jpg?key=secret',
  'http://10.0.0.1/x.jpg',
])
  assert(!mediaAllowed(url));
assert(!permalinkAllowed('x', 'https://x.com@evil.com/1'));
assert(!permalinkAllowed('facebook', 'https://www.facebook.com/l.php?u=external'));
assert(permalinkAllowed('youtube', 'https://www.youtube.com/watch?v=abc3456789'));
assert.equal(scheduleTime('2026-03-29T02:30'), null);
assert.equal(scheduleTime('2026-10-25T02:30'), null);
assert.equal(scheduleTime('2026-12-15T10:15'), '2026-12-15T09:15:00.000Z');
assert.equal(parisTime('2026-06-15T23:15:00.000Z'), '2026-06-16T01:15');
const line = (doc, ht, ids, orders = []) => ({ doc, issuer: 'RUTHERFORD', ht, ids, orders });
assert.deepEqual(
  revenueByPost(
    [
      { id: 'A', deals: [1, 2, 4] },
      { id: 'B', deals: [3, 4] },
    ],
    {
      rows: [
        line('1', 5000, [1, 2], ['PO125']),
        line('2', -800, [1], ['125']),
        line('3', 100, [2, 3]),
        line('4', 50, [4]),
        line('5', 450, [3, 10]),
        line('6', 456, [2]),
        line('6', 789, [3]),
        line('7', 400, [3]),
        line('7', 400, []),
      ],
    }
  ),
  [
    { revenue: 4200, orders: 1 },
    { revenue: null, orders: null },
  ]
);
assert.deepEqual(
  revenueByPost(
    [
      { id: 'A', deals: [1] },
      { id: 'B', deals: [2] },
    ],
    { rows: [line('1', 1200, [1], ['PO25']), { ...line('2', 1000, [2], ['PO-25']), issuer: 'PLF DAVID' }] }
  ),
  [
    { revenue: 1200, orders: 1 },
    { revenue: 1000, orders: 1 },
  ]
);
console.log('Marketing · validation, Paris time, UTM and shared invoices OK');
