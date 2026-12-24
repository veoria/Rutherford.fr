// Each model lives for one company and one grant revision. Never infer a
// relationship from a label, a shared country or a purchase order number.
export const modules = ['sales', 'contacts', 'orders', 'technical', 'marketing'];
export function available(me, brand) {
  return modules.filter(
    (key) => (key !== 'technical' || brand === 'R') && me[brand].permissions.includes(key)
  );
}
export function navigation(areas, dualSales = false) {
  const has = (key) => areas.includes(key);
  const links = has('sales') ? ['day', 'home'] : ['home'];
  if (has('sales')) links.push('pipeline');
  if (has('sales') || has('contacts') || has('orders')) links.push('org');
  if (has('contacts')) links.push('contacts');
  if (has('orders')) links.push('orders');
  if (has('marketing')) links.push('marketing');
  if (dualSales && has('sales')) links.push('shared');
  if (has('technical')) links.push('val', 'press', 'support');
  if (areas.length) links.push('academy', 'ideas');
  return links;
}

export const relationship = {
  client: 'Client',
  partner: 'Partenaire',
  prospect: 'Prospect',
  unknown: 'À qualifier',
};
export function companyData(b, source, { norm, fr, stages, status }) {
  const orgs = Object.create(null);
  const byId = new Map(),
    orderById = new Map(),
    validationsByDeal = new Map();
  function link(id, name, country, type, record, at = '') {
    if (!id || !name) return;
    const org = (orgs[id] ??= { id, name, country, deals: [], contacts: [], orders: [], last: '' });
    if (!org.country) org.country = country;
    if (at > org.last) org.last = at;
    org[type].push(record);
  }
  const dated = (field) => (a, b) => b[field].localeCompare(a[field]) || b.id - a.id;
  const closed = new Map((source.overview?.closed || []).map((r) => [r.id, r]));
  const ds = (source.sales || [])
    .map((x) => ({
      ...x,
      b,
      w: x.s === 'won' ? closed.get(x.id)?.w || '' : '',
      l: x.s === 'lost' ? closed.get(x.id)?.l || '' : '',
      country: fr(x.country),
      t: x.name || 'Affaire #' + x.id,
      key: norm([x.name, x.id, x.country, fr(x.country), stages[x.g], status[x.s]].join(' ')),
    }))
    .sort(dated('a'));
  for (const d of ds) {
    link(d.o, d.name, fr(d.orgCountry ?? d.country), 'deals', d, d.u || d.a);
    byId.set(d.id, d);
  }
  const orders = (source.orders || [])
    .map((x) => ({
      ...x,
      country: fr(x.country),
      key: norm([x.name, x.id, x.po, x.country, fr(x.country)].join(' ')),
    }))
    .sort(dated('w'));
  for (const row of orders) {
    link(row.o, row.name, fr(row.orgCountry ?? row.country), 'orders', row, row.w);
    orderById.set(row.id, row);
  }
  const contacts = (source.contacts || [])
    .map((x) => ({
      ...x,
      country: fr(x.country),
      key: norm([x.name, x.job, x.orgName, x.country, fr(x.country), relationship[x.kind]].join(' ')),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  for (const row of contacts) link(row.orgId, row.orgName, row.country, 'contacts', row);
  const organizations = Object.values(orgs);
  const sharedIds = new Set(source.overview?.shared || []);
  const shared = organizations
    .filter((o) => o.deals.length && sharedIds.has(o.id))
    .sort((a, b) => b.deals[0].a.localeCompare(a.deals[0].a));
  for (const o of shared) o.common = true;
  for (const o of organizations) o.key = norm([o.name, o.id, o.country].join(' '));
  const events = (source.technical || [])
    .map((x) => ({
      ...x,
      country: fr(x.country),
      key: norm([x.ref, x.company, x.country, fr(x.country), x.machine, x.format, x.state].join(' ')),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const val = events.filter((x) => x.state !== 'Support');
  for (const row of val) if (row.ref) validationsByDeal.set(Number(row.ref), row);
  return {
    ds,
    orgs,
    organizations,
    shared,
    byId,
    orders,
    orderById,
    contacts,
    events,
    val,
    validationsByDeal,
    support: events.filter((x) => x.state === 'Support'),
    press: val.filter((x) => x.machine),
    marketing: source.marketing || [],
  };
}

// Fetch bounded pages of the permitted projection. An interrupted or changing
// collection must not silently become the totals on the dashboard.
export async function collectPages(fetchPage, signal) {
  const rows = [];
  let total;
  do {
    if (signal.aborted) throw signal.reason;
    const result = await fetchPage(rows.length);
    if (
      !Number.isSafeInteger(result?.total) ||
      result.total < 0 ||
      result.total > 100500 ||
      (total !== undefined && result.total !== total) ||
      !Array.isArray(result.rows) ||
      result.rows.length !== Math.min(result.total - rows.length, 500)
    )
      throw Error('Collection incomplète');
    total = result.total;
    rows.push(...result.rows);
  } while (rows.length < total);
  return rows;
}
