import { countryTable } from './xrite-countries.mjs';

const ink = '#181410', blue = '#2433C9', gray = '#635D57', edge = '#EAE8E5';
const sans = "'Helvetica Neue',Arial,Helvetica,sans-serif";
const mono = "'Courier New',monospace";
const layout = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const logo = 'https://rutherford.fr/images/rutherford-logo-email.png';
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const colors = ['29ABE2','2E9E47','F7941D','EC0E8C','ED1C24','2E2BB8'];

// A six-ink print control strip. Table cells also work when images are blocked.
function spectrum(height, tint=1) {
  return colors.map(hex => {
    const color = '#' + hex.match(/../g).map(pair =>
      Math.round(255 + (parseInt(pair,16)-255)*tint).toString(16).padStart(2,'0')).join('');
    return `<td bgcolor="${color}" height="${height}" width="16.66%" style="height:${height}px;font-size:0;line-height:${height}px;background:${color}">&nbsp;</td>`;
  }).join('');
}
function bar(n, max) {
  const width = Math.max(1,Math.round(100*n/max));
  return `<table ${layout} width="100%" aria-hidden="true" bgcolor="#F0F1FB" style="border-radius:8px;background:#F0F1FB"><tr>
    <td width="${width}%" bgcolor="${blue}" height="7" style="background:${blue};border-radius:8px;font-size:0;line-height:7px;height:7px">&nbsp;</td>
    ${width<100?`<td width="${100-width}%" style="font-size:0;line-height:7px">&nbsp;</td>`:''}</tr></table>`;
}

// Only the aggregated country counts, date and selection indicator enter this template.
export function xriteEmail({groups,period,asOf,filtered,language}) {
  if (!/^\d{4}(?:\s*–\s*\d{4})?$/.test(period) || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw Error('Invalid period');
  const en = language==='en', lang = en?'en':'fr';
  const {rows} = countryTable(groups,lang);
  const total = rows.reduce((sum,[,n])=>sum+n,0);
  const countries = groups.filter(g=>g.code).length;
  const unit = en ? total===1?'system':'systems' : total===1?'système':'systèmes';
  const date = new Intl.DateTimeFormat(en?'en-US':'fr-FR',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(asOf));
  const when = period.endsWith(asOf.slice(0,4)) ? (en?'Through '+date:'Au '+date) : (en?'Year in review':'Bilan annuel');
  const title = en?'Systems by country':'Systèmes par pays';
  const selected = filtered ? (en?'Selected systems':'Sélection de systèmes') : (en?'Systems':'Systèmes');
  const subject = `Rutherford | X-Rite — ${filtered?selected:title}${filtered?(en?' by country':' par pays'):''} · ${period}`;
  const summary = countries===0 || groups.some(g=>!g.code) ? title :
    en ? `in ${countries} ${countries===1?'country':'countries'}` : `dans ${countries} pays`;
  const heading = en ? 'Invoiced to X-Rite' : 'Facturation X-Rite';
  const eyebrow = (filtered ? (en?'Selection':'Sélection')+' · ' : '') + period;
  const plain = [heading+' · '+eyebrow,when,'',...rows.map(([name,n])=>name+'   '+n),'','Total   '+total,'','Rutherford.fr'].join('\n');
  const label = `font:700 11px/16px ${mono};letter-spacing:1.3px;text-transform:uppercase`;
  const border = 'border-bottom:1px solid '+edge;
  const body = `<table ${layout} width="100%" bgcolor="#ECEBE8" style="width:100%;background:#ECEBE8;font-family:${sans};color:${ink}">
<tr><td class="rf-canvas" align="center" style="padding:26px 8px">
<!--[if mso]><table ${layout} width="612"><tr><td><![endif]-->
<table ${layout} width="100%" bgcolor="#FFFFFF" style="max-width:612px;background:#FFFFFF;border-radius:16px;overflow:hidden;text-align:left">
<tr><td><table ${layout} width="100%"><tr>${spectrum(6)}</tr></table></td></tr>
<tr><td class="rf-in" style="padding:28px 36px 0">
<table ${layout} width="100%"><tr>
<td valign="middle"><img src="${logo}" width="148" height="34" alt="Rutherford.fr" style="display:block;width:148px;height:auto;border:0;color:${ink};font:bold 20px ${sans}"></td>
<td align="right" valign="middle" style="font:500 13px/18px ${sans};color:${gray}">${escape(when)}</td>
</tr></table>
</td></tr>
<tr><td class="rf-in" style="padding:35px 36px 0">
<div style="${label};color:${blue}">${heading} &nbsp;·&nbsp; ${escape(eyebrow)}</div>
<table ${layout} width="100%"><tr>
<td style="padding:10px 0 26px" valign="middle">
<h1 style="margin:0;font:700 46px/1.05 ${sans};letter-spacing:-1.9px;color:${ink}" class="rf-h"><span style="color:${blue}">${total} ${unit}</span><br><span style="font-size:72%;letter-spacing:-1.2px;line-height:1.2">${summary}</span></h1>
</td>
<td class="rf-strip" align="right" valign="middle" width="114" style="padding:8px 0 24px">
<table role="presentation" aria-hidden="true" width="114" cellspacing="2" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:2px">
${[.13,.3,.53,.76,1].map(t=>'<tr>'+spectrum(16,t)+'</tr>').join('')}
</table></td>
</tr></table>
<table width="100%" cellpadding="0" cellspacing="0" border="0" aria-label="${title}" style="width:100%;border-collapse:collapse;table-layout:auto">
<thead><tr><th scope="col" align="left" width="37%" style="${label};color:${gray};${border};padding:8px 0">${en?'Country':'Pays'}</th>
<th scope="col" colspan="2" align="right" style="${label};color:${gray};${border};padding:8px 0">${en?'Systems':'Systèmes'}</th></tr></thead>
<tbody>${rows.map(([name,n])=>`<tr>
<th scope="row" align="left" style="font:500 15px/20px ${sans};color:${ink};${border};padding:9px 5px 9px 0;overflow-wrap:anywhere">${escape(name)}</th>
<td valign="middle" style="${border}">${bar(n,rows[0][1])}</td>
<td align="right" width="42" style="width:42px;font:700 16px/20px ${sans};font-variant-numeric:tabular-nums;color:${ink};${border}">${n}</td></tr>`).join('')}
</tbody><tfoot><tr><th scope="row" align="left" colspan="2" style="padding:14px 0;font:700 17px/24px ${sans};color:${ink}">Total</th>
<td align="right" style="font:700 23px/26px ${sans};color:${blue}">${total}</td></tr></tfoot></table>
</td></tr>
<tr><td class="rf-in" style="padding:12px 36px 28px">
<table ${layout} width="100%"><tr>
<td style="border-top:1px solid ${edge};padding-top:18px;font:500 12px/18px ${sans};color:${gray}">${en?'Closed-loop color management':'Contrôle couleur en boucle fermée'}</td>
<td align="right" style="border-top:1px solid ${edge};padding-top:18px;font:700 13px/18px ${sans}"><a href="https://rutherford.fr" style="color:${blue};text-decoration:none">Rutherford.fr</a></td>
</tr></table></td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>`;
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>${escape(subject)}</title>
<style>body{margin:0;background:#ECEBE8;-webkit-text-size-adjust:100%}table{mso-table-lspace:0;mso-table-rspace:0}
@media(max-width:540px){.rf-in{padding-left:20px!important;padding-right:20px!important}.rf-h{font-size:36px!important}.rf-strip{display:none!important}.rf-canvas{padding:0!important}}
</style></head><body style="margin:0;padding:0">${body}</body></html>`;
  return {subject,html,body,plain};
}
