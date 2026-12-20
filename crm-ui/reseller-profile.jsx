import { useState, useRef, useEffect, useMemo } from 'react';
import { resellerYears } from './reseller-profile.mjs';
import { assignSales } from './sales.mjs';
import './reseller-profile.css';

const money = new Intl.NumberFormat('fr-FR', { style:'currency', currency:'EUR' });
const euros = (n) => money.format(n/100);
const date = (day) => day.split('-').reverse().join('/');
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const qty = (n) => plural(n, 'système', 'systèmes');
const eligibility = { eligible:'Éligible', rejected:'Non éligible', review:'En revue' };

export function ProfileLink({ org, signal, show }) {
  const [partner, set] = useState(null);
  useEffect(() => {
    if (signal.aborted) return;
    const controller = new AbortController();
    const stop = () => controller.abort();
    signal.addEventListener('abort',stop,{once:true});
    const timer = setTimeout(stop,20000);
    fetch('/admin/crm/sales', {
      method:'POST', headers:{ 'X-CRM-Request':'1', 'Content-Type':'application/json' },
      credentials:'same-origin', mode:'same-origin', cache:'no-store', redirect:'error',
      signal: controller.signal, body: JSON.stringify({brand:'R',view:'directory'}),
    }).then((res) => res.ok ? res.json() : null).then((data) => {
      if (!controller.signal.aborted) set(data?.profiles?.find((p) => p.org === org.id && p.partner === org.name));
    }).catch(() => {}).finally(() => clearTimeout(timer));
    return () => { stop(); signal.removeEventListener('abort',stop); clearTimeout(timer); };
  },[org,signal]);
  if (signal.aborted || partner?.org !== org.id) return null;
  return <button type="button" className="rp-link" onClick={() => show(org.id)}>
    <span><b>Fiche revendeur</b><small>Ventes, commandes, validations et support par année</small></span><b aria-hidden="true">→</b>
  </button>;
}

export function ResellerPage({ report, reviews, links, deals, open, tools, reseller, openOrg, showReseller, refresh }) {
  const assigned = useMemo(() => report && reviews.items && links.index ?
    assignSales(report,reviews.items,links.index) : null,[report,reviews.items,links.index]);
  if (!assigned) return <p role="status">Lecture du bilan revendeur…</p>;
  const directory = report.profiles || [];
  const profile = reseller ? directory.find((p) => p.org === reseller) : directory[0];
  if (!profile) return <section className="panel rp-empty"><h2>Fiche revendeur indisponible</h2>
    {!!directory.length && <button className="all" onClick={() => showReseller(0)}>Voir les fiches disponibles</button>}</section>;
  return <Profile key={profile.org} {...{profile, directory, assigned, report, deals, open, tools, openOrg, showReseller, refresh}} />;
}

function Profile({ profile, directory, assigned, report, deals, open, tools, openOrg, showReseller, refresh }) {
  const { Select, I } = tools;
  const [include, setInclude] = useState(true);
  const [extended, extend] = useState(false);
  const [year, selectYear] = useState(+report.asOf.slice(0,4));
  const [tab, selectTab] = useState('sales');
  const detail = useRef(null);
  const { years, total, byId } = useMemo(() => resellerYears(report, profile, assigned, deals, include),
    [report,profile,assigned,deals,include]);
  const pending = assigned.filter((r) => r.partner === profile.partner && r.status === 'Proposition');
  const first = years.filter((r) => r.docs.length || r.covered).at(-1)?.year || 2008;
  const visible = extended ? years : years.filter((r) => r.year >= first);
  const peak = Math.max(1,...years.map((r) => Math.abs(r.ht)));
  const current = years.find((r) => r.year === year);
  const range = profile.from.slice(0,4) + ' – ' + profile.asOf.slice(0,4);
  const focusYear = (y, kind = 'sales') => {
    selectYear(y); selectTab(kind);
    requestAnimationFrame(() => detail.current?.scrollIntoView({block:'start'}));
  };
  const idButton = (id) => byId.has(id)
    ? <button className="sa-deal" type="button" key={id} onClick={() => open(byId.get(id))}>#{id}</button>
    : <span key={id}>#{id}</span>;
  return <div className="rp-root">
    <div className="rp-heading">
      <div>
        <div className="rp-kicker">Rutherford · Revendeur #{profile.org}</div>
        <h1>{profile.partner}</h1>
        <p>{profile.country} · Ventes au {date(report.asOf)} · Activité au {date(profile.asOf)}</p>
      </div>
      <div className="rp-actions">
        {directory.length > 1 && <Select label="Revendeur" v={profile.org} set={(v) => showReseller(+v)}
          items={directory.map((p) => [p.org,p.partner])} />}
        <button className="secondary rp-org" onClick={() => openOrg(profile.org)}>Organisation <I n="right" z={14}/></button>
        <button className="secondary" onClick={refresh}>Actualiser</button>
      </div>
    </div>
    <section className="rp-totals panel" aria-label="Bilan cumulé" aria-live="polite">
      <div className="rp-hero">
        <span>CA HT cumulé · {years.at(-1).year} – {years[0].year}</span>
        <strong className="rp-ca">{euros(total.ht)}</strong>
        <small>PLF DAVID et Rutherford · Avoirs déduits</small>
      </div>
      <div className="rp-stat"><span>Bons facturés</span><strong>{total.orders}</strong>
        <small>{total.noOrder ? plural(total.noOrder,'facture sans n° de bon','factures sans n° de bon') : 'Références distinctes'}</small></div>
      <div className="rp-stat"><span>Systèmes nets</span><strong>{total.systems}</strong>
        <small>{total.unknown ? plural(total.unknown,'quantité à vérifier','quantités à vérifier') : 'Quantités identifiées'}</small></div>
      <div className="rp-stat"><span>Console Validation</span><strong>{total.cv}</strong>
        <small>{total.pendingCV ? total.cv-total.pendingCV+' attribuées + '+total.pendingCV+' à valider' : range}</small></div>
      <div className="rp-stat"><span>Tickets support</span><strong>{total.tickets}</strong><small>{range}</small></div>
    </section>
    {!!pending.length && <div className="rp-pending">
      <label><input type="checkbox" checked={include} onChange={(e) => setInclude(e.target.checked)} />
        Inclure les ventes proposées</label>
      <span>{euros(pending.reduce((s,r) => s+r.ht,0))} HT à valider</span>
      {[...new Set(pending.flatMap((r) => r.ids))].map(idButton)}
    </div>}
    <section className="panel rp-history">
      <div className="rp-top"><h2>Bilan annuel</h2>
        {first > 2008 && <button type="button" className="all" onClick={() => extend(!extended)}>
          {extended ? 'Depuis '+first : 'Afficher depuis 2008'}</button>}</div>
      <div className="rp-grid rp-head" aria-hidden="true">
        <span>Exercice</span><span>CA HT</span><span>Commandes</span><span>Systèmes</span>
        <span>Validations</span><span>Support</span><span />
      </div>
      {visible.map((r) => <button type="button" key={r.year} className="rp-grid rp-row" data-year={r.year}
        aria-label={[r.year, euros(r.ht)+' HT', plural(r.orders,'bon','bons'), qty(r.systems),
          r.covered ? plural(r.cv.length,'validation','validations')+' · '+plural(r.tickets.length,'ticket','tickets') : 'Activité non couverte',
          r.unknown ? 'Quantité à vérifier' : '', r.noOrder ? 'Bon manquant' : ''].filter(Boolean).join(' · ')}
        aria-pressed={year===r.year} onClick={() => focusYear(r.year)}>
        <b>{r.year}</b>
        <span className="rp-amount"><i><em style={{width:Math.abs(r.ht)*100/peak+'%'}}/></i>
          <b>{euros(r.ht)}</b></span>
        <span><small>Bons</small>{r.orders}{!!r.noOrder && <sup>*</sup>}</span>
        <span><small>Systèmes</small>{r.systems}{!!r.unknown && <sup>*</sup>}</span>
        <span><small>Validations</small>{r.covered?r.cv.length:'—'}</span>
        <span><small>Support</small>{r.covered?r.tickets.length:'—'}</span>
        <I n="right" z={14}/>
      </button>)}
      <div className="rp-notes">
        <span>— Les validations et le support sont couverts du {date(profile.from)} au {date(profile.asOf)}.</span>
        <span>* Bon manquant ou quantité incertaine, hors décompte. Le CA inclut aussi les services et accessoires.</span>
      </div>
    </section>
    <section className="panel rp-detail" ref={detail} aria-label="Détail annuel">
      <div className="rp-top">
        <div><h2>Détail {year}</h2><p>{euros(current.ht)} HT · {qty(current.systems)}</p></div>
        <Select label="Année du détail" v={year} set={(v) => selectYear(+v)} items={years.map((r) => [r.year,r.year])} />
      </div>
      <div className="rp-tabs">
        {[['sales','Ventes'],['cv','Validations'],['support','Support']].map(([key,title]) =>
          <button key={key} type="button" className={'rp-'+key} aria-pressed={tab===key} onClick={() => selectTab(key)}>{title}</button>)}
      </div>
      {tab === 'sales' ? <>
        <p className="rp-summary">{plural(current.orders,'bon facturé','bons facturés')} · {plural(current.docs.length,'pièce','pièces')}
          {current.covered && ' · '+plural(current.portalOrders,'bon gagné dans le portail','bons gagnés dans le portail')+' ('+
            plural(current.won.filter((e) => !e.crm).length,'affaire','affaires')+')'}</p>
        {current.docs.map((d) => <article className="rp-item" key={d.issuer+d.doc}>
          <div><b>{d.doc}</b><small>{d.issuer}</small></div>
          <div>
            <b>{d.orders.length ? 'Bon '+d.orders.join(', ') : 'Bon non identifié'}</b>
            <small>{d.kinds.join(' · ')}</small>
            {!!d.hint && <small className="rp-flag">Bon possible {d.hint} · Nom du PDF à vérifier</small>}
            {!!d.pending && <small className="rp-flag">Revendeur à valider</small>}
            <div className="rp-ids">{d.ids.map(idButton)}</div>
          </div>
          <div><b>{d.missing?'HT à vérifier':euros(d.ht)}</b><small className={d.unknown?'rp-flag':''}>
            {d.unknown?'Quantité à vérifier':qty(d.systems)}</small></div>
        </article>)}
      </> : !current.covered ? <p className="rp-summary">Exercice non couvert par l’historique du portail.</p>
      : tab === 'cv' ? <>
        <p className="rp-summary">{plural(current.cv.length,'validation','validations')} · {plural(current.eligible,'éligible','éligibles')} · {current.converted} avec affaire gagnée</p>
        {current.cv.map((e,i) => <article className="rp-item" key={e.ref || i}>
          <div><b>{date(e.validated)}</b><small>{eligibility[e.eligibility] || 'Statut inconnu'}</small></div>
          <div><b>{byId.get(e.ref)?.company || byId.get(e.ref)?.press?.model || 'Console Validation'}</b>
            {e.ref && <div className="rp-ids">{idButton(e.ref)}</div>}
            {e.source && <small>Via {e.source}</small>}
            {e.crm && <small className="rp-flag">{e.pending?'Attribution à valider':'Validée dans le CRM'}</small>}
          </div>
          <div><b>{e.won?'Gagnée':'Sans gain lié'}</b>{e.won && <small>{e.po && 'Bon '+e.po+' · '}{date(e.won)}</small>}</div>
        </article>)}
      </> : <>
        <p className="rp-summary">{plural(current.tickets.length,'ticket ouvert','tickets ouverts')} en {year}</p>
        {Object.entries(current.tickets.reduce((dates,{ticket}) => {
          dates[ticket]=(dates[ticket] || 0)+1; return dates;
        },{})).map(([day,n]) => <div key={day} className="rp-ticket"><b>{date(day)}</b><span>{plural(n,'ticket','tickets')}</span></div>)}
      </>}
    </section>
    <details className="panel sa-explain"><summary>Comment les chiffres sont-ils calculés ?</summary>
      <p>Les ventes suivent l’exercice de facturation. Un bon commun à plusieurs affaires ou factures compte une fois par émetteur et par exercice si le montant net est positif. Même sans numéro de bon, une facture contribue au CA et aux quantités identifiées.</p>
      <p>Les bons gagnés du portail suivent la date de gain. Une Console Validation compte l’année de son dépôt, même si la vente a eu lieu plus tard. Le support suit l’ouverture du ticket. Les dates de couverture figurent sous le bilan.</p>
      <p>Les attributions commerciales tiennent compte de tes décisions sur les affaires. Les suggestions restent internes au CRM. Elles n’ouvrent aucun accès au revendeur.</p>
    </details>
  </div>;
}
