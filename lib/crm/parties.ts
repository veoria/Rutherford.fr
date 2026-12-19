type RequestObject = Record<string, unknown>;
const validObject = (value: unknown): value is RequestObject =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
const roles = ['direct', 'end', 'referrer', 'distributor', 'reseller'] as const;

export function partiesRequest(value: unknown) {
  if (!validObject(value)) return null;
  const { brand, action, deal, orgId, q, revision, parties } = value;
  if (brand !== 'R' && brand !== 'V') return null;
  const out: RequestObject & { brand: 'R' | 'V' } = { brand, action };
  if (action === 'list') {
    if (orgId !== undefined) {
      if (!id(orgId)) return null;
      out.orgId = orgId;
    }
    return out;
  }
  if (!id(deal)) return null;
  out.deal = deal;
  if (action === 'get') return out;
  if (action === 'search') {
    if (
      typeof q !== 'string' ||
      q.trim().length < 2 ||
      q.length > 120 ||
      /[\u0000-\u001f\ud800-\udfff]/u.test(q)
    )
      return null;
    out.q = q.trim();
    return out;
  }
  if (
    action !== 'save' ||
    typeof revision !== 'number' ||
    !Number.isInteger(revision) ||
    revision < 0 ||
    revision >= 2147483647 ||
    !Array.isArray(parties) ||
    parties.length > 30
  )
    return null;
  const links = [];
  const keys = new Set<string>();
  for (const slot of parties) {
    if (
      !validObject(slot) ||
      !id(slot.id) ||
      !['org', 'person'].some((e) => e === slot.entity) ||
      !roles.some((r) => r === slot.role)
    )
      return null;
    const k = slot.role + '/' + slot.entity + '/' + slot.id;
    if (keys.has(k)) return null;
    keys.add(k);
    links.push({ role: slot.role, entity: slot.entity, id: slot.id });
  }
  out.revision = revision;
  out.parties = links;
  return out;
}
