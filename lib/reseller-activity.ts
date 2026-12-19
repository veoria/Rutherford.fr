// Calendar-year statistics. A validation belongs to its submission year,
// even when the corresponding deal is won later. Orders use the won date.
export type Activity = {
  ref: number | null;
  company: string;
  machine: string;
  country: string;
  validated: string | null;
  eligibility: 'eligible' | 'rejected' | 'review' | null;
  source: 'X-Rite' | null;
  won: string | null;
  po: string | null;
  ticket: string | null;
};

export type ReviewRow = Activity & {
  key: string;
  gid: string | null;
  domain: string | null;
  org_id: string | null;
  excluded: boolean;
  version: number;
};

export type Partner = { id: string; name: string; country: string | null };
export const eventDate = (r: Activity) => r.validated || r.ticket || r.won || '';
export function annual(rows: Activity[], year: number) {
  const within = (value: string | null) => value?.startsWith(year + '-');
  const validations = rows.filter((r) => within(r.validated));
  const converted = validations.filter((r) => r.won);
  const tickets = rows.filter((r) => within(r.ticket));
  const deals = rows.filter((r) => within(r.won));
  const grouped = new Map<string, Activity[]>();
  for (const deal of deals) {
    const key = deal.po ? 'po:' + deal.po.trim().toUpperCase() : 'deal:' + deal.ref;
    const group = grouped.get(key) ?? [];
    group.push(deal);
    grouped.set(key, group);
  }
  const orders = [...grouped.values()];
  return {
    validations,
    converted,
    tickets,
    deals,
    orders,
    rate: validations.length ? Math.round((100 * converted.length) / validations.length) : null,
  };
}
