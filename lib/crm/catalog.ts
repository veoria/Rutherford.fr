import { clean, type Company } from './model';

export type CatalogSource = { company: Company; id: number; token: string };
export function catalogSources(env = process.env) {
  const sources: CatalogSource[] = [];
  for (const [company, prefix] of [
    ['R', 'PENNYLANE_RUTHERFORD'],
    ['V', 'PENNYLANE_VEORIA'],
  ] as const) {
    const id = Number(env[prefix + '_COMPANY_ID']);
    const token = env[prefix + '_TOKEN']?.trim();
    if (token && Number.isSafeInteger(id) && id > 0) sources.push({ company, id, token });
  }
  // An ID or a token must never be reused across two separate legal entities.
  if (sources.length === 2 && (sources[0].id === sources[1].id || sources[0].token === sources[1].token))
    return [];
  return sources;
}

type Resource = 'products' | 'customer_invoices' | `customer_invoices/${number}/invoice_lines`;
const validId = (id: unknown): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
const salesOnly = JSON.stringify(
  ['draft', 'credit_note'].map((field) => ({ field, operator: 'eq', value: 'false' })),
);

// Only product IDs survive the invoice scan. Never retain invoice numbers, line labels,
// amounts, customer details or upstream URLs, even in diagnostics.
export async function readProducts(source: CatalogSource, call = fetch) {
  const signal = AbortSignal.timeout(68000);
  const recent: number[] = [];
  let includeLines = true;
  type Line = { product?: { id?: number } | null };
  type Invoice = {
    id: number;
    draft: boolean;
    credit_note?: boolean;
    credited_invoice?: unknown;
    status: string;
  };
  type Product = {
    id: number;
    label: string;
    reference: string;
    unit: string;
    currency: string;
    price_before_tax: string;
    archived_at?: string;
  };
  type Row<P> = P extends 'customer_invoices' ? Invoice : P extends 'products' ? Product : Line;
  type Reply<P> = {
    company?: { id: number };
    items?: Row<P>[];
    has_more?: boolean;
    next_cursor?: string;
    included?: { invoice_lines?: Record<number, { has_more: boolean; items: Line[] }> };
  };
  async function get<P extends 'me' | Resource>(
    path: P,
    params: Record<string, string> = {},
  ): Promise<Reply<P>> {
    const url = new URL('https://app.pennylane.com/api/external/v2/' + path);
    url.search = new URLSearchParams(params).toString();
    if (recent.length === 24) {
      const delay = recent.shift()! + 5100 - Date.now();
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    }
    signal.throwIfAborted();
    recent.push(Date.now());
    const res = await call(url, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal,
      headers: { Authorization: 'Bearer ' + source.token, Accept: 'application/json' },
    });
    if (params.include && (res.status === 400 || res.status === 422)) {
      // The bulk inclusion is experimental. Preserve the filters on fallback.
      includeLines = false;
      const { include, ...plain } = params;
      return get(path, plain);
    }
    if (!res.ok) throw Error('Pennylane ' + res.status);
    return res.json();
  }
  async function* pages<P extends Resource>(path: P, params: Record<string, string> = {}) {
    const cursors = new Set<string>();
    let cursor: string | undefined;
    for (;;) {
      const result = await get(path, {
        limit: '100',
        ...params,
        ...(cursor ? { cursor } : {}),
        ...(path === 'customer_invoices' && includeLines ? { include: 'invoice_lines' } : {}),
      });
      if (!Array.isArray(result?.items) || typeof result.has_more !== 'boolean')
        throw Error('Incomplete Pennylane response');
      yield { ...result, items: result.items };
      if (!result.has_more) return;
      cursor = result.next_cursor;
      if (typeof cursor !== 'string' || !cursor || cursors.has(cursor))
        throw Error('Missing Pennylane cursor');
      cursors.add(cursor);
    }
  }

  const who = await get('me');
  if (who?.company?.id !== source.id) throw Error('Company mismatch');
  const used = new Set<number>();
  function collect(lines: Line[]) {
    for (const line of lines) {
      if (line.product == null) continue; // Free-text lines cannot establish a product match.
      if (!validId(line.product.id)) throw Error('Invalid invoice product');
      used.add(line.product.id);
    }
  }
  for await (const page of pages('customer_invoices', {
    filter: salesOnly,
    include_invoices_created_from_ledger_entries: 'true',
  })) {
    for (const invoice of page.items) {
      if (!validId(invoice?.id) || typeof invoice.draft !== 'boolean')
        throw Error('Invalid customer invoice');
      if (
        invoice.draft ||
        invoice.credit_note ||
        invoice.credited_invoice ||
        invoice.status?.startsWith('estimate') ||
        [
          'draft',
          'credit_note',
          'cancelled',
          'incomplete',
          'proforma',
          'shipping_order',
          'purchasing_order',
        ].includes(invoice.status)
      )
        continue;
      const lines = page.included?.invoice_lines?.[invoice.id];
      if (lines?.has_more === false && Array.isArray(lines.items)) {
        collect(lines.items);
      } else {
        // Reread from the first line if the included block is missing or truncated.
        for await (const batch of pages(`customer_invoices/${invoice.id}/invoice_lines`))
          collect(batch.items);
      }
    }
  }

  const products = [],
    ids = [...used].sort((a, b) => a - b);
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const pending = new Set(batch);
    const filter = JSON.stringify([{ field: 'id', operator: 'in', value: batch }]);
    for await (const page of pages('products', { filter })) {
      for (const p of page.items) {
        if (!validId(p?.id) || !pending.delete(p.id) || !clean(p.label)) throw Error('Unexpected product');
        products.push({
          id: p.id,
          invoiced: true,
          label: clean(p.label, 240),
          reference: clean(p.reference),
          unit: clean(p.unit, 30),
          currency: clean(p.currency, 3),
          price: /^\d+(\.\d+)?$/.test(String(p.price_before_tax)) ? String(p.price_before_tax) : null,
          archived: !!p.archived_at,
        });
      }
    }
    if (pending.size) throw Error('Incomplete product list');
  }
  return { company: source.company, provider_id: source.id, products };
}

// Recheck scope and current tenant even when a token has been removed or changed.
export function visibleCatalogs(
  scopes: Company[],
  sources: CatalogSource[],
  rows: {
    company: Company;
    provider_id: number;
    products: { invoiced?: boolean }[];
    as_of: string;
  }[],
) {
  return rows
    .filter(
      (r) =>
        scopes.includes(r.company) && sources.some((s) => s.company === r.company && s.id === r.provider_id),
    )
    .map(({ company, products, as_of }) => ({
      company,
      products: products.filter((p) => p?.invoiced === true),
      as_of,
    }));
}
