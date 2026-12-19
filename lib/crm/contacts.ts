import { channelGraph, type ChannelOrg } from './channel';
import { checkConsoleEmail } from '../console-email';
import { clean, companies, type Company } from './model';
import { pipelines, pipedriveReader } from './refresh';

type Row = Record<string, unknown>;
type Brand = Company | 'U';
type Link = { brands: Set<Company>; wins: Set<Company>; outside: boolean };
const id = (v: unknown) => (Number.isSafeInteger(v) && Number(v) > 0 ? Number(v) : null);
const object = (x: unknown): Row => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Row) : {});
const arr = (x: unknown): Row[] => (Array.isArray(x) ? x.map(object) : []);
const names = (x: unknown) =>
  arr(x)
    .map((y) => clean(y.label, 60))
    .filter(Boolean);
const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort();
export const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
const companyOf = (v: string): Company | undefined => {
  const n = normalize(v);
  return n === 'rutherford' ? 'R' : n === 'veoria' ? 'V' : undefined;
};
const brandsFrom = (values: string[]) => new Set(values.map(companyOf).filter((x): x is Company => !!x));
const marketing = new Map([
  ['subscribed', 'Abonné'],
  ['unsubscribed', 'Désabonné'],
  ['bounced', 'Rebond'],
  ['archived', 'Archivé'],
  ['no_consent', 'Sans consentement'],
  ['pending_consent', 'Confirmation en attente'],
  ['pending_upgrade', 'Mise à niveau en attente'],
]);
function fields(rows: Row[], wanted: string[]) {
  const codes: Record<string, string> = {};
  for (const name of wanted) {
    const matches = rows.filter((x) => x.is_custom_field === true && x.field_name === name);
    if (matches.length !== 1 || typeof matches[0].field_code !== 'string')
      throw Error('Contact fields unavailable');
    codes[name] = matches[0].field_code;
  }
  return codes;
}
function itemValue(x: unknown) {
  const entries = arr(x),
    primary = entries.filter((a) => a.primary === true);
  return primary.length === 1 ? String(primary[0].value || '').trim() : '';
}

function emailFor(p: Row, control: string) {
  const email = itemValue(p.emails);
  const status = marketing.get(String(p.marketing_status)) || 'Inconnu';
  const why = !email
    ? 'Aucune adresse principale'
    : !checkConsoleEmail(email).valid
      ? 'Adresse invalide'
      : p.marketing_status !== 'subscribed'
        ? 'Statut Pipedrive · ' + status
        : /rebond|bounc|anomalie|invalide|desabonn|rejet|inexistant|refus|aucun e-?mail|bloque|spam|injoignable|suspect|doublon/.test(
              normalize(control),
            )
          ? 'Adresse signalée à vérifier'
          : '';
  return { email: email.length <= 200 && !/[\u0000-\u001f]/.test(email) ? email : '', status, why };
}

function index(rows: Row[]) {
  const out = new Map<number, Row>();
  for (const row of rows) {
    const key = id(row.id);
    if (!key || row.is_deleted === true || out.has(key)) throw Error('Invalid contact page');
    out.set(key, row);
  }
  return out;
}

export async function collectContacts(token: string, call = fetch) {
  const list = pipedriveReader(token, AbortSignal.timeout(70000), call);
  const [configured, pf, of] = await Promise.all([
    list('pipelines'),
    list('personFields'),
    list('organizationFields'),
  ]);
  if (
    !companies.every((b) => configured.some((p) => p.id === pipelines[b].id && p.name === pipelines[b].name))
  )
    throw Error('Pipeline mapping changed');
  const languageKey = 'Segment emailing 24-11-2026';
  const pk = fields(pf, ['Products', 'Contrôle email', languageKey, 'Department']);
  const ok = fields(of, ['Products', 'Country Export', 'Distributor']);
  const flags = {
    sort_by: 'id',
    sort_direction: 'asc',
    include_labels: 'true',
    include_option_labels: 'true',
  };
  const people = index(
    await list('persons', {
      ...flags,
      include_fields: 'marketing_status',
      custom_fields: Object.values(pk).join(','),
    }),
  );
  const orgs = index(await list('organizations', { ...flags, custom_fields: Object.values(ok).join(',') }));
  if (
    !people.size ||
    !orgs.size ||
    ![...people.values()].some((p) => marketing.has(String(p.marketing_status)))
  )
    throw Error('Contact data unavailable');

  // Keep only relationship IDs and outcomes. An unrelated pipeline can exclude a
  // record from the review queue, never grant it to one of the two companies.
  const byPerson = new Map<number, Link>(),
    byOrg = new Map<number, Link>();
  function relate(index: Map<number, Link>, value: unknown, company: Company | undefined, won: boolean) {
    const key = id(value);
    if (!key) return;
    const one: Link = index.get(key) || { brands: new Set(), wins: new Set(), outside: false };
    if (company) {
      one.brands.add(company);
      if (won) one.wins.add(company);
    } else one.outside = true;
    index.set(key, one);
  }
  const pipelinesSeen = new Set<Company>();
  const deals = await list('deals', { sort_by: 'id', sort_direction: 'asc' });
  for (const d of deals) {
    if (d.is_deleted) continue;
    const company = companies.find((b) => pipelines[b].id === d.pipeline_id);
    if (company) pipelinesSeen.add(company);
    relate(byOrg, d.org_id, company, d.status === 'won');
    relate(byPerson, d.person_id, company, d.status === 'won');
  }
  if (pipelinesSeen.size !== 2) throw Error('Missing pipeline');
  const custom = (p: Row, k: string) => object(p.custom_fields)[k];
  const nodes = new Map<number, ChannelOrg>();
  for (const [oid, o] of orgs) {
    const link = byOrg.get(oid);
    const labels = names(o.labels);
    const brands = brandsFrom([...labels, ...names(custom(o, ok.Products))]);
    for (const b of link?.brands || []) brands.add(b);
    const ref = custom(o, ok.Distributor);
    nodes.set(oid, {
      id: oid,
      name: clean(o.name, 125),
      country: clean(object(o.address).country || custom(o, ok['Country Export']), 80),
      labels,
      brands,
      wins: link?.wins || new Set<Company>(),
      outside: !!link?.outside,
      parent: id(ref) || id(object(ref).id),
    });
  }
  const graph = channelGraph(nodes);
  const channels = [];
  for (const [oid, link] of byOrg) {
    if (!link.brands.size) continue;
    if (!nodes.has(oid)) throw Error('Contact data unavailable');
    for (const b of link.brands) {
      channels.push({
        brand: b,
        data: { entity: 'organization' as const, id: oid, ...graph.channel(oid, b) },
      });
    }
  }
  const blocked = new Set<string>();
  const delivery = new Map<number, ReturnType<typeof emailFor>>();
  for (const [pid, p] of people) {
    const d = emailFor(p, clean(custom(p, pk['Contrôle email']), 300));
    if (d.email && d.why) blocked.add(d.email.toLowerCase());
    delivery.set(pid, d);
  }

  const partnerEmails = new Set<string>();
  for (const [pid, p] of people) {
    const email = delivery.get(pid)!.email;
    if (!email) continue;
    const hint = graph.contact(id(p.org_id), 'U', names(p.labels), email);
    if (['distributor', 'reseller', 'other'].includes(hint.role)) partnerEmails.add(email.toLowerCase());
  }
  const entries = [];
  for (const [pid, p] of people) {
    const oid = id(p.org_id),
      org = oid ? orgs.get(oid) : undefined;
    const personLink = byPerson.get(pid),
      orgLink = oid ? byOrg.get(oid) : undefined;
    const personProducts = names(custom(p, pk.Products)),
      orgProducts = org ? names(custom(org, ok.Products)) : [];
    const pLabels = names(p.labels),
      oLabels = names(org?.labels);
    const personBrands = brandsFrom([...personProducts, ...pLabels]);
    const orgBrands = brandsFrom([...orgProducts, ...oLabels]);
    for (const b of personLink?.brands || []) personBrands.add(b);
    for (const b of orgLink?.brands || []) orgBrands.add(b);
    // A shared customer alone does not establish that the contact works with both companies.
    const outside = personLink?.outside || orgLink?.outside;
    const assigned = personBrands.size
      ? personBrands
      : !outside && orgBrands.size === 1
        ? orgBrands
        : new Set<Company>();
    if (!assigned.size && outside) continue;
    const variants: Brand[] = assigned.size ? [...assigned] : ['U'];
    const deliveryInfo = delivery.get(pid)!;
    const labels = unique([...pLabels, ...oLabels]);
    const country = clean(
      object(org?.address).country ||
        object(p.postal_address).country ||
        (org && custom(org, ok['Country Export'])),
      80,
    );
    const language = clean(custom(p, pk[languageKey]), 48) || 'Non renseignée';
    const technical =
      deliveryInfo.why ||
      (blocked.has(deliveryInfo.email.toLowerCase()) ? 'Statuts contradictoires pour cette adresse' : '');
    for (const b of variants) {
      const confirmed = b !== 'U' && (personLink?.wins.has(b) || orgLink?.wins.has(b));
      const unambiguous = variants.length === 1 && orgBrands.size < 2;
      const customer = confirmed || (unambiguous && labels.includes('Customer'));
      const lead =
        labels.some((s) => /^(prospect|(hot|warm|cold) lead)$/i.test(s)) ||
        (b !== 'U' && (personLink?.brands.has(b) || orgLink?.brands.has(b)));
      const channel = graph.contact(oid, b, pLabels, deliveryInfo.email);
      if (channel.role === 'end' && partnerEmails.has(deliveryInfo.email.toLowerCase())) {
        channel.role = 'review';
        channel.endCustomer = '';
        channel.channelNote = 'Adresse également utilisée par un partenaire. Interlocuteur à vérifier.';
      }
      const partner = ['distributor', 'reseller', 'other'].includes(channel.role);
      const kind = partner ? 'partner' : customer ? 'client' : lead ? 'prospect' : 'unknown';
      const reason = b === 'U' ? 'Entreprise à attribuer' : technical;
      const inScope = (label: string) => !companyOf(label) || companyOf(label) === b;
      const data = {
        ...channel,
        id: pid,
        name: clean(p.name, 150) || 'Contact #' + pid,
        email: deliveryInfo.email,
        phone: clean(itemValue(p.phones), 55),
        job: clean(p.job_title || custom(p, pk.Department), 100),
        orgId: org ? oid : null,
        orgName: clean(org?.name, 125),
        linked: !!(b !== 'U' && orgLink?.brands.has(b)),
        country: country || 'Non renseigné',
        language,
        labels: labels.filter(inScope),
        products: unique([...personProducts, ...orgProducts]).filter(inScope),
        marketing: deliveryInfo.status,
        kind,
        eligible: !reason,
        reason,
      };
      entries.push({ brand: b, data });
    }
  }
  if (!entries.length) throw Error('Missing contacts');
  return { contacts: entries, channels };
}

export function parseContactFilters(raw: unknown) {
  const input = object(raw),
    params: Record<string, string> = {};
  const allowed = new Set([
    'brand',
    'q',
    'orgId',
    'kind',
    'role',
    'distributor',
    'reseller',
    'country',
    'language',
    'label',
    'product',
    'marketing',
    'audience',
    'assignment',
    'page',
  ]);
  for (const [key, val] of Object.entries(input)) {
    if (!allowed.has(key) || (typeof val !== 'string' && typeof val !== 'number')) return null;
    const value = String(val).trim();
    if (!value) continue;
    if (value.length > 200 || /[\u0000-\u001f]/.test(value)) return null;
    params[key] = key === 'q' ? normalize(value) : value;
  }
  if (!['R', 'V', 'A'].includes(params.brand)) return null;
  if (params.page && !/^[1-9]\d{0,4}$/.test(params.page)) return null;
  if (params.orgId && (!/^[1-9]\d{0,15}$/.test(params.orgId) || !id(Number(params.orgId)))) return null;
  if (params.role && !['end', 'distributor', 'reseller', 'other', 'review'].includes(params.role))
    return null;
  if (params.kind && !['client', 'prospect', 'partner', 'unknown'].includes(params.kind)) return null;
  if (params.assignment && !['assigned', 'unassigned'].includes(params.assignment)) return null;
  if (params.audience && !['0', '1'].includes(params.audience)) return null;
  return params;
}

// Keep each RPC small, even for international names and numerous labels.
// PostgreSQL jsonb cannot represent NULs or isolated UTF-16 surrogate halves.
export function* contactBatches(directory: Awaited<ReturnType<typeof collectContacts>>) {
  const entries = [...directory.contacts, ...directory.channels];
  if (!entries.length) throw Error('Missing contacts');
  for (let offset = 0; offset < entries.length; offset += 300) {
    const payload = entries.slice(offset, offset + 300).map(({ brand, data }) => {
      const safe = (s: string) => s.replace(/[\u0000\ud800-\udfff]/gu, '');
      const fields = Object.fromEntries(
        Object.entries(data).map(([k, v]) => [
          k,
          typeof v === 'string' ? safe(v) : Array.isArray(v) ? v.map(safe) : v,
        ]),
      );
      if ('email' in data && fields.email !== data.email) {
        fields.email = '';
        fields.eligible = false;
        fields.reason = 'Adresse invalide';
      }
      return { brand, data: fields };
    });
    yield { part: offset / 300, expected: entries.length, payload };
  }
}
