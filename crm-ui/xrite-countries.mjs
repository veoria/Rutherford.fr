import { soldSystems, foldSales } from './sales.mjs';
import { COUNTRIES } from '../lib/countries.ts';

// Only allow country labels from our list. Never render a raw CRM string in
// the shareable view or CSV (including unknown, malformed or formula text).
const labels = new Map();
const key = s => foldSales(s).replace(/[’‘]/g, "'").replace(/[‐‑–—]/g, '-');
const french = new Intl.DisplayNames('fr', {type:'region'});
for (const {code, name} of [...COUNTRIES, {code:'RE',name:'Réunion'}]) {
  const fr = french.of(code) || name;
  for (const label of [fr, name, code]) labels.set(key(label), code);
}
// Safari and the server can use different region labels for the same code.
const aliases = {
  USA:'US', UK:'GB', UAE:'AE', EAU:'AE', 'Réunion':'RE',
  Chine:'CN', 'Chine continentale':'CN', 'Mainland China':'CN', 'China mainland':'CN',
  'Hong Kong':'HK', 'Macao':'MO', 'Taïwan':'TW',
};
for (const [label,code] of Object.entries(aliases))
  labels.set(key(label),code);

export function xriteCountries(rows, deals) {
  const titles = new Map(deals.filter(d => d.b === 'R').map(d => [d.id,labels.get(key(d.titleCountry || ''))]));
  const { items } = soldSystems(rows.filter(r => r.xrite === 'Facturé'));
  const counts = new Map();
  for (const {id, countries} of items) {
    // Determine the country per net ID, even on a multi-country invoice.
    const known = new Set([...countries].map(c => labels.get(key(c))).filter(Boolean));
    const code = titles.get(id) || (known.size === 1 ? [...known][0] : '');
    counts.set(code, (counts.get(code) || 0) + 1);
  }
  return [...counts].map(([code, count]) => ({code, count}));
}

export function countryTable(groups, language) {
  const en = language === 'en';
  const display = en ? new Intl.DisplayNames('en', {type:'region'}) : french;
  function countryName(code) {
    if (!code) return en ? 'Unassigned' : 'Non attribué';
    if (code === 'CN') return en ? 'China' : 'Chine';
    return display.of(code);
  }
  const rows = groups.map(({code,count}) => [countryName(code),count])
    .sort(([a,x],[b,y]) => y-x || a.localeCompare(b, language));
  return { headers:en ? ['Country','Systems'] : ['Pays','Nombre de systèmes'], rows };
}

export function countryCsv(groups, language) {
  const {headers, rows} = countryTable(groups,language);
  const separator = language === 'en' ? ',' : ';';
  const quote = value => typeof value === 'number' ? String(value) : '"' + value.replaceAll('"','""') + '"';
  return '\uFEFF' + [headers,...rows].map(row => row.map(quote).join(separator)).join('\r\n') + '\r\n';
}
