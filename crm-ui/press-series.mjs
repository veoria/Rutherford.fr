// An explicit serial in a press title is a clue. It must not change the
// validated technical record or be used as evidence of ownership.
const press = /\b(?:heidelberg|speedmaster|printmaster|komori|kba|rapida|man\s?roland|roland|mitsubishi|lithrone|ryobi|[cs][dmxy]\s?(?:52|74|75|92|102|104|105|106)|xl\s?(?:75|105|106)|r\s?70[2-9])\b/i;
const explicit = /\b(?:serial(?: number)?|s[./]?n(?:o)?\.?|no\.|nr\.?|n[°º])[\s.:#-]*([a-z]{0,2}\d{5,7})\b(?![-/]\w)/gi;
const accessory = /\b(?:e[xX]act|pc|intelli\s?trax\w*|itx\d*|dongle|licen[cs]e|scanner|spectro\w*|devis|invoice|commande|order|p\.?o\.?)\b/i;

// Keep serial grouping exact. Tolerate typography only in the search index.
export function pressSearchText(s) {
  return String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/#/g, '')
    .replace(/[\p{Pd}\u2212\u00ad]/gu, '').toLowerCase().trim()
    .replace(/\b(xl|cd|cx|sm|sx|pm|m|c|r)\s+(?=\d)/g, '$1');
}

export function pressSearchIndex(values) {
  return values.map(value => {
    const text = pressSearchText(value);
    // Include a joined variant for model codes such as "XL 106" and "C 16".
    const joined = text.replace(/\b([a-z]{1,6})\s+(?=\d)/g, '$1');
    return joined === text ? text : text + ' ' + joined;
  }).join(' ');
}

function titleNumbers(title) {
  const values = [];
  let start = 0;
  for (const match of title.matchAll(explicit)) {
    const before = title.slice(start, match.index);
    start = match.index + match[0].length;
    const pos = before.search(press);
    if (pos === -1 || accessory.test(before.slice(pos))) continue;
    const number = match[1].toUpperCase();
    if (!/^0+$/.test(number)) values.push({ number, model: before.slice(pos).trim().replace(/[-/,\s]+$/, '') });
  }
  return values;
}

export function pressSeries(deals, orgs) {
  const index = new Map();
  for (const d of deals) {
    if (d.b !== 'R') continue;
    const observed = String(d.press?.serial || '').trim().toUpperCase();
    const seen = new Set();
    function add(serial, source, model, check) {
      if (!serial || seen.has(serial)) return;
      seen.add(serial);
      if (!index.has(serial)) index.set(serial, {serial, records:[], review:false});
      const group = index.get(serial);
      group.records.push({
        id:d.id, company:d.company || orgs[d.o]?.name || 'Organisation à vérifier',
        machine:model || d.t, source,
      });
      group.review ||= check || group.records.length > 1;
    }
    add(observed, 'Fiche technique', d.press?.model, false);
    for (const {number,model} of titleNumbers(d.t || '')) {
      add(number, 'Titre Pipedrive · à vérifier', model, true);
    }
    if (seen.size > 1) for (const serial of seen) index.get(serial).review = true;
  }
  return [...index.values()].sort((a,b) => b.records.length - a.records.length ||
    Number(b.review) - Number(a.review) || a.serial.localeCompare(b.serial));
}
