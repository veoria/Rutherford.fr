// node --import tsx scripts/check-buffer.mjs. Offline, no credential or network access.
import assert from 'node:assert/strict';
import { BufferIssue, inspectBuffer, bufferChannels, readBuffer, scheduleBuffer } from '../lib/crm/buffer.ts';

const calls = [];
const replies = [];
const api = 'https://api.buffer.com';
const upload = 'https://uploads.buffer.com/uploads/url';
const sentinel = 'not-a-real-credential';
globalThis.fetch = async (url, opts) => {
  const { headers, body, method, cache, redirect, signal } = opts;
  calls.push({
    url,
    body: JSON.parse(body),
    method,
    cache,
    redirect,
    auth: headers.Authorization === 'Bearer ' + sentinel,
    timeout: !!signal,
  });
  const next = replies.shift();
  if (!next || next instanceof Error) throw new Error(sentinel);
  return next instanceof Response ? next : Response.json(next);
};
delete process.env.BUFFER_API_KEY;
delete process.env.BUFFER_CHANNELS;
const dueAt = new Date(Date.now() + 86400000).toISOString();
const post = {
  title: 'Une vidéo',
  channel: 'linkedin',
  scheduledAt: dueAt,
  mediaUrl: '',
  text: 'Impression offset\nhttps://rutherford.fr/console-validation?utm_source=linkedin&utm_medium=social',
  customer: 'NEVER_SEND',
  internal: 'NEVER_SEND',
};
const accounts = {
  R: { linkedin: 'L', instagram: 'I', tiktok: 'T', facebook: 'F', youtube: 'Y', x: 'X' },
  V: { linkedin: 'other' },
};
const schedule = (patch = {}) => scheduleBuffer('R', { ...post, ...patch });
const reject = (promise, uncertain = false) =>
  assert.rejects(
    promise,
    (error) => error instanceof BufferIssue && error.uncertain === uncertain && !error.message.includes(sentinel)
  );
assert.deepEqual(bufferChannels('R'), []);
await reject(schedule());
process.env.BUFFER_CHANNELS = JSON.stringify(accounts);
assert.deepEqual(bufferChannels('R'), []);
process.env.BUFFER_API_KEY = sentinel;
for (const raw of [
  '{',
  'null',
  '{"R":{"tiktok":"x"},"V":{"facebook":"X"}}',
  '{"R":{"facebook":" "}}',
  '{"R":{"youtube":"a","linkedin":"a"}}',
  '{"R":{"twitter":"id"}}',
  '{"R":{"x":"ok"},"S":{}}',
]) {
  process.env.BUFFER_CHANNELS = raw;
  assert.deepEqual(bufferChannels('R'), []);
  await reject(schedule());
}
process.env.BUFFER_CHANNELS = JSON.stringify(accounts);
assert.deepEqual(bufferChannels('V'), ['linkedin']);
assert.deepEqual(bufferChannels('R').sort(), Object.keys(accounts.R).sort());
await reject(scheduleBuffer('V', { ...post, channel: 'instagram' }));
await reject(readBuffer('V', 'x', 'abc'));
for (const field of [
  { channel: 'other' },
  { channel: 'tiktok' },
  { channel: 'instagram' },
  { text: '' },
  { channel: 'youtube', mediaUrl: 'https://rutherford.fr/images/photo.jpg' },
  { channel: 'tiktok', mediaUrl: 'https://rutherford.fr/images/photo.jpg', title: 'A'.repeat(91) },
  { channel: 'youtube', mediaUrl: 'https://rutherford.fr/images/test.mp4', text: '<test>' },
  { text: 'A'.repeat(3001) },
  { scheduledAt: '2020-01-01T10:00:00Z' },
  { scheduledAt: new Date(Date.now() + 30000).toISOString() },
  { scheduledAt: '2099-01-01T10:00:00' },
])
  await reject(schedule(field));
for (const url of [
  'http://rutherford.fr/images/a.jpg',
  'https://rutherford.fr/images/a.png?secret=test',
  'https://rutherford.fr/images/../private/doc.jpg',
  'https://rutherford.fr/admin/crm/a.jpg',
  'https://127.0.0.1/a.jpg',
  'https://rutherford.fr@elsewhere.org/a.jpg',
  'https://rutherford.fr/images/a.svg',
  'https://rutherford.fr/images/a.png#test',
  'https://rutherford.fr.invalid/images/a.mp4',
])
  await reject(schedule({ mediaUrl: url }));
assert.equal(calls.length, 0);

function account(fields = {}) {
  return {
    data: {
      channel: {
        id: 'L',
        service: 'linkedin',
        type: 'page',
        organizationId: 'company',
        allowedActions: ['scheduleUpdates'],
        metadata: {},
        isDisconnected: false,
        isLocked: false,
        isQueuePaused: false,
        ...fields,
      },
    },
  };
}
const identity = {
  id: 'post_1',
  channelId: 'L',
  channelService: 'linkedin',
  status: 'scheduled',
  schedulingType: 'automatic',
};
const success = (fields = {}) => ({
  data: {
    createPost: {
      __typename: 'PostActionSuccess',
      post: { ...identity, dueAt, ...fields },
    },
  },
});
for (const patch of [
  { id: 'other' },
  { service: 'twitter' },
  { isLocked: true },
  { isQueuePaused: true },
  { allowedActions: [] },
  { isDisconnected: true },
  { metadata: { defaultToReminders: true } },
]) {
  replies.push(account(patch));
  await reject(schedule());
}
replies.push(account({ id: 'I', service: 'instagram', type: 'profile' }));
await reject(schedule({ channel: 'instagram', mediaUrl: 'https://rutherford.fr/images/abc.jpg' }));
replies.push(account({ id: 'F', service: 'facebook', type: 'group' }));
await reject(schedule({ channel: 'facebook' }));
assert(calls.every(({ body }) => body.query.startsWith('query Channel')));

const mp4 = 'https://res.cloudinary.com/demo/video/upload/w_300,h_480/v1/clip.mp4';
const img = 'https://rutherford.fr/images/photo.jpg';
const image = { id: 'photo', status: 'ready', type: 'image' };
const video = { id: 'clip', status: 'ready', type: 'video' };
for (const [channel, mediaUrl, expected] of [
  ['linkedin', '', undefined],
  ['facebook', '', { facebook: { type: 'post' } }],
  ['x', '', undefined],
  ['youtube', mp4, { youtube: { type: 'short', title: post.title, categoryId: '28' } }],
  ['instagram', img, { instagram: { type: 'post', shouldShareToFeed: true } }],
  ['instagram', mp4, { instagram: { type: 'reel', shouldShareToFeed: true } }],
  ['tiktok', mp4, { tiktok: { isBrandOrganic: true } }],
  ['tiktok', img, { tiktok: { isBrandOrganic: true, title: post.title } }],
]) {
  const service = channel === 'x' ? 'twitter' : channel;
  const id = accounts.R[channel];
  replies.push(account({ id, service, type: 'business' }));
  const media = mediaUrl === mp4 ? video : image;
  if (mediaUrl) replies.push(media);
  replies.push(success({ channelId: id, channelService: service }));
  assert.deepEqual(await schedule({ channel, mediaUrl }), { id: 'post_1' });
  const input = calls.at(-1).body.variables.input;
  assert.equal(input.text, post.text);
  assert.equal(input.channelId, id);
  assert.equal(input.mode, 'customScheduled');
  assert.equal(input.schedulingType, 'automatic');
  assert.equal(input.dueAt, dueAt);
  assert.deepEqual(input.metadata, expected);
  assert.deepEqual(input.assets, mediaUrl ? [{ [media.type]: { id: media.id } }] : []);
  if (mediaUrl) {
    assert.equal(calls.at(-2).url, upload);
    assert.equal(calls.at(-2).body.url, mediaUrl);
    assert.equal(calls.at(-2).body.metadata.organizationId, 'company');
  }
}
replies.push(account({ id: 'other' }), success({ channelId: 'other' }));
await scheduleBuffer('V', post);
assert.equal(calls.at(-1).body.variables.input.channelId, 'other');
for (const err of [new Response(sentinel, { status: 422 }), image, { status: 'failed' }]) {
  replies.push(account(), err);
  await reject(schedule({ mediaUrl: mp4 }));
  assert.equal(calls.at(-1).url, upload);
}
for (const err of [
  new Error(),
  new Response(sentinel, { status: 500 }),
  { errors: [{ message: sentinel }] },
  { data: { createPost: null } },
  success({ channelId: 'other' }),
  success({ schedulingType: 'notification' }),
  success({ status: 'draft' }),
  success({ dueAt: 'invalid' }),
]) {
  const start = calls.length;
  replies.push(account(), err);
  await reject(schedule(), true);
  assert.equal(calls.length - start, 2, 'Never repeat a mutation with unknown outcome');
}
for (const err of [
  new Response(sentinel, { status: 429 }),
  { errors: [{ message: sentinel, extensions: { code: 'UNAUTHORIZED' } }] },
  { errors: [{ message: sentinel, extensions: { code: 'RATE_LIMIT_EXCEEDED' } }] },
  { data: { createPost: { __typename: 'InvalidInputError', message: sentinel } } },
]) {
  replies.push(account(), err);
  await reject(schedule());
}

function read(patch, brand = 'R') {
  replies.push({
    data: {
      post: {
        ...identity,
        status: 'sent',
        notificationStatus: null,
        metrics: null,
        externalLink: 'https://www.linkedin.com/posts/demo?tracking=ABC',
        ...patch,
      },
    },
  });
  return readBuffer(brand, 'linkedin', 'post_1');
}
for (const patch of [
  { id: 'wrong' },
  { channelService: 'twitter' },
  { channelId: 'wrong' },
  { notificationStatus: 'notified' },
  { schedulingType: 'notification' },
  { status: 'unknown' },
])
  await reject(read(patch));
await reject(read({}, 'V'));
for (const [raw, status] of [
  ['scheduled', 'scheduled'],
  ['sending', 'scheduled'],
  ['error', 'failed'],
  ['draft', 'cancelled'],
])
  assert.deepEqual(await read({ status: raw }), { status, permalink: '', metrics: {} });
assert.deepEqual(await read({}), {
  status: 'published',
  metrics: {},
  permalink: 'https://www.linkedin.com/posts/demo',
});
for (const url of [
  'https://linkedin.com.evil.example/posts/a',
  'javascript:alert(1)',
  'https://user@linkedin.com/posts/test',
  'https://www.linkedin.com/redirect?url=demo',
  'https://www.instagram.com/p/abc/',
  'https://linkedin.com/' + 'a'.repeat(1000),
])
  assert.equal((await read({ externalLink: url })).permalink, '');
const values = {
  views: 100,
  reactions: 12,
  likes: 3,
  reposts: 2,
  comments: 0,
  impressions: -1,
  reach: 30,
  clicks: 4.5,
};
const metrics = Object.entries(values).map(([type, value]) => ({ type, value, unit: 'count' }));
metrics.push({ type: 'clicks', value: 1e13, unit: 'count' });
assert.deepEqual((await read({ metrics })).metrics, { views: 100, likes: 12, shares: 2, comments: 0 });
assert(!JSON.stringify(calls).includes('NEVER_SEND'));
assert(
  calls.every(
    (c) =>
      (c.url === api || c.url === upload) &&
      c.method === 'POST' &&
      c.cache === 'no-store' &&
      c.redirect === 'error' &&
      c.auth &&
      c.timeout
  )
);
assert.equal(replies.length, 0);
console.log(
  'CRM Buffer offline · company isolation, 6 networks, assets, scheduling, ambiguous outcomes and metrics OK'
);

process.env.BUFFER_API_KEY = sentinel;
replies.push({data:{account:{organizations:[{id:'one',name:'Demo'}]}}},
  {data:{channels:[{id:'channel1',organizationId:'one',name:'Company',service:'twitter',type:'company',isDisconnected:false,isLocked:false,isQueuePaused:false,allowedActions:['scheduleUpdates']}]}}
);
assert.deepEqual(await inspectBuffer(), [{id:'channel1',organization:'Demo',name:'Company',type:'company',channel:'x',active:true}]);
assert.ok(calls.slice(-2).every(call => call.body.query.startsWith('query') && call.url === api && call.auth));
delete process.env.BUFFER_API_KEY;
await assert.rejects(inspectBuffer, BufferIssue);
