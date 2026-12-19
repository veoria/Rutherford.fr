import { checkConsoleEmail } from './console-email';
export { checkConsoleEmail };

// Display convention in sheet travel order, not a customer's job recipe.
export const inkOrder = 'KCMYOGV';
export function processInk(group: number, units: number) {
  if (group < 1 || group > units) return null;
  if (group === 1) return 'K';
  if (units === 7 || (units >= 4 && group <= 4)) return inkOrder[group - 1];
  return null;
}

// Only machine identifiers belong here. Never expose raw CRM notes, images,
// contact details, software keys or peripheral serial numbers.
export type Press = {
  model: string;
  format?: 'B0' | 'B1' | 'B2';
  units?: number;
  coater?: boolean;
  year?: number;
  serial?: string;
  keys?: number;
  console?: string;
  identification?: 'plate' | 'transcription' | 'crm';
  configuration?: 'photo' | 'model' | 'crm' | 'declared' | 'conflict';
};

export function describePress(r: Activity) {
  return r.press?.model || r.machine;
}

export function matchesActivity(r: Activity, query: string) {
  const clean = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '');
  const p = r.press;
  const needle = clean(query);
  return (
    !needle ||
    [
      r.company,
      r.country,
      r.machine,
      r.ref,
      r.po,
      r.source,
      p?.model,
      p?.serial,
      p?.year,
      p?.format,
      p?.console,
    ].some((value) => value != null && clean(String(value)).includes(needle))
  );
}

// Calendar-year statistics. A validation belongs to its submission year,
// even when the corresponding deal is won later. Orders use the won date.
export type Activity = {
  ref: number | null;
  company: string;
  machine: string;
  press?: Press | null;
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
  const { orders } = activityTotals(deals);
  return {
    validations,
    converted,
    tickets,
    deals,
    orders,
    rate: validations.length ? Math.round((100 * converted.length) / validations.length) : null,
  };
}

// A sales stage describes a reseller's work. Only a source order can mark a deal won.
export const salesSteps = ['open', 'contacted', 'quoted', 'negotiating', 'closed'] as const;
export type SalesStep = (typeof salesSteps)[number];
export function canFollow(row: Activity) {
  return !!(row.validated && !row.won && row.eligibility !== 'rejected');
}
export type ClientFile = {
  stages: Record<string, SalesStep>;
  company: string;
  country: string;
  person: string;
  email: string;
  phone: string;
  notes: string;
  action: string;
  due: string;
  version: number;
};
export type Directory = { name: string; country: string | null; systems?: number; updates?: number }[];
export const blankClient = (company = '', country = ''): ClientFile => ({
  company,
  country,
  stages: {},
  person: '',
  email: '',
  phone: '',
  notes: '',
  action: '',
  due: '',
  version: 0,
});
export function clientKey({ company, country }: Pick<ClientFile, 'company' | 'country'>) {
  const normalize = (text: string) =>
    text
      .normalize('NFC')
      .trim()
      .toLowerCase()
      .replace(/\s*(?:&|\band\b)\s*/g, ' & ')
      .replace(/\s+/g, ' ');
  return JSON.stringify([normalize(country), normalize(company)]);
}
export function readClientFile(input: unknown): ClientFile | null {
  if (!input || typeof input !== 'object') return null;
  const data = input as Record<string, unknown>;
  const file = blankClient();
  for (const field of ['company', 'country', 'person', 'email', 'phone', 'notes', 'action', 'due'] as const) {
    const value = data[field];
    if (
      typeof value !== 'string' ||
      value.includes('\0') ||
      value.length >
        { company: 160, country: 100, person: 100, email: 254, phone: 48, notes: 4000, action: 200, due: 10 }[
          field
        ]
    )
      return null;
    file[field] = value.trim();
  }
  if (
    !file.company ||
    typeof data.version !== 'number' ||
    !Number.isSafeInteger(data.version) ||
    data.version < 0 ||
    data.version >= 2147483647
  )
    return null;
  if (file.email && !checkConsoleEmail(file.email).valid) return null;
  if (
    file.due &&
    (!file.action ||
      !/^\d{4}-\d\d-\d\d$/.test(file.due) ||
      !Number.isFinite(Date.parse(file.due)) ||
      new Date(file.due).toISOString().slice(0, 10) !== file.due)
  )
    return null;
  if (data.stages !== undefined) {
    if (!data.stages || typeof data.stages !== 'object' || Array.isArray(data.stages)) return null;
    const stages = Object.entries(data.stages);
    if (stages.length > 500) return null;
    for (const [key, value] of stages) {
      if (!/^[1-9]\d{0,14}$/.test(key) || !salesSteps.includes(value)) return null;
      if (value !== 'open') file.stages[key] = value;
    }
  }
  file.version = data.version;
  return file;
}

export function clientBook(rows: Activity[], files: ClientFile[], directory: Directory = []) {
  const map = new Map<
    string,
    { key: string; file: ClientFile; rows: Activity[]; systems?: number; updates?: number }
  >();
  const ensure = (file: ClientFile) => {
    const key = clientKey(file);
    if (!map.has(key)) map.set(key, { key, file, rows: [] });
    return map.get(key)!;
  };
  for (const file of files) ensure(file);
  for (const c of directory) {
    if (!c.name?.trim() || c.name.includes('@')) continue;
    const entry = ensure(blankClient(c.name, c.country || ''));
    entry.systems = c.systems;
    entry.updates = c.updates;
  }
  for (const r of rows) if (r.company.trim()) ensure(blankClient(r.company, r.country)).rows.push(r);
  return [...map.values()].map((entry) => {
    const sorted = entry.rows.slice().sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)));
    const machines = new Map<string, Activity[]>();
    sorted.forEach((r, i) => {
      if (!r.press) return;
      const k = r.press.serial ? r.press.model.trim().toLowerCase() + '#' + r.press.serial : 'row:' + i;
      const machine = machines.get(k) ?? [];
      machine.push(r);
      machines.set(k, machine);
    });
    // A later order on the same machine is context, never a retroactive win.
    const related = new Map<number, Activity>();
    for (const samePress of machines.values()) {
      for (const row of samePress) {
        if (!row.ref || !row.validated || row.won) continue;
        const order = samePress.find(
          (other) => other.won && other.won >= row.validated! && other.ref !== row.ref
        );
        if (order) related.set(row.ref, order);
      }
    }
    return {
      ...entry,
      related,
      rows: sorted,
      machines: [...machines.values()],
      last: sorted.length ? lastActivity(sorted[0]) : '',
      counts: activityTotals(sorted),
    };
  });
}
const lastActivity = (r: Activity) => [r.validated || '', r.won || '', r.ticket || ''].sort()[2];
export function activityTotals(rows: Activity[]) {
  const orders = new Map<string, Activity[]>();
  for (const r of rows) {
    if (!r.won) continue;
    const id = r.po ? 'po:' + r.po.trim().toUpperCase() : 'deal:' + r.ref;
    const group = orders.get(id) ?? [];
    group.push(r);
    orders.set(id, group);
  }
  return {
    orders: [...orders.values()],
    cv: rows.filter((r) => r.validated).length,
    support: rows.filter((r) => r.ticket).length,
  };
}
