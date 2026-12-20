import { useMemo, useRef, useState } from 'react';
import { percent, resellerYears } from './reseller-profile.mjs';
import './reseller-directory.css';

const money = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const euros = (n) => money.format(n / 100);
const fold = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const count = (value) => Array.isArray(value) ? value.length : value;
const pageSize = 12;
const fmt = (n) => n == null ? '—' : n.toLocaleString('fr-FR');
const sortOptions = [
  ['ht','CA HT'], ['rate','Transformation'], ['cv','Validations'], ['name','Nom du revendeur'],
];

function compare(a, b, field) {
  if (field !== 'name') {
    const diff = Number(a[field] == null) - Number(b[field] == null) || b[field] - a[field];
    if (diff) return diff;
    if (field === 'rate' && a.rate != null && a.cv !== b.cv) return b.cv - a.cv;
  }
  return a.profile.partner.localeCompare(b.profile.partner, 'fr', { numeric:true });
}

function activity(profile, totals, year) {
  const { total, years } = totals;
  const r = year ? years.find((y) => y.year === +year) : total;
  const sales = r.hasSales || total.hasSales;
  const cv = r.hasActivity ? count(r.cv) : null;
  return {
    profile, cv, converted: cv ? r.converted : 0, rate: cv ? r.rate : null,
    ht: sales ? r.ht : null, orders: sales ? r.orders : null, systems: sales ? r.systems : null,
    missing: r.missing, unknown: r.unknown, noOrder: r.noOrder,
    support: r.hasSupport ? count(r.tickets) : null,
    pendingCV: r.pendingCV, pending: !!(r.pending || r.pendingCV || r.pendingTickets),
    search: fold([profile.partner, profile.orgName, profile.country, profile.org].join(' ')),
  };
}

function DirectoryRow({ row, open, I }) {
  const { profile, ht, orders, systems, cv, converted, rate, support, pending } = row;
  const initials = profile.partner.split(/\s+/).slice(0,2).map((w) => w[0]).join('').toUpperCase();
  const amount = ht == null ? '—' : euros(ht);
  const conversion = rate == null ? '—' : percent(rate);
  return (
    <button type="button" className="rd-grid rd-row" data-org={profile.org} onClick={() => open(profile.org)}
      aria-label={[profile.partner, profile.country, pending ? 'Attribution à valider' : '',
        row.missing ? 'CA partiel' : '', row.unknown ? 'Quantités à vérifier' : '', row.noOrder ? 'Bons manquants' : '',
        'CA HT ' + amount, 'Bons facturés ' + fmt(orders), 'Systèmes ' + fmt(systems),
        'Validations ' + fmt(cv), rate == null ? 'Taux indisponible' : converted + ' sur ' + cv + ' · ' + conversion,
        'Tickets ' + fmt(support)].filter(Boolean).join(' · ')}>
      <span className="rd-id">
        <span className="rd-avatar" aria-hidden="true">{initials}</span>
        <span><b>{profile.partner}</b><small>{profile.country}
          {pending && <em> · À valider</em>}</small></span>
      </span>
      <span className="rd-money"><small>CA HT</small><b>{amount}{!!row.missing && <sup>*</sup>}</b></span>
      <span><small>Bons</small>{fmt(orders)}{!!row.noOrder && <sup>*</sup>}</span>
      <span><small>Systèmes</small>{fmt(systems)}{!!row.unknown && <sup>*</sup>}</span>
      <span><small>Validations</small>{fmt(cv)}</span>
      <span className="rd-rate">
        <small>Transformation</small>
        <span><b>{conversion}</b>{rate != null && <em>{converted} / {cv}</em>}</span>
        {rate != null && <i aria-hidden="true"><i style={{width:100*rate+'%'}} /></i>}
      </span>
      <span><small>Support</small>{fmt(support)}</span>
      <I n="right" z={15} />
    </button>
  );
}

export function ResellerDirectory({directory,assigned,report,deals,tools,showReseller,refresh,include,setInclude,year,setYear}) {
  const { I, Select, Pager, Field } = tools;
  const [query, search] = useState('');
  const [sort, sortBy] = useState('ht');
  const [page, turn] = useState(0);
  const top = useRef(null);
  const history = useMemo(() => directory.map((p) => resellerYears(report,p,assigned,deals,include)),
    [directory,report,assigned,deals,include]);
  const terms = fold(query).replace(/#/g,'').split(/\s+/).filter(Boolean);
  const rows = directory.map((p,i) => activity(p,history[i],year))
    .filter((r) => terms.every((term) => r.search.includes(term))).sort((a,b) => compare(a,b,sort));
  const sum = (field) => rows.reduce((v,r) => v + (r[field] ?? 0), 0);
  const covered = (field) => rows.filter((r) => r[field] != null).length;
  const cv = sum('cv'), won = sum('converted'), sales = covered('ht'), tickets = covered('support');
  const last = 2007 + report.annual.length;
  const from = directory[0]?.from, asOf = directory[0]?.asOf;
  const period = from && asOf && directory.every((p) => p.from === from && p.asOf === asOf)
    ? 'Validations et support du ' + from.split('-').reverse().join('/') + ' au ' + asOf.split('-').reverse().join('/') + '. '
    : '';
  const choices = report.annual.map((_,i) => [String(last-i),String(last-i)]);
  const n = Math.min(page, Math.max(0, Math.ceil(rows.length/pageSize)-1));
  const change = (set) => (v) => { set(v); turn(0); };
  return (
    <div className="rd-root">
      <div className="rd-top">
        <div><div className="rp-kicker">Rutherford · Réseau commercial</div>
          <h1>Revendeurs</h1>
          <p>Ventes au {report.asOf.split('-').reverse().join('/')} · Choisis un revendeur pour ouvrir sa fiche.</p></div>
        <div className="rd-actions">
          <Select cls="rd-year" n="cal" label="Exercice" v={year} set={change(setYear)}
            items={[['','Toutes les années'],...choices]} />
          <button type="button" className="secondary" onClick={refresh}>Actualiser</button>
        </div>
      </div>
      <section className="panel rd-overview" aria-label="Bilan de la sélection" aria-live="polite">
        <div className="rp-hero">
          <span>CA HT · {year || '2008 – '+last}</span><strong>{sales ? euros(sum('ht')) : '—'}</strong>
          <small>{sales} sur {rows.length} avec historique de ventes{sum('missing') > 0 && ' · CA partiel'}</small>
        </div>
        <div><span>Systèmes nets</span><strong>{sales ? fmt(sum('systems'))+(sum('unknown') ? '*' : '') : '—'}</strong>
          <small>{sales ? fmt(sum('orders'))+' bons facturés'+(sum('noOrder') ? '*' : '') : 'Aucune vente renseignée'}</small></div>
        <div><span>Transformation</span><strong>{cv ? percent(won/cv) : '—'}</strong>
          <small>{cv ? won+' / '+cv+' validations'+(sum('pendingCV') ? ' dont '+sum('pendingCV')+' à attribuer' : '') : 'Aucune validation renseignée'}</small></div>
        <div><span>Tickets support</span><strong>{tickets ? fmt(sum('support')) : '—'}</strong>
          <small>{tickets} sur {rows.length} avec historique de support</small></div>
      </section>
      <div className="rd-filter" ref={top}>
        <Field q={query} set={change(search)} hint="Revendeur, pays ou n°…" />
        <Select v={sort} cls="rd-sort" set={change(sortBy)} label="Trier par" n="swap" items={sortOptions} />
        <label className="rd-pending"><input type="checkbox" checked={include}
          onChange={(e) => change(setInclude)(e.target.checked)} /> Inclure les propositions</label>
      </div>
      <section className="panel rd-list" aria-label="Comparaison des revendeurs">
        <div className="rd-grid rd-head" aria-hidden="true">
          <span>Revendeurs · {rows.length}</span><span>CA HT</span><span>Bons</span>
          <span>Systèmes</span><span>Validations</span><span>Transformation</span><span>Support</span>
        </div>
        {rows.slice(n*pageSize,(n+1)*pageSize).map((r) =>
          <DirectoryRow key={r.profile.org} row={r} open={showReseller} I={I} />)}
        {!rows.length && <div className="rd-empty">Aucun revendeur pour cette recherche.
          {query && <button type="button" className="all" onClick={() => change(search)('')}>Effacer la recherche</button>}
        </div>}
        <Pager n={n} total={rows.length} size={pageSize}
          set={(i) => { turn(i); top.current?.scrollIntoView({block:'start'}); }} />
        <div className="rd-note">
          <I n="info" z={16}/>
          <p>{period}Le taux rapporte les validations suivies d’une commande gagnée avec un numéro de bon
            à toutes les validations déposées sur la période choisie. Le cumul tient compte du nombre de validations
            de chaque revendeur. Seuls les dossiers rattachés sont comptés. Les propositions issues des ventes
            peuvent surreprésenter les affaires gagnées. Un tiret indique une donnée indisponible.
            L’astérisque signale un montant, un bon ou une quantité à vérifier. Les bons sont dédoublonnés par revendeur, émetteur et exercice.</p>
        </div>
      </section>
    </div>
  );
}
