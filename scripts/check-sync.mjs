import assert from 'node:assert/strict';
import { acceptsCron, sync } from '../lib/crm/sync.ts';
import { catalogSources, readProducts, visibleCatalogs } from '../lib/crm/catalog.ts';
const env = {
  VERCEL_ENV: 'production',
  CRON_SECRET: 'test',
  PENNYLANE_RUTHERFORD_TOKEN: 'sample',
  PENNYLANE_RUTHERFORD_COMPANY_ID: '77',
};
const req = (token = 'test', method = 'GET') =>
  new Request('https://example.test', { headers: { authorization: 'Bearer ' + token }, method });
assert(!acceptsCron(req(), {}));
assert(!acceptsCron(req(), { ...env, VERCEL_ENV: 'preview' }));
assert(!acceptsCron(req('nope'), env));
assert(!acceptsCron(req('test', 'HEAD'), env));
assert(acceptsCron(req(), env));
const [source] = catalogSources(env);
assert.equal(
  catalogSources({ ...env, PENNYLANE_VEORIA_TOKEN: 'sample', PENNYLANE_VEORIA_COMPANY_ID: '87' }).length,
  0,
);
const parts = ['R', 'V'].map((company) => ({ company, as_of: '2026-03-01', count: 1 }));
let writes = [];
const rpc = async (name, args) => {
  if (name === 'crm_sync_claim') return { data: { ticket: 'test', parts } };
  assert.equal(name, 'crm_sync_finish');
  writes.push(args);
  return { data: true };
};
async function fake(url, opts) {
  assert.equal(opts.method, 'GET');
  assert.equal(opts.redirect, 'error');
  if (url.host === 'app.pennylane.com') {
    assert.equal(opts.headers.Authorization, 'Bearer sample');
    if (url.pathname.endsWith('/me')) return Response.json({ company: { id: 77 } });
    const cursor = url.searchParams.has('cursor');
    return Response.json({
      has_more: !cursor,
      next_cursor: cursor ? null : 'next',
      items: [
        {
          id: cursor ? 2 : 1,
          label: 'Test',
          price_before_tax: '1.20',
          description: 'private',
          ledger_account: { id: 10 },
        },
      ],
    });
  }
  assert.equal(url.host, 'api.pipedrive.com');
  assert.equal(opts.headers['x-api-token'], 'example');
  const pipeline_id = Number(url.searchParams.get('pipeline_id'));
  const data = {
    pipelines: [
      { id: 1, name: 'Rutherford' },
      { id: 3, name: 'VEORIA' },
      { id: 4, name: 'Excluded' },
    ],
    dealFields: ['Press', 'Press Year', 'Number of units', 'Number of Keys', 'Order number'].map(
      (field_name) => ({ is_custom_field: true, field_code: field_name, field_name }),
    ),
    deals: [{ id: pipeline_id, pipeline_id, stage_id: 2, status: 'open', add_time: '2025-03-04' }],
  };
  return Response.json({
    success: true,
    data: data[url.pathname.split('/').pop()],
    additional_data: { next_cursor: null },
  });
}
assert(await sync(rpc, 'example', [source], fake));
const saved = writes.find((w) => w.job === 'pipedrive').payload;
assert.deepEqual(
  saved.map((p) => p.deals[0].id),
  [1, 3],
);
const catalog = writes.find((w) => w.job === 'products_R').payload;
assert.equal(catalog.products.length, 2);
assert(!JSON.stringify(catalog).includes('ledger_account'));
assert.deepEqual(visibleCatalogs(['V'], [source], [catalog]), []);
assert.deepEqual(visibleCatalogs(['R'], [], [catalog]), []);
assert.equal(visibleCatalogs(['R'], [source], [catalog]).length, 1);
await assert.rejects(readProducts({ ...source, id: 99 }, fake));
writes = [];
assert(
  await sync(
    async () => ({ data: null }),
    'example',
    [],
    () => assert.fail('duplicate job'),
  ),
);
const log = console.error;
try {
  console.error = () => {};
  assert.equal(
    await sync(rpc, 'example', [source], (url, o) =>
      url.host === 'api.pipedrive.com' ? new Response(null, { status: 429 }) : fake(url, o),
    ),
    false,
  );
  assert.equal(writes.find((w) => w.job === 'pipedrive').payload, null);
  assert.equal(writes.find((w) => w.job === 'products_R').payload.products.length, 2);
} finally {
  console.error = log;
}
console.log('Scheduled sync and catalog isolation passed');
