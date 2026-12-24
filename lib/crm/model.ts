import { countryFromDealTitle } from './deal-country';
import { publicProfiles, type Social } from './organisation-social';
export const companies = ['R', 'V'] as const;
export type Company = (typeof companies)[number];
export type Deal = {
  id: number;
  b: Company;
  o: number | null;
  t: string;
  titleCountry?: string;
  s: 'won' | 'lost' | 'open';
  g: number;
  c: string;
  v: number;
  a: string;
  u: string;
  w?: string;
  l?: string;
  due?: string;
  pr?: string;
  y?: string;
  n?: string;
  k?: string;
  po?: string;
  notes: number;
  todo: number;
  items: number;
  products?: string[];
  mail: number;
};
export type Org = { id: number; name: string; country: string; city: string; social?: Social };
export type Snapshot = { company: Company; as_of: string; deals: Deal[]; orgs: Org[] };
export type Activity = {
  ref: number;
  machine?: string;
  company?: string;
  country?: string;
  validated?: string;
  eligibility?: string;
  source?: string;
  press?: {
    model?: string;
    configuration?: string;
    units?: number;
    format?: string;
    serial?: string;
    keys?: number;
    console?: string;
    year?: number;
    coater?: boolean;
  };
};
export function clean(x: unknown, max = 120) {
  return typeof x === 'string' || typeof x === 'number'
    ? String(x)
        .replace(/\S+@\S+\.\S+/g, '…')
        .trim()
        .slice(0, max)
    : '';
}
export function enrich(d: Deal, v?: Activity) {
  const p = v?.press;
  // Older snapshots predate the derived field stored by refresh().
  const titleCountry = d.titleCountry || countryFromDealTitle(d.t);
  const n = Number(d.n);
  const units =
    p?.configuration === 'conflict'
      ? null
      : p?.units || (n >= 1 && n <= 12 && Number.isInteger(n) ? n : null);
  const declared =
    !p?.units &&
    !d.n &&
    !p?.configuration &&
    /^(?:Heidelberg[\s:]+)?(?:XL|CD|CX|SM|SX)\s?(?:52|74|75|92|102|104|105|106)\s?-\s?([2-9]|10|12)(?:\s*(?:UV|P))?\s*$/i.exec(
      v?.machine || '',
    );
  const hasPress = p || v?.machine || d.pr || d.n || d.y || d.k;
  return {
    ...d,
    titleCountry,
    ...(titleCountry || v?.validated ? { country: titleCountry || clean(v?.country) } : {}),
    ...(v?.validated
      ? {
          val: v.validated,
          elig: v.eligibility || 'review',
          src: clean(v.source),
          company: clean(v.company),
          validationCountry: clean(v.country),
        }
      : {}),
    press: hasPress
      ? {
          model: clean(p?.model || v?.machine),
          format: p?.format,
          coater: p?.coater,
          serial: clean(p?.serial) || undefined,
          units: units || (declared ? +declared[1] : undefined),
          inferred: declared ? true : undefined,
          year: p?.year || (/^(19|20)\d{2}$/.test(d.y || '') ? d.y : undefined),
          keys: p?.keys || d.k,
          console: p?.console || d.pr,
          check: !!d.n && !units,
        }
      : undefined,
  };
}

// Filter in SQL first. Reject a mixed or incomplete projection at the application boundary too.
export function project(scopes: Company[], parts: Snapshot[], history: Map<number, Activity>) {
  if (
    !scopes.length ||
    parts.length !== scopes.length ||
    !scopes.every((b) => parts.some((p) => p.company === b))
  )
    throw Error('CRM scope mismatch');
  const ds = [],
    orgs: Record<number, Org> = {},
    ids = new Set<number>();
  for (const part of parts) {
    const linked = new Set<number>();
    for (const d of part.deals) {
      if (d.b !== part.company || ids.has(d.id) || !Number.isSafeInteger(d.id))
        throw Error('CRM deal mismatch');
      ids.add(d.id);
      if (d.o) linked.add(d.o);
      ds.push(enrich(d, d.b === 'R' ? history.get(d.id) : undefined));
    }
    for (const o of part.orgs) {
      if (!linked.has(o.id) || !Number.isSafeInteger(o.id)) throw Error('CRM organization mismatch');
      orgs[o.id] = { id: o.id, name: o.name, city: o.city, country: o.country, social: publicProfiles(o.social) };
    }
  }
  return { ds, orgs, scopes, asOf: parts.map((p) => p.as_of).sort()[0] };
}
