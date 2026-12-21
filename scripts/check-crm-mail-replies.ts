import assert from 'node:assert/strict';
import test from 'node:test';
import { checkMailReplies, MailCheckError, MailPermissionError, type MailWatch } from '../lib/crm/mail-replies';

// All messages are synthetic. Every check uses a local replacement for fetch.
const origin = 'https://graph.microsoft.com';
const sentPath = '/v1.0/me/mailFolders/sentitems/messages';
const threadPath = '/v1.0/me/messages';
const watch = {
  key: 'first', sentAt: '2021-01-02T10:00:00Z', subject: 'Print setup',
  email: 'print@example.test', mailbox: 'operator@example.test',
};
const person = (address: string) => ({ emailAddress: { address } });
const customer = person(watch.email.toUpperCase());
const outbound = {
  from: person(watch.mailbox), subject: watch.subject, sentDateTime: '2021-01-02T09:55:00Z',
  toRecipients: [customer], ccRecipients: [], bccRecipients: [], isDraft: false,
  conversationId: 'aa+xx/Z=', internetMessageId: '<message1@example.test>',
};
const response = {
  id: 'B1=', from: customer, sender: customer, conversationId: outbound.conversationId,
  subject: 'Re: ' + watch.subject, receivedDateTime: '2021-01-02T09:58:00Z', isDraft: false,
};
const parent = { name: 'In-Reply-To', value: outbound.internetMessageId };
const wrap = (...value: unknown[]) => ({ value });
const header = (...internetMessageHeaders: unknown[]) => ({ id: response.id, internetMessageHeaders });
const full = [wrap(outbound), wrap(response), header(parent)];
type Fixture = unknown | ((url: URL) => unknown);
const run = async (fixtures: Fixture[], tasks: MailWatch[] = [watch], signal = new AbortController().signal) => {
  const requests: URL[] = [];
  const original = globalThis.fetch;
  let issue: unknown;
  globalThis.fetch = async (input, init) => {
    try {
      const url = new URL(String(input));
      requests.push(url);
      assert.equal(url.origin, origin);
      assert.equal(url.username + url.password + url.hash, '');
      assert.equal(init?.method, 'GET');
      assert.equal(init?.cache, 'no-store');
      assert.equal(init?.redirect, 'error');
      assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer mock-token');
      assert.ok(init?.signal);
      assert.ok(url.pathname.startsWith('/v1.0/me/'));
      assert.doesNotMatch(url.searchParams.get('$select') || '', /body|preview|attachments|extended|unique/i);
      assert.doesNotMatch(decodeURIComponent(url.href), /example\.test|print(\+| )setup|mock-token/i);
      const item = fixtures[requests.length - 1];
      assert.ok(item, 'unexpected request');
      const data = typeof item === 'function' ? item(url) : item;
      if (data instanceof Error) return Promise.reject(data);
      if (data instanceof Response) return data;
      return Response.json(data);
    } catch (e) {
      issue = e;
      throw e;
    }
  };
  try {
    return await checkMailReplies('mock-token', tasks, signal);
  } finally {
    globalThis.fetch = original;
    if (issue) throw issue;
    assert.equal(requests.length, fixtures.length);
  }
};

test('one direct answer, including a reply received before manual confirmation', async () => {
  assert.deepEqual(await run([
    (url: URL) => {
      assert.equal(url.pathname, sentPath);
      assert.equal(url.searchParams.get('$filter'),
        'sentDateTime ge 2021-01-02T08:00:00.000Z and sentDateTime le 2021-01-02T10:02:00.000Z');
      return wrap(outbound);
    },
    (url: URL) => {
      assert.equal(url.pathname, threadPath);
      assert.equal(url.searchParams.get('$filter'),
        "receivedDateTime gt 2021-01-02T09:55:00.000Z and conversationId eq 'aa+xx/Z='");
      return wrap(response, response);
    },
    (url: URL) => {
      assert.equal(url.pathname, threadPath + '/B1%3D');
      assert.equal(url.searchParams.get('$select'), 'internetMessageHeaders');
      return header({ name: 'Auto-Submitted', value: 'no' }, { ...parent, name: 'IN-REPLY-TO' });
    },
  ]), ['first']);
  const refs = { name: 'References', value: '<ancestor@example.test>\r\n ' + parent.value };
  assert.deepEqual(await run([wrap(outbound), wrap(response), header(refs)]), ['first']);
  assert.deepEqual(await run([], []), []);
});

test('consent clamps both Graph lookups, including PostgreSQL sub-millisecond timestamps', async () => {
  const task = { ...watch, consentedAt: '2021-01-02T10:52:00.000008+01:00' };
  assert.deepEqual(await run([
    (url: URL) => {
      assert.equal(url.searchParams.get('$filter'),
        'sentDateTime ge 2021-01-02T09:52:00.001Z and sentDateTime le 2021-01-02T10:02:00.000Z');
      return wrap(outbound);
    },
    (url: URL) => {
      assert.equal(url.searchParams.get('$filter'),
        "receivedDateTime gt 2021-01-02T09:55:00.000Z and conversationId eq 'aa+xx/Z='");
      return wrap(response);
    },
    header(parent),
  ], [task]), ['first']);
  const early = { ...outbound, sentDateTime: '2021-01-02T09:52:00.000Z' };
  assert.deepEqual(await run([wrap(early)], [task]), []);
  assert.deepEqual(await run([], [{ ...task, consentedAt: '2021-01-02T10:00:01Z' }]), []);
  await assert.rejects(run([], [{ ...task, consentedAt: 'not-an-iso-date' }]), MailCheckError);
});

test('401/403 invalidate the entire check even on a later page or header request', async () => {
  for (const status of [401, 403]) {
    for (const previous of [[], [wrap(outbound)], [wrap(outbound), wrap(response)]]) {
      await assert.rejects(run([...previous, new Response('mock-token', { status })]),
        (err: unknown) => err instanceof MailPermissionError && !String(err).includes('mock-token'));
    }
    const sent = { ...outbound, subject: 'Other', conversationId: 'other' };
    const work = [watch, { ...watch, subject: sent.subject, key: 'other' }];
    await assert.rejects(run([wrap(outbound, sent), wrap(response), header(parent), new Response(null, { status })],
      work), MailPermissionError);
  }
});

test('ambiguous outbound, another mailbox, campaign, recipient or time cannot match', async () => {
  for (const patch of [
    { isDraft: true }, { from: person('other@example.test') }, { subject: 'Changed' },
    { toRecipients: [person('other@example.test')] }, { toRecipients: [customer, customer] },
    { ccRecipients: [customer] }, { bccRecipients: [customer] }, { internetMessageId: null },
    { sentDateTime: '2021-01-02T07:59:59Z' }, { sentDateTime: '2021-01-02T10:02:01Z' },
    { conversationId: "' or subject eq '" },
  ]) assert.deepEqual(await run([wrap({ ...outbound, ...patch })]), []);
  assert.deepEqual(await run([wrap(outbound, outbound)]), []);
  assert.deepEqual(await run([wrap(outbound)], [watch, { ...watch, key: 'other' }]), []);
  assert.deepEqual(await run([], [{ ...watch, subject: 'Bonjour {{prenom}}' }]), []);
});

test('no false stop on messages from others, earlier mail, drafts, auto replies or receipts', async () => {
  const other = person('other@example.test');
  const ignored = [
    { isDraft: true }, { from: other }, { sender: other }, { conversationId: 'different' },
    { receivedDateTime: outbound.sentDateTime }, { receivedDateTime: null },
    { subject: 'Automatic reply: Print setup' }, { subject: 'Réponse automatique : devis' },
    { subject: 'Read: Order' },
  ];
  assert.deepEqual(await run([wrap(outbound), wrap(...ignored.map((patch) => ({ ...response, ...patch })))]), []);
  for (const [name, value] of [
    ['Auto-Submitted', 'auto-generated'], ['Auto-Submitted', 'auto-replied'],
    ['Content-Type', 'multipart/report; report-type=delivery-status'], ['Return-Path', '<>'],
    ['X-Autoreply', 'yes'], ['Precedence', 'bulk'], ['Authentication-Results', 'dmarc=fail'],
  ]) assert.deepEqual(await run([wrap(outbound), wrap(response), header(parent, { name, value })]), []);
  for (const headers of [
    [{ name: 'Subject', value: 'Re: Print setup' }],
    [parent, parent], [{ name: 'References', value: parent.value + ' <different@example.test>' }],
    [{ name: 'References', value: parent.value }, { ...parent, value: '<different@example.test>' }],
  ]) assert.deepEqual(await run([wrap(outbound), wrap(response), header(...headers)]), []);
});

test('merge overlapping windows and fetch one thread for distinct steps', async () => {
  const second = { ...watch, key: 'second', subject: 'Different' };
  const sent = { ...outbound, subject: second.subject, internetMessageId: '<second@example.test>' };
  assert.deepEqual(await run([wrap(outbound, sent), wrap(response), header(parent)], [watch, second]), ['first']);
});

test('pagination checks every sent page, including later duplicates', async () => {
  const page = (url: URL) => {
    url.searchParams.set('$skip', '73');
    return { value: [outbound], '@odata.nextLink': url.href };
  };
  assert.deepEqual(await run([page, wrap(outbound)]), []);
  assert.deepEqual(await run([page, wrap(), ...full.slice(1)]), ['first']);
});

test('unsafe pagers and partial Graph reads never become a positive match or leak source errors', async () => {
  for (const mutate of [
    (url: URL) => { url.username = 'fake'; },
    (url: URL) => { url.protocol = 'http'; },
    (url: URL) => { url.host = 'example.test'; },
    (url: URL) => { url.pathname = '/v1.0/users/another/messages'; },
    (url: URL) => { url.searchParams.append('$select', 'body'); },
    (url: URL) => { url.searchParams.set('$filter', 'other'); },
    (url: URL) => { url.searchParams.set('$expand', 'attachments'); },
  ]) {
    await assert.rejects(run([(url: URL) => {
      url.searchParams.set('$skip', '7');
      mutate(url);
      return { value: [outbound], '@odata.nextLink': url.href };
    }]), MailCheckError);
  }
  for (const failed of [
    new Error('mock-token'), new Response('print@example.test', { status: 429 }),
    new Response('invalid json'), { value: false }, new Response(' '.repeat(2 * 1024 * 1024 + 1)),
  ]) await assert.rejects(run([failed]), (err: unknown) =>
    err instanceof MailCheckError && !err.confirmed.length && !/mock-token|example\.test/.test(String(err)));
  await assert.rejects(run([wrap(outbound), wrap(response), header()]), MailCheckError);
  await assert.rejects(run([], [watch], AbortSignal.abort()), MailCheckError);
});

test('one unreadable thread does not hide a confirmed reply in a different thread', async () => {
  const second = { ...watch, key: 'second', subject: 'Different' };
  const sent = { ...outbound, subject: second.subject, conversationId: 'other', internetMessageId: '<other@example.test>' };
  await assert.rejects(run([wrap(outbound, sent), new Response(null, { status: 504 }), wrap(response), header(parent)],
    [second, watch]), (err: unknown) => err instanceof MailCheckError && err.confirmed.join() === 'first');
});

test('a moved message does not hide a different direct reply and throttling stops new reads', async () => {
  const remaining = wrap({ ...response, id: 'moved' }, response);
  const partial = run([wrap(outbound), remaining, new Response(null, { status: 404 }), header(parent)]);
  await assert.rejects(partial, (err: unknown) => err instanceof MailCheckError && err.confirmed.join() === 'first');
  await assert.rejects(run([wrap(outbound), remaining, new Response(null, { status: 429 })]),
    (err: unknown) => err instanceof MailCheckError && !err.confirmed.length);
});
