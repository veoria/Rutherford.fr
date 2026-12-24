import { COUNTRIES } from '../countries';

// Only recognised labels can leave the admin snapshot. A company or a press
// name in the first position is never used verbatim as a country.
const labels = new Map<string, string>();
const french = new Intl.DisplayNames('fr', { type: 'region' });
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[’‘]/g, "'").replace(/[‐‑‒–—−]/g, '-').replace(/\s+/g, ' ').trim();

const aliases: Record<string, string[]> = {
  US: ['USA', 'U.S.A.', 'US', 'United States of America'],
  GB: ['UK', 'U.K.', 'Great Britain'], AE: ['UAE', 'EAU'], SK: ['SK'],
  IT: ['Italia'], BR: ['Brasil'], ES: ['España'], NL: ['Netherland', 'Holland'],
  DE: ['Deutschland'], KR: ['Korea South'], RU: ['Russian Federation'],
  UA: ['Ukrainia'], BY: ['Belorus'], ID: ['Indonasia'], RE: ['Réunion'],
};
for (const { code, name } of [...COUNTRIES, { code: 'RE', name: 'La Réunion' }]) {
  const display = french.of(code) || name;
  for (const label of [name, display, ...(aliases[code] || [])]) labels.set(fold(label), display);
}

export function countryFromDealTitle(title?: string) {
  const text = fold(title || '').replace(/^(?:affaire|deal) +/, '');
  // Prefer the longest leading name, including hyphenated names. Older deals
  // sometimes have just a space before the customer instead of a dash.
  const prefix = text.split(/[:|]/, 1)[0].trim();
  let candidate = prefix;
  while (candidate) {
    const country = labels.get(candidate);
    if (country) {
      if (/^(?:[/+&?]|(?:or|ou|and|et)\b)/.test(prefix.slice(candidate.length).trim())) return;
      return country;
    }
    const end = Math.max(candidate.lastIndexOf(' '), candidate.lastIndexOf('-'));
    if (end < 0) break;
    candidate = candidate.slice(0, end).trimEnd();
  }
}
