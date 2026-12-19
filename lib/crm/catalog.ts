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

export async function readProducts(source: CatalogSource, call = fetch) {
  const signal = AbortSignal.timeout(48000);
  async function get(path: 'me' | 'products', cursor?: string) {
    const url = new URL('https://app.pennylane.com/api/external/v2/' + path);
    if (path === 'products') url.searchParams.set('limit', '100');
    if (cursor) url.searchParams.set('cursor', cursor);
    const res = await call(url, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal,
      headers: { Authorization: 'Bearer ' + source.token, Accept: 'application/json' },
    });
    if (!res.ok) throw Error('Pennylane ' + res.status);
    return res.json();
  }
  const who = await get('me');
  if (who?.company?.id !== source.id) throw Error('Company mismatch');
  const products = [],
    ids = new Set<number>(),
    cursors = new Set<string>();
  let cursor: string | undefined;
  for (let i = 0; i < 50; i++) {
    const response = await get('products', cursor);
    if (!Array.isArray(response.items) || typeof response.has_more !== 'boolean')
      throw Error('Invalid catalog');
    for (const p of response.items) {
      if (!Number.isSafeInteger(p.id) || p.id < 1 || ids.has(p.id) || !clean(p.label))
        throw Error('Invalid product');
      ids.add(p.id);
      products.push({
        id: p.id,
        label: clean(p.label, 240),
        reference: clean(p.reference),
        unit: clean(p.unit, 30),
        currency: clean(p.currency, 3),
        price: /^\d+(\.\d+)?$/.test(String(p.price_before_tax)) ? String(p.price_before_tax) : null,
        archived: !!p.archived_at,
      });
    }
    if (!response.has_more) return { company: source.company, provider_id: source.id, products };
    cursor = response.next_cursor;
    if (!cursor || typeof cursor !== 'string' || cursors.has(cursor)) throw Error('Incomplete catalog');
    cursors.add(cursor);
  }
  throw Error('Catalog too large');
}

// Recheck scope and current tenant even when a token has been removed or changed.
export function visibleCatalogs(
  scopes: Company[],
  sources: CatalogSource[],
  rows: {
    company: Company;
    provider_id: number;
    products: unknown[];
    as_of: string;
  }[],
) {
  return rows
    .filter(
      (r) =>
        scopes.includes(r.company) && sources.some((s) => s.company === r.company && s.id === r.provider_id),
    )
    .map(({ company, products, as_of }) => ({ company, products, as_of }));
}
