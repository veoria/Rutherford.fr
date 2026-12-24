import { countryFromDealTitle } from './deal-country';
import { socialReader } from './organisation-social';
import { expectedCloseDate } from './expected-close-date';
import { type Snapshot, type Deal, type Company, type Org, clean } from './model';

// Incoming parameters never select a remote host, endpoint or pipeline.
// No writes to Pipedrive. Only replace after every selected pipeline and page has loaded.
export const pipelines = { R: { name: 'Rutherford', id: 1 }, V: { name: 'VEORIA', id: 3 } };
const positive = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : null);
function day(value: unknown) {
  const s = typeof value === 'string' ? value.slice(0, 10) : '';
  return /^\d{4}-\d\d-\d\d$/.test(s) ? s : undefined;
}
type Row = Record<string, unknown>;
const record = (o: unknown): Row => (o && typeof o === 'object' && !Array.isArray(o) ? (o as Row) : {});
function parseValue(x: unknown): string {
  if (Array.isArray(x)) return x.map(parseValue).join(', ').slice(0, 120);
  if (x && typeof x === 'object') return parseValue(record(x).label ?? record(x).value);
  return clean(x);
}

export function pipedriveReader(token: string, controller: AbortSignal, call = fetch) {
  if (!token) throw Error('Missing configuration');
  return async function list(
    endpoint:
      | 'deals'
      | 'deals/products'
      | 'pipelines'
      | 'dealFields'
      | 'organizations'
      | 'persons'
      | 'personFields'
      | 'organizationFields',
    query: Record<string, string> = {},
  ) {
    const all: Row[] = [];
    let cursor = '';
    for (let page = 0; page < 50; page++) {
      const url = new URL('https://api.pipedrive.com/api/v2/' + endpoint);
      url.search = new URLSearchParams({ limit: '500', ...query, ...(cursor ? { cursor } : {}) }).toString();
      const r = await call(url, {
        method: 'GET',
        headers: { 'x-api-token': token },
        cache: 'no-store',
        redirect: 'error',
        signal: controller,
      });
      if (!r.ok) throw Error('Pipedrive ' + endpoint + ' ' + r.status);
      const result = await r.json();
      if (
        result.success !== true ||
        !Array.isArray(result.data) ||
        (!result.additional_data &&
          ['deals', 'deals/products', 'persons', 'organizations'].includes(endpoint) &&
          !query.ids &&
          result.data.length >= Number(query.limit || 500))
      )
        throw Error('Bad Pipedrive response');
      all.push(...result.data);
      cursor = result.additional_data?.next_cursor;
      if (!cursor) {
        if (
          result.additional_data?.more_items_in_collection ||
          result.additional_data?.pagination?.more_items_in_collection
        )
          throw Error('Missing Pipedrive cursor');
        return all;
      }
    }
    throw Error('Unexpected page count');
  };
}

export type Baseline = Pick<Snapshot, 'company' | 'as_of'> & { count: number };
export async function refresh(parts: (Snapshot | Baseline)[], token: string, call = fetch) {
  if (!token || !parts.length) throw Error('Missing configuration');
  const controller = AbortSignal.timeout(48000);
  const list = pipedriveReader(token, controller, call);
  const [configured, fields] = await Promise.all([list('pipelines'), list('dealFields')]);
  const keys = Object.fromEntries(
    fields.filter((x) => x.is_custom_field === true).map((x) => [String(x.field_name), String(x.field_code)]),
  );
  const wanted = ['Press', 'Press Year', 'Number of units', 'Number of Keys', 'Order number'];
  if (wanted.some((n) => !keys[n])) throw Error('Pipedrive field map changed');
  const social = socialReader(await list('organizationFields').catch(() => []));
  const payload = [];
  const seen = new Set();
  for (const part of parts) {
    const { name, id } = pipelines[part.company];
    if (!configured.some((x) => x.id === id && x.name === name)) throw Error('Pipeline mapping changed');
    const rows = await list('deals', {
      pipeline_id: String(id),
      sort_by: 'id',
      sort_direction: 'asc',
      include_fields: 'products_count,notes_count,email_messages_count,undone_activities_count',
      custom_fields: wanted.map((n) => keys[n]).join(','),
      include_option_labels: 'true',
    });
    const deals: Deal[] = [],
      orgs: Org[] = [];
    for (const x of rows) {
      const dealId = positive(x.id),
        a = day(x.add_time),
        g = positive(x.stage_id),
        w = day(x.local_won_date) || day(x.won_time),
        l = day(x.local_lost_date) || day(x.lost_time);
      if (
        !a ||
        !dealId ||
        !g ||
        x.pipeline_id !== id ||
        seen.has(dealId) ||
        x.is_deleted ||
        !['open', 'won', 'lost'].includes(String(x.status)) ||
        (x.status === 'won' && !w) ||
        (x.status === 'lost' && !l)
      )
        throw Error('Inconsistent Pipedrive row');
      seen.add(dealId);
      const field = (n: string) => parseValue(record(x.custom_fields)[keys[n]]) || undefined;
      const title = clean(x.title, 165);
      deals.push({
        id: dealId,
        b: part.company,
        o: positive(x.org_id),
        t: title,
        titleCountry: countryFromDealTitle(title),
        s: x.status as Deal['s'],
        g,
        c: clean(x.currency, 8),
        v: Number(x.value) || 0,
        a,
        u: day(x.update_time) || a,
        w,
        l,
        due: expectedCloseDate(day(x.expected_close_date) ?? '') || undefined,
        pr: field('Press'),
        n: field('Number of units'),
        k: field('Number of Keys'),
        y: field('Press Year'),
        po: field('Order number'),
        notes: positive(x.notes_count) || 0,
        items: positive(x.products_count) || 0,
        todo: positive(x.undone_activities_count) || 0,
        mail: positive(x.email_messages_count) || 0,
      });
    }
    if (!deals.length || deals.length < ('count' in part ? part.count : part.deals.length) * 0.9)
      throw Error('Incomplete Pipedrive projection');
    const ids = [...new Set(deals.flatMap((d) => (d.o ? [d.o] : [])))];
    for (let i = 0; i < ids.length; i += 100) {
      const batch = ids.slice(i, i + 100),
        params = { ids: batch.join(','), limit: '100' };
      const result = social.query
        ? await list('organizations', { ...params, custom_fields:social.query }).catch((error) => {
          if (error instanceof Error && /^Pipedrive organizations (400|422)$/.test(error.message))
            return list('organizations', params);
          throw error;
        }) : await list('organizations', params);
      const pending = new Set(batch);
      for (const x of result) {
        const oid = positive(x.id),
          addr = record(x.address);
        if (!oid || !pending.delete(oid)) throw Error('Organization scope mismatch');
        orgs.push({
          id: oid,
          name: clean(x.name, 125),
          country: clean(addr.country),
          city: clean(addr.locality),
          social: social.read(x),
        });
      }
      if (pending.size) throw Error('Missing organizations');
    }
    payload.push({ company: part.company, previous: part.as_of, deals, orgs });
  }
  // The optional product index is atomic and bounded. A catalog outage must
  // not prevent the sales, country and organisation refresh from completing.
  const sales = payload.find(p => p.company === 'R');
  if (sales) {
    const products = new Map<number, Set<string>>();
    const ids = sales.deals.filter(d => d.items > 0).map(d => d.id);
    const read = pipedriveReader(token, AbortSignal.any([controller, AbortSignal.timeout(15000)]), call);
    try {
      for (let i = 0; i < ids.length; i += 100) {
        const batch = ids.slice(i, i + 100);
        for (const row of await read('deals/products', {deal_ids: batch.join(',')})) {
          const id = positive(row.deal_id);
          if (!id || !batch.includes(id)) throw Error('Product scope mismatch');
          if (row.is_enabled !== true) continue;
          const name = clean(row.name, 140).replace(/\s+/g,' ');
          if (!name) continue;
          if (!products.has(id)) products.set(id, new Set());
          products.get(id)!.add(name);
        }
      }
      for (const d of sales.deals) d.products = [...(products.get(d.id) || [])];
    } catch {
      console.warn('CRM deal products unavailable');
    }
  }
  return payload;
}
