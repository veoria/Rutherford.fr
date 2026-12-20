// Local, annual commercial totals only. No raw ledger data or free-form notes.
export function parseRevenue(text) {
  function check(ok) {
    if (!ok) throw new Error('Bilan incompatible');
  }
  check(typeof text === 'string' && text.length <= 16000);
  const data = JSON.parse(text);
  check(data?.format === 'rutherford-revenue-1' && Object.keys(data).length === 3);
  const { asOf, exercises } = data;
  check(typeof asOf === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(asOf));
  check(Number.isFinite(Date.parse(asOf)) && new Date(asOf).toISOString().slice(0, 10) === asOf);
  const last = Number(asOf.slice(0,4));
  check(last >= 2008 && last <= 2100 && Array.isArray(exercises) && exercises.length === last - 2007);
  let cumulative = 0;
  const rows = exercises.map((entry, i) => {
    check(entry?.year === i + 2008 && Object.keys(entry).length === 2);
    check(Number.isSafeInteger(entry.net) && Math.abs(entry.net) <= 1e13);
    cumulative += entry.net;
    return { year: entry.year, net: entry.net, cumulative };
  });
  return { asOf: asOf.split('-').reverse().join('/'), rows };
}
