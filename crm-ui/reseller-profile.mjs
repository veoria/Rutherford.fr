import { salesTotal, roleDecisions, foldSales } from './sales.mjs';

const ratio = new Intl.NumberFormat('fr-FR',{style:'percent',maximumFractionDigits:1});
export const percent = (n) => n == null ? '—' : ratio.format(n);
const yearOf = (day) => Number(day?.slice(0, 4));
const orderKey = (po) => po.toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^PO/,'');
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

// Portal assignments take precedence. Only admin candidates move with a reviewed role.
export function networkActivity(report, reviews, links) {
  const sources = report.profiles || [];
  const decisions = roleDecisions(report,reviews,links);
  const index = new Map(sources.map((p) => [foldSales(p.partner),{ ...p, events:[] }]));
  const seen = new Set();
  for (const p of sources) {
    for (const e of p.events) {
      if (!e.pending && e.ref) seen.add(e.ref);
      if (!e.pending) index.get(foldSales(p.partner)).events.push(e);
    }
  }
  for (const p of sources) for (const e of p.events) {
    if (!e.pending || (e.ref && seen.has(e.ref))) continue;
    const choice = decisions.get(e.ref);
    const dest = index.get(foldSales(choice ?? p.partner));
    if (!dest || ![e.validated,e.ticket,e.won].some((d) => d && d >= dest.from && d <= dest.asOf)) continue;
    dest.events.push(choice == null ? e : { ...e, pending:false, reason:'Décision CRM' });
    if (e.ref) seen.add(e.ref);
  }
  return [...index.values()];
}

// One validation per deal. The numerator belongs to the submission year,
// even when two machines share an order or the order is won the next year.
export function resellerYears(report, profile, assigned, deals, includePending = true) {
  const rows = assigned.filter((r) => r.partner === profile.partner && (includePending || r.status !== 'Proposition'));
  const byId = new Map(deals.filter((d) => d.b === 'R').map((d) => [d.id,d]));
  const billed = new Map();
  for (const r of rows) for (const id of r.ids) {
    if (!billed.has(id)) billed.set(id,new Set());
    for (const po of r.orders || []) billed.get(id).add(orderKey(po));
  }
  const seen = new Set();
  const events = [];
  for (const e of profile.events) {
    if ((e.pending && !includePending) || (e.ref && seen.has(e.ref))) continue;
    const d = e.ref && byId.get(e.ref);
    const before = e.validated && (e.won || d?.w) && (e.won || d?.w) < e.validated;
    const won = e.won && e.won <= profile.asOf ? e.won : null;
    const converted = !!(e.ref && e.validated && won && !before && e.po);
    const refs = billed.get(e.ref);
    const mismatch = !!(converted && refs?.size && !refs.has(orderKey(e.po)));
    events.push({ ...e, won, converted, mismatch, before:!!before });
    if (e.ref) seen.add(e.ref);
  }
  const years = report.annual.map((_,i) => {
    const year = 2008+i;
    const covered = year >= yearOf(profile.from) && year <= yearOf(profile.asOf);
    const lines = rows.filter((r) => r.year === year);
    const docs = documents(lines);
    const orders = new Map();
    for (const doc of docs) for (const po of doc.orders) {
      const key = doc.issuer + '/' + po;
      const group = orders.get(key) || { ht:0, missing:false };
      group.ht += doc.ht;
      group.missing ||= !!doc.missing && !doc.doc.startsWith('AV');
      orders.set(key,group);
    }
    const dated = (key) => events.filter((e) => yearOf(e[key]) === year)
      .sort((a,b) => b[key].localeCompare(a[key]));
    const cv = dated('validated'), tickets = dated('ticket'), won = dated('won');
    const converted = cv.filter((e) => e.converted).length;
    return { year, covered, docs, cv, tickets, won, ...salesTotal(lines),
      hasSales:!!lines.length, hasActivity:covered && !!cv.length, hasSupport:covered && !!tickets.length,
      rate:cv.length ? converted/cv.length : null, converted,
      pendingCV:cv.filter((e) => e.pending).length,
      pendingTickets:tickets.filter((e) => e.pending).length,
      orders:[...orders.values()].filter((order) => order.ht > 0 || order.missing).length,
      noOrder:docs.filter((d) => !d.orders.length && (d.ht > 0 || (d.missing && !d.doc.startsWith('AV')))).length,
      portalOrders:unique(won.filter((e) => !e.crm).map((e) => e.po)).length,
      eligible:cv.filter((e) => e.eligibility === 'eligible').length,

    };
  }).reverse();
  const sum = (fn) => years.reduce((n,r) => n + fn(r),0);
  const cv = sum((r) => r.cv.length), converted = sum((r) => r.converted);
  return { years, byId, total: { ...salesTotal(rows), orders:sum((r) => r.orders),
    hasSales:!!rows.length, hasActivity:!!cv, hasSupport:years.some((r) => r.hasSupport),
    rate:cv ? converted/cv : null, pendingTickets:sum((r) => r.pendingTickets),
    noOrder:sum((r) => r.noOrder), tickets:sum((r) => r.tickets.length), cv,
    pendingCV:sum((r) => r.pendingCV), converted,
    eligible:sum((r) => r.eligible) } };
}
