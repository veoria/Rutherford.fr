// Deliberately isolated from CRM records, storage and network clients.
export const maxArchiveBytes = 2 * 1024 * 1024;
export const journalCodes = ['AC', 'AN', 'B1', 'OD', 'VE', 'ODSOGEC'];

export function canReadArchives(scopes) {
  return Array.isArray(scopes) && scopes.length === 2 && scopes.includes('R') && scopes.includes('V');
}

function check(ok) {
  if (!ok) throw new Error('Archive Cogilog invalide');
}
function fields(record, names) {
  check(
    record !== null && typeof record === 'object' && !Array.isArray(record) &&
    Object.keys(record).length === names.length && names.every((key) => Object.hasOwn(record, key)),
  );
}
const int = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
const cents = (value) => Math.round(value * 100);
const amount = (value) => Number.isFinite(value) && value >= 0 && value <= 1e11 && cents(value) / 100 === value;
const uniqueList = (a, max, valid) =>
  Array.isArray(a) && a.length <= max && a.every(valid) && new Set(a).size === a.length;

export function parseArchive(buffer) {
  check(buffer.byteLength > 0 && buffer.byteLength <= maxArchiveBytes);
  const archive = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer));
  fields(archive, ['format', 'company', 'sales', 'journals']);
  check(archive.format === 'plf-cogilog-1' && archive.company === 'PLF DAVID');
  const { sales, journals } = archive;
  check(Array.isArray(sales) && sales.length <= 10000);
  check(Array.isArray(journals) && journals.length <= journalCodes.length * 5);
  check(sales.length + journals.length > 0);
  const seen = new Set();
  for (const sale of sales) {
    fields(sale, ['ref', 'year', 'type', 'orders', 'ids']);
    const { ref, year, type, orders, ids } = sale;
    check(typeof ref === 'string' && /^(FA|AV)\d{6}$/.test(ref) && !seen.has(ref));
    check(int(year, 2018, 2023) && Number(ref.slice(2, 4)) === year - 2000);
    check(type === (ref.startsWith('FA') ? 'invoice' : 'credit_note'));
    check(uniqueList(orders, 2, (s) => typeof s === 'string' && /^\d{5,7}$/.test(s)));
    check(uniqueList(ids, 50, (id) => int(id, 1, Number.MAX_SAFE_INTEGER)));
    seen.add(ref);
  }
  for (const journal of journals) {
    fields(journal, ['year', 'code', 'count', 'debit', 'credit']);
    const { year, code, count, debit, credit } = journal;
    check(int(year, 2018, 2022) && journalCodes.includes(code));
    check(int(count, 1, 10000000) && amount(debit) && amount(credit));
    const key = year + ':' + code;
    check(!seen.has(key));
    seen.add(key);
  }
  sales.sort((a, b) => b.year - a.year || b.ref.slice(2).localeCompare(a.ref.slice(2)));
  journals.sort((a, b) => b.year - a.year || a.code.localeCompare(b.code));
  return { sales, journals };
}

export function filterSales(sales, year, query) {
  const q = query.toUpperCase().replace(/[\s-]/g, '');
  return sales.filter((row) =>
    (!year || row.year === Number(year)) &&
    (!q || row.ref.includes(q) || row.orders.some((s) => s.includes(q)) || row.ids.some((id) => String(id).includes(q))),
  );
}

export function journalSummary(journals, year) {
  const rows = journals.filter((row) => !year || row.year === Number(year));
  if (!rows.length) return { rows, total: null };
  let count = 0, debit = 0, credit = 0;
  for (const row of rows) {
    count += row.count;
    debit += cents(row.debit);
    credit += cents(row.credit);
  }
  return { rows, total: { count, debit: debit / 100, credit: credit / 100 } };
}
