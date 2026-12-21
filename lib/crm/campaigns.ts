import { parseContactFilters } from './contacts';
type Row = Record<string, unknown>;
const record = (x: unknown): x is Row => typeof x === 'object' && x !== null && !Array.isArray(x);
const positive = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x > 0;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const isText = (s: unknown, n: number): s is string =>
  typeof s === 'string' && s.length <= n && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff]/u.test(s);
const verbs = [
  'list',
  'get',
  'preview',
  'save',
  'prepare',
  'archive',
  'pause',
  'resume',
  'approve',
  'done',
  'skip',
  'replied',
  'stop',
];

export function campaignRequest(raw: unknown) {
  if (!record(raw)) return null;
  const { brand, action } = raw;
  if ((brand !== 'R' && brand !== 'V') || typeof action !== 'string' || !verbs.includes(action)) return null;
  const out: Row & { brand: 'R' | 'V' } = { brand, action };
  if (raw.page !== undefined) {
    if (!positive(raw.page) || raw.page > 9999) return null;
    out.page = raw.page;
  }
  if (!['list', 'preview', 'save'].includes(action) || (action === 'save' && raw.id !== undefined)) {
    if (typeof raw.id !== 'string' || !uuid.test(raw.id)) return null;
    out.id = raw.id;
    if (action !== 'get') {
      if (!positive(raw.revision) || raw.revision > 2147483647) return null;
      out.revision = raw.revision;
    }
  }
  if (['approve', 'done', 'skip', 'replied', 'stop'].includes(action)) {
    if (!positive(raw.person)) return null;
    out.person = raw.person;
  }
  if (action === 'approve') {
    if (
      !isText(raw.text, 3000) ||
      !raw.text.trim() ||
      /[{}]{2}/.test(raw.text) ||
      typeof raw.connected !== 'boolean'
    )
      return null;
    out.text = raw.text.trim();
    out.connected = raw.connected;
  }
  if (action === 'prepare') {
    if (
      typeof raw.asOf !== 'string' ||
      raw.asOf.length > 45 ||
      !/^\d{4}-\d\d-\d\dT/.test(raw.asOf) ||
      !Number.isFinite(Date.parse(raw.asOf))
    )
      return null;
    out.asOf = raw.asOf;
    if (raw.audienceRevision !== undefined) {
      if (typeof raw.audienceRevision !== 'string' || !/^[0-9a-f]{64}$/.test(raw.audienceRevision))
        return null;
      out.audienceRevision = raw.audienceRevision;
    }
  }
  if (action === 'preview' || action === 'save') {
    if (!record(raw.filters) || 'brand' in raw.filters || 'page' in raw.filters) return null;
    const filters = parseContactFilters({ ...raw.filters, brand });
    if (!filters || filters.assignment === 'unassigned') return null;
    delete filters.brand;
    out.filters = filters;
  }
  if (action === 'save') {
    if (
      !isText(raw.name, 120) ||
      !raw.name.trim() ||
      /[\r\n]/.test(raw.name) ||
      !Array.isArray(raw.steps) ||
      !raw.steps.length ||
      raw.steps.length > 8
    )
      return null;
    const steps = [];
    const linkedinOwners = new Set<string>();
    for (const step of raw.steps) {
      if (!record(step)) return null;
      const { channel, delay, body, subject } = step;
      if (
        typeof channel !== 'string' ||
        !['email', 'invite', 'linkedin', 'call'].includes(channel) ||
        typeof delay !== 'number' ||
        !Number.isInteger(delay) ||
        delay < 0 ||
        delay > 90 ||
        (!steps.length && delay !== 0) ||
        !isText(body, channel === 'invite' ? 200 : 3000) ||
        !isText(subject, 160) ||
        /[\r\n]/.test(subject)
      )
        return null;
      if (step.assignee !== undefined && (typeof step.assignee !== 'string' || !uuid.test(step.assignee))) return null;
      const assignee = step.assignee?.toLowerCase();
      if (channel === 'invite' || channel === 'linkedin') {
        linkedinOwners.add(assignee ?? 'admin');
        if (linkedinOwners.size > 1) return null;
      }
      steps.push({
        channel, delay, subject: channel === 'email' ? subject.trim() : '', body: body.trim(),
        ...(assignee ? { assignee } : {}),
      });
    }
    out.steps = steps;
    out.name = raw.name.trim();
  }
  return out;
}
