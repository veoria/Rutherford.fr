// A shared Pipedrive reference suggests a link. Only a checked document identifies billed deals.
export function orderLinks(deal, deals, notes) {
  const key = (value) =>
    String(value ?? '')
      .trim()
      .toUpperCase();
  const po = key(deal.po);
  const local = deals.filter((d) => d.b === deal.b);
  const matches =
    po && !['-', '—', 'N/A', 'NA', '0', 'TBC', 'TBD'].includes(po)
      ? local.filter((d) => key(d.po) === po).sort((a, b) => a.id - b.id)
      : [];
  const evidence = (notes || []).filter(
    (n) => n.company === deal.b && (n.included.includes(deal.id) || n.replaced.includes(deal.id)),
  );
  return { matches, evidence, byId: new Map(local.map((d) => [d.id, d])) };
}
