import assert from 'node:assert/strict';
import { reportPosts, resultSum } from '../crm-ui/marketing-results.mjs';

const now = new Date('2026-03-31T22:30:00Z'); // 1 April in Paris, after the spring DST change.
const one = {
  id: 'a',
  channel: 'tiktok',
  status: 'published',
  scheduledAt: '2026-03-31T22:05:00Z',
  conversions: 2,
  deals: [11, 12],
  revenue: 12345,
  orders: 1,
  metrics: { views: 27, clicks: 0 },
};
const posts = [
  {
    ...one,
    id: 'b',
    channel: 'linkedin',
    scheduledAt: '2026-03-02T23:00:00Z',
    metrics: { impressions: 40 },
    conversions: 0,
    deals: [],
    revenue: null,
    orders: null,
  },
  { ...one, id: 'c', scheduledAt: '2026-03-02T22:59:59Z', revenue: -12 },
  one,
  { ...one, id: 'd', scheduledAt: null },
  ...['draft', 'approved', 'sending', 'scheduled', 'failed', 'cancelled'].map((status) => ({
    ...one,
    status,
    id: status,
  })),
];
const selection = (period, network) => reportPosts(posts, period, network, now);
const matched = selection('30');
assert.deepEqual(
  matched.map((x) => x.id),
  ['a', 'b']
);
assert.deepEqual(selection('month'), [one]);
assert.deepEqual(
  selection('year', 'tiktok').map((x) => x.id),
  ['a', 'c']
);
assert.deepEqual(
  selection('', '').map((x) => x.id),
  ['a', 'b', 'c', 'd']
);
assert.deepEqual(resultSum(matched, 'revenue'), { value: 12345, count: 1 });
assert.deepEqual(resultSum(matched, 'orders'), { value: 1, count: 1 });
assert.deepEqual(resultSum(matched, 'conversions'), { value: 2, count: 2 });
assert.deepEqual(resultSum([{ ...one, track: false, conversions: 0 }], 'conversions'), { value: null, count: 0 });
assert.deepEqual(resultSum(matched, 'clicks'), { value: 0, count: 1 });
assert.deepEqual(resultSum(matched, 'shares'), { value: null, count: 0 });
assert.deepEqual(resultSum(matched, 'views'), { value: 27, count: 1 });
assert.deepEqual(resultSum(matched, 'impressions'), { value: 40, count: 1 });
assert.deepEqual(resultSum(selection('90'), 'revenue'), { value: 12333, count: 2 });
console.log('Marketing results OK');
