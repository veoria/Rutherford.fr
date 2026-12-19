// Offline importer. Input files are private, never commit them to the website.
// Asana: root tasks in Console Validation V2 / Support ticket, created_at as date.
// Pipedrive: Rutherford WON deals only, local_won_date as date, Order number as order.
// Convert the inputs to a review queue; only exact deal IDs join across systems.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2];
if (!dir) throw Error('Expected private input directory');
function read(prefix) {
  const files = readdirSync(dir).filter((f) => new RegExp('^' + prefix + '[0-9]*\\.json$').test(f));
  if (!files.length) throw Error('Missing ' + prefix);
  return files.flatMap((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')));
}
const rows = new Map();
const localDay = (date) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date(date));
const clean = (v) =>
  (v || '')
    .replace(/\S+@\S+/g, '[…]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
function parse(t, ticket = false) {
  const original = clean(t.name);
  const parts = original.replace(/[-– ]*ID\s*\d+\s*$/i, '').split(/\s+[-–]\s+/);
  const hasCountry = parts.length >= 2 && parts[0].length <= 40 && !parts[0].startsWith('[');
  const country = clean(t.country) || (hasCountry ? parts.shift() : '');
  if (t.country && hasCountry && parts[0] === country) parts.shift();
  const company = original.match(/^\[([^\]]+)\]/)?.[1] || (ticket && !hasCountry ? '' : parts.shift());
  const domain = /^[a-z0-9.-]+$/.test(t.domain || '') ? t.domain.toLowerCase() : null;
  return {
    country,
    company: clean(company),
    machine: ticket ? '' : clean(parts.join(' - ')),
    domain,
    source: domain === 'xrite.com' ? 'X-Rite' : null,
    gid: t.gid || null,
    ref: null,
    won: null,
    po: null,
    ticket: null,
    validated: null,
    eligibility: null,
  };
}
const test = (t) => /\b(test|testing|zap1|dummy)\b/i.test(t.name) || t.id === 1800;
for (const t of read('validations')) {
  if (test(t)) continue;
  const ref = Number(t.name.match(/\bID\s*(\d+)\s*$/i)?.[1]) || null;
  const key = ref ? 'deal:' + ref : 'cv:' + t.gid;
  if (rows.has(key) && rows.get(key).gid !== t.gid) throw Error('Review conflicting validations ' + key);
  rows.set(key, {
    ...parse(t),
    key,
    ref,
    validated: localDay(t.date),
    eligibility:
      t.section === 'Can be connected' ? 'eligible' : t.section === 'Rejected' ? 'rejected' : 'review',
  });
}
for (const t of read('orders')) {
  if (test(t)) continue;
  const key = 'deal:' + t.id;
  const cv = rows.get(key);
  const order = parse(t);
  const clash = cv?.country && order.country && cv.country.toLowerCase() !== order.country.toLowerCase();
  rows.set(key, {
    ...(cv || order),
    key,
    ref: t.id,
    won: t.date,
    po: clean(String(t.order || '')) || null,
    ...(clash ? { country: cv.country + ' / ' + order.country } : {}),
  });
}
for (const t of read('support')) {
  if (test(t)) continue;
  const key = 'ticket:' + t.gid;
  rows.set(key, { ...parse(t, true), key, ticket: localDay(t.date) });
}
// Optional, manually checked press file, indexed by deal id. Fail closed:
// a similar company name, shared order or related contact cannot identify a press.
if (readdirSync(dir).includes('presses.json')) {
  const presses = JSON.parse(readFileSync(join(dir, 'presses.json'), 'utf8'));
  const valid = {
    model: (v) => typeof v === 'string' && v && clean(v) === v,
    console: (v) => typeof v === 'string' && v && clean(v) === v,
    format: (v) => ['B0', 'B1', 'B2'].includes(v),
    serial: (v) => typeof v === 'string' && /^[a-zA-Z0-9./-]{1,48}$/.test(v),
    year: (v) => Number.isInteger(v) && v >= 1900 && v <= new Date().getFullYear(),
    units: (v) => Number.isInteger(v) && v > 0 && v <= 32,
    coater: (v) => typeof v === 'boolean',
    keys: (v) => Number.isInteger(v) && v > 0 && v <= 128,
    identification: (v) => ['plate', 'transcription', 'crm'].includes(v),
    configuration: (v) => ['photo', 'model', 'crm', 'declared', 'conflict'].includes(v),
  };
  for (const [id, press] of Object.entries(presses)) {
    const row = rows.get('deal:' + id);
    if (
      !row ||
      !press.model ||
      Object.entries(press).some(([field, v]) => !Object.hasOwn(valid, field) || !valid[field](v)) ||
      ((press.serial || press.year) && !press.identification) ||
      (press.units && (!press.configuration || press.configuration === 'conflict')) ||
      (press.coater && !press.units)
    )
      throw Error('Review press data for deal ' + id);
    row.press = press;
  }
}
console.log(JSON.stringify([...rows.values()]));
