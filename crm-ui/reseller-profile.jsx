import { useState, useRef, useEffect, useMemo } from 'react';
import { ResellerDirectory } from './reseller-directory';
import { resellerYears, percent, networkActivity } from './reseller-profile.mjs';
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
      if (!controller.signal.aborted) set(data?.profiles?.find((p) => p.org === org.id));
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
    assignSales(report,reviews.items,links.index,deals) : null,[report,reviews.items,links.index,deals]);
  const [include, setInclude] = useState(true);
  const [year, setYear] = useState('');
  const directory = useMemo(() => assigned ? networkActivity(report,reviews.items,links.index) : [],
    [assigned,report,reviews.items,links.index]);
  if (!assigned) return <p role="status">Lecture du bilan revendeur…</p>;
  if (!reseller && directory.length > 1) return <ResellerDirectory
    {...{directory,assigned,report,deals,tools,showReseller,refresh,include,setInclude,year,setYear}} />;
  const profile = reseller ? directory.find((p) => p.org === reseller) : directory[0];
  if (!profile) return <section className="panel rp-empty"><h2>Fiche revendeur indisponible</h2>
    {!!directory.length && <button className="all" onClick={() => showReseller(0)}>Voir les fiches disponibles</button>}</section>;
  return <Profile key={profile.org} initialYear={year} {...{profile, directory, assigned, report, deals,
    open, tools, openOrg, showReseller, refresh, include, setInclude}} />;
}

function Profile({ profile, directory, assigned, report, deals, open, tools, openOrg, showReseller, refresh, include, setInclude, initialYear }) {
  const { Select, I } = tools;
  const [extended, extend] = useState(!!initialYear);
  const [year, selectYear] = useState(Number(initialYear || report.asOf.slice(0,4)));
  const [tab, selectTab] = useState('sales');
  const detail = useRef(null);
  const { years, total, byId } = useMemo(() => resellerYears(report, profile, assigned, deals, include),
    [report,profile,assigned,deals,include]);
  const pending = assigned.filter((r) => r.partner === profile.partner && r.status === 'Proposition');
  const proposed = profile.events.filter((e) => e.pending);
  const salesValue = (x) => total.hasSales ? x : '—';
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
        <div className="rp-kicker">Rutherford · Revendeur {typeof profile.org === 'number' && '#'+profile.org}</div>
        <h1>{profile.partner}</h1>
        <p>{profile.country} · Ventes au {date(report.asOf)} · Activité au {date(profile.asOf)}</p>
      </div>
      <div className="rp-actions">
        {directory.length > 1 && <button className="secondary rp-back" onClick={() => showReseller(0)}>Tous les revendeurs</button>}
        {directory.length > 1 && <Select label="Revendeur" cls="rp-select" v={profile.org} set={(v) => showReseller(v.startsWith('h-') ? v : +v)}
          items={directory.map((p) => [p.org,p.partner])} />}
        {tools.hasOrg?.(profile.org) && <button className="secondary rp-org" onClick={() => openOrg(profile.org)}>Organisation <I n="right" z={14}/></button>}
        <button className="secondary" onClick={refresh}>Actualiser</button>
      </div>
    </div>
    {profile.review && <p className="rp-pending">Organisation ou pays à vérifier. Les rattachements incertains restent séparés.</p>}
    <section className="rp-totals panel" aria-label="Bilan cumulé" aria-live="polite">
      <div className="rp-hero">
        <span>CA HT cumulé · {years.at(-1).year} – {years[0].year}</span>
        <strong className="rp-ca">{salesValue(euros(total.ht))}</strong>
        <small>{!total.hasSales ? 'Aucune vente attribuée' : total.missing ? 'CA partiel · HT à vérifier' : 'PLF DAVID et Rutherford · Avoirs déduits'}</small>
      </div>
      <div className="rp-stat"><span>Bons facturés</span><strong>{salesValue(total.orders)}</strong>
        <small>{total.noOrder ? plural(total.noOrder,'facture sans n° de bon','factures sans n° de bon') : 'Bons distincts par exercice'}</small></div>
      <div className="rp-stat"><span>Systèmes nets</span><strong>{salesValue(total.systems)}</strong>
        <small>{total.unknown ? plural(total.unknown,'quantité à vérifier','quantités à vérifier') : 'Quantités identifiées'}</small></div>
      <div className="rp-stat"><span>Console Validation</span><strong>{total.hasActivity ? total.cv : '—'}</strong>
        <small>{total.pendingCV ? total.cv-total.pendingCV+' attribuées + '+total.pendingCV+' à valider' : range}</small></div>
      <div className="rp-stat"><span>Tickets support</span><strong>{total.hasSupport ? total.tickets : '—'}</strong><small>{total.pendingTickets ? total.pendingTickets+' à valider' : range}</small></div>
    </section>
    {(pending.length > 0 || proposed.length > 0) && <div className="rp-pending">
      <label><input type="checkbox" checked={include} onChange={(e) => setInclude(e.target.checked)} />
        Inclure les propositions</label>
      {!!pending.length && <span>{euros(pending.reduce((s,r) => s+r.ht,0))} HT à valider</span>}
      {proposed.length === 1 && proposed[0].ref && idButton(proposed[0].ref)}
      {proposed.length > 1 && <span>{proposed.length} dossiers à vérifier</span>}
    </div>}
    <section className="rp-conversion panel" aria-label="Transformation en commandes">
      <div className="rp-cumulative">
        <h2>Transformation en commandes</h2>
        <div><strong>{percent(total.rate)}</strong>
          <span>{total.cv ? total.converted+' sur '+total.cv+' validations' : 'Aucune validation attribuée'}</span>
        </div>
        <p>Par année de dépôt · {range}</p>
      </div>
      <div className="rp-cohorts">
        {years.filter((r) => r.covered).reverse().map((r) =>
          <button type="button" className="rp-cohort" key={r.year} aria-pressed={year===r.year && tab==='cv'}
            onClick={() => focusYear(r.year,'cv')}>
            <b>{r.year}</b><strong>{percent(r.rate)}</strong>
            <i><i style={{width:100*(r.rate || 0)+'%'}} /></i>
            <span>{r.cv.length ? r.converted+' / '+r.cv.length : 'Sans CV'}</span>
          </button>)}
      </div>
      <p className="rp-method">Chaque validation compte une fois, même si plusieurs presses partagent un bon.
        Le gain commercial doit avoir un numéro de bon et dater du dépôt ou d’un jour ultérieur. La facturation est suivie séparément.</p>
    </section>
    <section className="panel rp-history">
      <div className="rp-top"><h2>Bilan annuel</h2>
        {first > 2008 && <button type="button" className="all" onClick={() => extend(!extended)}>
          {extended ? 'Depuis '+first : 'Afficher depuis 2008'}</button>}</div>
      <div className="rp-grid rp-head" aria-hidden="true">
        <span>Exercice</span><span>CA HT</span><span>Commandes</span><span>Systèmes</span>
        <span>Validations</span><span>Conversion</span><span>Support</span><span />
      </div>
      {visible.map((r) => <button type="button" key={r.year} className="rp-grid rp-row" data-year={r.year}
        aria-label={[r.year, total.hasSales ? [euros(r.ht)+' HT', plural(r.orders,'bon','bons'), qty(r.systems)].join(' · ') : 'Ventes non renseignées',
          r.hasActivity ? plural(r.cv.length,'validation','validations')+' · Conversion '+percent(r.rate) : 'Validations non renseignées',
          r.hasSupport ? plural(r.tickets.length,'ticket','tickets') : 'Support non renseigné',
          r.unknown ? 'Quantité à vérifier' : '', r.noOrder ? 'Bon manquant' : ''].filter(Boolean).join(' · ')}
        aria-pressed={year===r.year} onClick={() => focusYear(r.year, r.hasSales ? 'sales' : r.hasSupport && !r.hasActivity ? 'support' : 'cv')}>
        <b>{r.year}</b>
        <span className="rp-amount"><i><em style={{width:Math.abs(r.ht)*100/peak+'%'}}/></i>
          <b>{salesValue(euros(r.ht))}{!!r.missing && <sup>*</sup>}</b></span>
        <span><small>Bons</small>{salesValue(r.orders)}{!!r.noOrder && <sup>*</sup>}</span>
        <span><small>Systèmes</small>{salesValue(r.systems)}{!!r.unknown && <sup>*</sup>}</span>
        <span><small>Validations</small>{r.hasActivity?r.cv.length:'—'}</span>
        <span className="rp-rate"><small>Conversion</small>{percent(r.rate)}</span>
        <span><small>Support</small>{r.hasSupport?r.tickets.length:'—'}</span>
        <I n="right" z={14}/>
      </button>)}
      <div className="rp-notes">
        <span>— Donnée non attribuée ou indisponible. Validations et support du {date(profile.from)} au {date(profile.asOf)}.</span>
        <span>* Bon manquant, quantité incertaine ou HT non ventilé. Le CA inclut aussi les services et accessoires.</span>
      </div>
    </section>
    <section className="panel rp-detail" ref={detail} aria-label="Détail annuel">
      <div className="rp-top">
        <div><h2>Détail {year}</h2><p>{current.hasSales ? euros(current.ht)+' HT · '+qty(current.systems) : 'Aucune vente attribuée'}</p></div>
        <Select label="Année du détail" v={year} set={(v) => selectYear(+v)} items={years.map((r) => [r.year,r.year])} />
      </div>
      <div className="rp-tabs">
        {[['sales','Ventes'],['cv','Validations'],['support','Support']].map(([key,title]) =>
          <button key={key} type="button" className={'rp-'+key} aria-pressed={tab===key} onClick={() => selectTab(key)}>{title}</button>)}
      </div>
      {tab === 'sales' ? <>
        <p className="rp-summary">{plural(current.orders,'bon facturé','bons facturés')} · {plural(current.docs.length,'pièce','pièces')}
          {current.won.some((e) => !e.crm) && ' · '+plural(current.portalOrders,'bon gagné dans le portail','bons gagnés dans le portail')+' ('+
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
        <p className="rp-summary">{plural(current.cv.length,'validation','validations')} · {plural(current.eligible,'éligible','éligibles')} · {current.converted} avec commande · {percent(current.rate)}</p>
        {current.cv.map((e,i) => <article className="rp-item" key={e.ref || i}>
          <div><b>{date(e.validated)}</b><small>{eligibility[e.eligibility] || 'Statut inconnu'}</small></div>
          <div><b>{byId.get(e.ref)?.company || byId.get(e.ref)?.press?.model || 'Console Validation'}</b>
            {e.ref && <div className="rp-ids">{idButton(e.ref)}</div>}
            {e.source && <small>Via {e.source}</small>}
            {e.crm && <small className="rp-flag">{e.pending?'Attribution à valider':'Validée dans le CRM'}{e.reason && ' · '+e.reason}</small>}
          </div>
          <div><b>{e.converted?'Commande liée':e.before?'Dates à vérifier':e.won?'Bon à vérifier':'Sans gain lié'}</b>{e.won && <small>{e.po && 'Bon '+e.po+' · '}{date(e.won)}</small>}
            {e.mismatch && <small className="rp-flag">N° de bon différent sur la facture</small>}</div>
        </article>)}
      </> : <>
        <p className="rp-summary">{current.hasSupport ? plural(current.tickets.length,'ticket ouvert','tickets ouverts')+' en '+year : 'Aucun ticket attribué pour cet exercice.'}</p>
        {[...new Set(current.tickets.map((t) => t.ticket))].map((day) => {
          const group = current.tickets.filter((t) => t.ticket === day);
          return <div key={day} className="rp-ticket"><b>{date(day)}</b>
            <span>{plural(group.length,'ticket','tickets')}{group.some((t) => t.pending) && ' · Attribution à vérifier'}</span></div>;
        })}
      </>}
    </section>
    <details className="panel sa-explain"><summary>Comment les chiffres sont-ils calculés ?</summary>
      <p>Les ventes suivent l’exercice de facturation. Un bon commun à plusieurs affaires ou factures compte une fois par émetteur et par exercice si le montant net est positif ou si la facture comporte un bon attesté sans HT ventilé en euros. Même sans numéro de bon, une facture contribue au CA et aux quantités identifiées.</p>
      <p>Le taux divise les validations avec une affaire gagnée et une référence de commande par toutes les validations déposées sur la période, tous statuts confondus. Le cumul utilise les effectifs de toutes les années. Sans dépôt attribué, le taux reste indisponible.</p>
      <p>Les bons gagnés du portail suivent la date de gain. Une Console Validation compte l’année de son dépôt, même si la vente a eu lieu plus tard. Le support suit l’ouverture du ticket. Les dates de couverture figurent sous le bilan.</p>
      <p>Les attributions commerciales tiennent compte de tes décisions sur les affaires. Les suggestions restent internes au CRM. Elles n’ouvrent aucun accès au revendeur.</p>
    </details>
  </div>;
}
