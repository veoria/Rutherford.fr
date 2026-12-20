export const NO_COUNTRY = 'Pays non attribué';
export const NO_PARTNER = 'Sans revendeur attribué';
export const overall = { year: '', country: '', partner: '', focus: '', q: '' };
export const foldSales = (s) => String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const nameKey = (s) => foldSales(s).replace(/[^\p{L}\p{N}]/gu, '');

// Revisions operate on whole sales. Never duplicate a shared line or allocate it by ID count.
function decision(item, network, aliases) {
  if (item?.status !== 'approved') return item?.status === 'dismissed' ? 'dismissed' : null;
  if (item.revision !== (network?.revision ?? 0)) return null;
  const parties = [...(network?.parties || []), ...(item.labels || [])];
  const resellers = parties.filter((p) => p.role === 'reseller');
  if (resellers.some((p) => p.missing)) return '';
  const names = new Set(resellers.map((p) => {
    const name = p.entity === 'person' ? p.orgName : p.name;
    return aliases.get(name) || name;
  }));
  return names.size === 1 ? [...names][0] || '' : '';
}

export function roleDecisions(report, reviews, links) {
  // Resolve only exact, curated pairs before comparing the decisions on a shared invoice.
  const legalNames = new Map((report.aliases || []).map((a) => [a.name, a.partner]));
  return new Map(reviews.map((item) =>
    [item.deal, decision(item, links.get('R-' + item.deal), legalNames)]));
}

export function assignSales(report, reviews, links) {
  const decisions = roleDecisions(report, reviews, links);
  const aliases = new Map();
  for (const { partner } of report.rows) if (partner) aliases.set(nameKey(partner), partner);
  const gap = report.annual.slice();
  const lines = report.rows.map((r) => {
    gap[r.year - 2008] -= r.ht;
    let { partner, status } = r;
    const choices = r.ids.map((id) => decisions.get(id));
    if (choices.some((x) => x != null)) {
      if (choices.every((x) => x && nameKey(x) && x !== 'dismissed' && nameKey(x) === nameKey(choices[0]))) {
        partner = aliases.get(nameKey(choices[0])) || choices[0];
        status = 'Validé';
      } else {
        partner = '';
        status = choices.length > 1 ? 'À répartir' :
          choices[0] === 'dismissed' ? 'Écarté' : 'Sans revendeur validé';
      }
    }
    return { ...r, status, partner: partner || NO_PARTNER, country: r.country || NO_COUNTRY };
  });
  gap.forEach((ht, index) => {
    if (ht) lines.push({ year: index + 2008, ht, systems: 0, ids: [], gap: true,
      doc: 'Solde annuel', issuer: '', kind: 'Rapprochement', country: NO_COUNTRY, partner: NO_PARTNER,
      basis: 'Inconnu', status: 'Non ventilé', hint: '' });
  });
  return lines;
}
export function filterSales(lines, filters) {
  const { country, partner, focus, year, q } = filters;
  const words = foldSales(q || '').replace(/#/g, '').split(/\s+/).filter(Boolean);
  return lines.filter((r) => {
    if ((year && r.year !== Number(year)) || (country && country !== r.country)
      || (partner && partner !== r.partner)) return false;
    if (focus === 'uncertain' && r.systems !== null) return false;
    if (focus === 'site' && r.basis !== 'Site') return false;
    if (focus === 'identified' && r.partner === NO_PARTNER) return false;
    if (focus === 'proposal' && r.status !== 'Proposition') return false;
    if (focus === 'approved' && r.status !== 'Validé') return false;
    if (focus === 'leads' && !r.hint) return false;
    if (focus === 'missing' && !r.missing && !r.gap) return false;
    if (!words.length) return true;
    const text = foldSales([r.doc, r.issuer, r.kind, r.hint, r.partner, r.country, ...r.ids].join(' '));
    return words.every((word) => text.includes(word));
  });
}
export function salesTotal(rows) {
  const t = { ht: 0, systems: 0, unknown: 0, pending: 0, missing: 0 };
  for (const r of rows) {
    t.ht += r.ht;
    t.systems += r.systems ?? 0;
    t.unknown += Number(r.systems === null);
    t.pending += Number(r.status === 'Proposition');
    t.missing += Number(!!r.missing);
  }
  return t;
}
export function salesGroups(rows, axis, metric) {
  const groups = new Map();
  for (const r of rows) {
    const name = r[axis];
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(r);
  }
  return [...groups].map(([name, list]) => ({ name, ...salesTotal(list),
    other: [NO_PARTNER, NO_COUNTRY].includes(name),
  })).sort((a,b) => Number(a.other)-Number(b.other) || b[metric]-a[metric]
    || a.name.localeCompare(b.name, 'fr'));
}
