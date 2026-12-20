import { salesTotal } from './sales.mjs';

const yearOf = (day) => Number(day?.slice(0, 4));
const unique = (values) => [...new Set(values.filter(Boolean))];

// Consolidate the lines of a document first. A shared order never multiplies amounts or units.
function documents(rows) {
  const groups = new Map();
  for (const r of rows) {
    const key = r.issuer + '/' + r.doc;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  return [...groups.values()].map((lines) => ({
    issuer: lines[0].issuer, doc: lines[0].doc, orders: unique(lines.flatMap((r) => r.orders || [])),
    hint: lines.find((r) => r.orderHint)?.orderHint, ids: unique(lines.flatMap((r) => r.ids)),
    kinds: unique(lines.map((r) => r.kind)), ...salesTotal(lines),
  }));
}

export function resellerYears(report, profile, assigned, deals, includePending = true) {
  const rows = assigned.filter((r) => r.partner === profile.partner && (includePending || r.status !== 'Proposition'));
  const events = profile.events.slice();
  const byId = new Map(deals.filter((d) => d.b === 'R').map((d) => [d.id,d]));
  // Only unassigned events checked for this profile can supplement the portal.
  // Never publish CRM decisions to the reseller account.
  const seen = new Set(events.map((e) => e.ref));
  for (const ref of profile.candidates || []) {
    const sale = rows.find((r) => r.ids.includes(ref) && ['Proposition','Validé'].includes(r.status));
    const d = byId.get(ref);
    if (!sale || seen.has(ref) || !d?.val || d.val < profile.from || d.val > profile.asOf) continue;
    const won = d.s === 'won' && d.w >= profile.from && d.w <= profile.asOf ? d.w : null;
    events.push({ ref, validated:d.val, eligibility:d.elig, source:d.src, won,
      po: won ? d.po : null, pending:sale.status === 'Proposition', crm:true });
    seen.add(ref);
  }
  const years = report.annual.map((_,i) => {
    const year = 2008+i;
    const covered = year >= yearOf(profile.from) && year <= yearOf(profile.asOf);
    const lines = rows.filter((r) => r.year === year);
    const docs = documents(lines);
    const orders = new Map();
    for (const doc of docs) for (const po of doc.orders) {
      const key = doc.issuer + '/' + po;
      orders.set(key, (orders.get(key) || 0) + doc.ht);
    }
    const dated = (key) => events.filter((e) => yearOf(e[key]) === year)
      .sort((a,b) => b[key].localeCompare(a[key]));
    const cv = dated('validated'), tickets = dated('ticket'), won = dated('won');
    return { year, covered, docs, cv, tickets, won, ...salesTotal(lines),
      orders:[...orders.values()].filter((net) => net > 0).length,
      noOrder:docs.filter((d) => !d.orders.length && d.ht > 0).length,
      portalOrders:unique(won.filter((e) => !e.crm).map((e) => e.po)).length,
      eligible:cv.filter((e) => e.eligibility === 'eligible').length,
      converted:cv.filter((e) => e.won).length,
    };
  }).reverse();
  const sum = (fn) => years.reduce((n,r) => n + fn(r),0);
  return { years, byId, total: { ...salesTotal(rows), orders:sum((r) => r.orders),
    noOrder:sum((r) => r.noOrder), tickets:sum((r) => r.tickets.length), cv:sum((r) => r.cv.length),
    pendingCV:sum((r) => r.cv.filter((e) => e.pending).length), converted:sum((r) => r.converted),
    eligible:sum((r) => r.eligible) } };
}
