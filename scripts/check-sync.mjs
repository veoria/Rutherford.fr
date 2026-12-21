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
    if (url.pathname.endsWith('/customer_invoices'))
      return Response.json({
        items: [{ id: 7, draft: false, status: 'paid' }],
        has_more: false,
        included: {
          invoice_lines: { 7: { items: [{ product: { id: 1 } }, { product: { id: 2 } }], has_more: false } },
        },
      });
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
    deals: [{
      id: pipeline_id, pipeline_id, stage_id: 2, status: 'open', add_time: '2025-03-04',
      expected_close_date: pipeline_id === 1 ? '0000-00-00' : '2028-02-29',
    }],
  };
  return Response.json({
    success: true,
    data: data[url.pathname.split('/').pop()],
    additional_data: { next_cursor: null },
  });
}
assert(await sync(rpc, 'example', [source], fake));
const saved = writes.find((w) => w.job === 'pipedrive').payload;
assert.deepEqual(saved.map((p) => p.deals[0].due), [undefined, '2028-02-29']);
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

async function invoicing(opts = {}) {
  const calls = [];
  const id = opts.veoria ? 6 : 1;
  const tenant = opts.veoria ? { id: 78, company: 'V', token: 'v-sample' } : source;
  const result = await readProducts(tenant, async (url, request) => {
    assert.equal(url.origin, 'https://app.pennylane.com');
    assert.equal(request.method, 'GET');
    assert.equal(request.headers.Authorization, 'Bearer ' + tenant.token);
    const endpoint = url.pathname.split('/').pop();
    const cursor = url.searchParams.get('cursor');
    const page = (items, extra = {}) => Response.json({ items, has_more: false, ...extra });
    if (endpoint === 'me') return Response.json({ company: { id: tenant.id } });
    if (endpoint === 'customer_invoices') {
      if (opts.forbidden) return new Response(null, { status: 403 });
      if (opts.empty) return page([]);
      assert.deepEqual(
        JSON.parse(url.searchParams.get('filter')),
        ['draft', 'credit_note'].map((field) => ({ field, operator: 'eq', value: 'false' })),
      );
      if (opts.unsupported && url.searchParams.has('include')) return new Response(null, { status: 422 });
      if (cursor)
        return page([{ id: 88, draft: false, status: 'upcoming' }], {
          included: {
            invoice_lines: {
              88: { has_more: true, next_url: 'https://example.invalid/', items: [{ product: { id: 555 } }] },
            },
          },
        });
      const invoice = { draft: false, status: 'paid', invoice_number: 'private reference' };
      const rows = [
        { ...invoice, id: 11 },
        { ...invoice, id: 12, draft: true },
        { ...invoice, id: 13, status: 'credit_note' },
        { ...invoice, id: 14, credited_invoice: { id: 1 } },
        { ...invoice, id: 15, status: 'cancelled' },
        { ...invoice, id: 16, status: 'estimate_pending' },
      ];
      const lines = Object.fromEntries(
        rows.map((r) => [
          r.id,
          {
            has_more: false,
            items: [{ product: { id: r.id === 11 ? id : 999 } }, { product: null, label: 'Same name' }],
          },
        ]),
      );
      return page(rows, {
        has_more: true,
        next_cursor: opts.broken ? null : 'second',
        included: opts.unsupported ? undefined : { invoice_lines: lines },
      });
    }
    if (endpoint === 'invoice_lines') {
      if (url.pathname.endsWith('/11/invoice_lines')) return page([{ product: { id } }]);
      assert(url.pathname.endsWith('/88/invoice_lines'));
      return cursor
        ? page([{ product: { id: 8 } }])
        : page([{ product: { id } }], { has_more: true, next_cursor: 'lines2' });
    }
    assert.equal(endpoint, 'products');
    const filter = JSON.parse(url.searchParams.get('filter'));
    assert.deepEqual(filter, [{ field: 'id', operator: 'in', value: [id, 8] }]);
    calls.push(endpoint);
    return page(
      [id, 8, ...(opts.unrelated ? [9] : [])].map((i) => ({
        id: i,
        label: 'Same name',
        reference: 'DUPLICATE',
        archived_at: i === 8 ? '2025-01-01' : null,
      })),
    );
  });
  assert.equal(calls.length, opts.empty ? 0 : 1);
  assert(!JSON.stringify(result).includes('private reference'));
  return result.products.map((p) => [p.id, p.invoiced, p.archived]);
}
assert.deepEqual(await invoicing(), [
  [1, true, false],
  [8, true, true],
]);
assert.deepEqual(await invoicing({ veoria: true }), [
  [6, true, false],
  [8, true, true],
]);
assert.deepEqual(await invoicing({ unsupported: true }), [
  [1, true, false],
  [8, true, true],
]);
assert.deepEqual(await invoicing({ empty: true }), []);
await assert.rejects(invoicing({ unrelated: true }), /Unexpected product/);
await assert.rejects(invoicing({ broken: true }), /cursor/);
await assert.rejects(invoicing({ forbidden: true }), /403/);
assert.equal(
  visibleCatalogs(['R'], [source], [{ ...catalog, products: [{ id: 5 }, { id: 6, invoiced: false }] }])[0]
    .products.length,
  0,
);
console.log('Verified invoiced products, missing access, interrupted scans and tenant isolation');
