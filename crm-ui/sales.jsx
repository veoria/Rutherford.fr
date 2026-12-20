import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { assignSales, filterSales, salesGroups, salesTotal, NO_COUNTRY, NO_PARTNER, overall } from './sales.mjs';
import { ResellerPage } from './reseller-profile';
import './sales.css';

const money = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const euros = (v) => money.format(v / 100);
const fmt = (v) => v.toLocaleString('fr-FR');
const options = (values) => [...new Set(values)].sort((a,b) => a.localeCompare(b,'fr')).map((n) => [n,n]);
const dates = (a) => a.split('-').reverse().join('/');
const pageSize = 12;
const quantity = (n, one, many) => n ? fmt(n) + ' ' + (n === 1 ? one : many) : '';

export function SalesHistory({ archiveSignal, reviews, links, deals, open, tools, refresh, reseller, openOrg, showReseller, reload }) {
  const profiles = reseller !== undefined;
  const [report, setReport] = useState(null);
  const [error, fail] = useState(false);
  const [retry, again] = useState(0);
  const [revoked, revoke] = useState(false);
  useLayoutEffect(() => {
    const stop = () => flushSync(() => { revoke(true); setReport(null); });
    archiveSignal.addEventListener('abort', stop, { once: true });
    return () => archiveSignal.removeEventListener('abort', stop);
  }, [archiveSignal]);
  useEffect(() => {
    if (archiveSignal.aborted) return;
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const stop = () => controller.abort();
    archiveSignal.addEventListener('abort', stop, { once: true });
    fail(false);
    setReport(null);
    async function read() {
      const res = await fetch('/admin/crm/sales', {
        headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
        method: 'POST', credentials: 'same-origin', mode: 'same-origin', redirect: 'error',
        signal: controller.signal, cache: 'no-store', body: JSON.stringify(profiles ? { brand:'R', view:'resellers' } : { brand:'R' }),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (!Array.isArray(data.rows) || !Array.isArray(data.annual)) throw Error();
      if (live && !archiveSignal.aborted) setReport(data);
    }
    read().catch(() => { if (live) fail(true); }).finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      archiveSignal.removeEventListener('abort', stop);
      controller.abort();
    };
  }, [archiveSignal, retry, refresh, profiles]);
  if (revoked || archiveSignal.aborted) return null;
  if (error || links.error || reviews.error) return <div className="nw-alert" role="alert">
    Analyse indisponible. <button className="all" type="button" onClick={() => {
      again((v) => v+1); links.retry(); reviews.retry();
    }}>Réessayer</button></div>;
  if (profiles) return <ResellerPage {...{report, reviews, links, deals, open, tools, reseller, openOrg, showReseller}} refresh={reload} />;
  return <Analysis {...{report, reviews, links, deals, open, tools, showReseller}} />;
}

function Analysis({ report, reviews, links, deals, open, tools, showReseller }) {
  const { Select, Pager, Field, I } = tools;
  const [filters, set] = useState(overall);
  const [mode, view] = useState('country');
  const [metric, sort] = useState('ht');
  const [page, turn] = useState(0);
  const anchor = useRef(null);
  const sales = useMemo(() => report && reviews.items && links.index
    ? assignSales(report, reviews.items, links.index) : null, [report, reviews.items, links.index]);
  if (!sales) return <p role="status">Lecture des ventes historiques…</p>;
  const map = new Map(deals.filter((d) => d.b === 'R').map((d) => [d.id,d]));
  const partners = options(sales.map((x) => x.partner));
  const countries = options(sales.map((x) => x.country));
  const { year, country, focus, q, channel } = filters;
  // A corrected partner may no longer be present in the report.
  const partner = partners.some(([p]) => p === filters.partner) ? filters.partner : '';
  const base = filterSales(sales, { ...filters, partner, year: '' });
  const selected = year ? base.filter((r) => String(r.year) === year) : base;
  const total = salesTotal(selected);
  const scope = channel ? filterSales(sales,{ ...filters,partner,channel:'' }) : selected;
  const billed = salesTotal(scope.filter(r => r.xrite === 'Facturé'));
  const validated = salesTotal(scope.filter(r => r.xrite === 'Circuit'));
  const possible = salesTotal(scope.filter(r => r.xrite === 'Proposition'));
  const known = billed.systems + validated.systems;
  function chooseChannel(next) {
    update({channel:channel === next ? '' : next});
    sort('systems');
  }
  const years = report.annual.map((_, i) => String(2008 + i));
  const series = years.map((y) => ({ year: y, ...salesTotal(base.filter((r) => r.year === +y)) }));
  const peak = Math.max(1,...series.map((r) => Math.abs(r[metric])));
  const groups = mode === 'documents' ? [] : salesGroups(selected, mode, metric);
  const maximum = Math.max(1,...groups.filter((x) => !x.other).map((x) => Math.abs(x[metric])));
  const details = mode === 'documents';
  const lines = details ? selected.slice().sort((a,b) => b.year-a.year || Number(!!a.gap)-Number(!!b.gap)
    || b.doc.localeCompare(a.doc,'fr',{numeric:true})) : groups;
  const current = Math.min(page, Math.max(0, Math.ceil(lines.length / pageSize)-1));
  const visible = lines.slice(current * pageSize, (current+1) * pageSize);
  const unlinked = salesTotal(selected.filter((r) => r.partner === NO_PARTNER));
  const unknown = salesTotal(selected.filter((r) => r.country === NO_COUNTRY));
  const reset = () => { set(overall); view('country'); turn(0); };
  const nav = (n) => { turn(n); anchor.current?.scrollIntoView({block:'start'}); };
  function update(patch, tab = mode) {
    set({ ...filters, partner, ...patch });
    view(tab);
    turn(0);
  }
  const yearsLabel = year || years[0] + ' – ' + years[years.length-1];
  return <section className="sa-root" aria-label="Analyse des ventes Rutherford">
    <div className="sa-filter">
      <Select cls="sa-year" v={year} set={(v) => update({ year:v })} n="cal" label="Exercice de vente"
        items={[['',years[0]+' – '+years[years.length-1]],...years.slice().reverse().map((y) => [y,y])]} />
      <Select cls="sa-country" v={country} set={(v) => update({country:v})} label="Pays de vente" items={[['','Tous les pays'],...countries]} />
      <Select cls="sa-partner" v={partner} set={(v) => update({partner:v})} label="Revendeur des ventes" items={[['','Tous les revendeurs'],...partners]} />
      <Select v={focus} set={(v) => update({focus:v})} label="Niveau de vérification"
        items={[['','Toutes les ventes'],['site','Site renseigné'],['identified','Revendeur identifié'],['approved','Revendeur validé'],
          ['proposal','Revendeur proposé'],['leads','Partenaire à qualifier'],['uncertain','Quantité à vérifier'],['missing','HT à rapprocher']]} />
      <button type="button" className="all" onClick={reset}>Réinitialiser</button>
    </div>
    {report.profiles?.filter((p) => p.partner === partner).map((p) =>
      <button key={p.org} type="button" className="rp-link" onClick={() => showReseller(p.org)}>
        <b>Fiche revendeur · {p.partner}</b><I n="right" />
      </button>)}
    <div className="panel sa-report">
      <div className="sa-top">
        <h2>{channel==='known'?'Ventes X-Rite':channel==='pending'?'X-Rite à confirmer':'Ventes cumulées'} <span>{yearsLabel}</span></h2>
        <small>PLF DAVID et Rutherford au {dates(report.asOf)}</small>
      </div>
      <div className="sa-kpis" aria-live="polite">
        <button type="button" aria-pressed={metric==='ht'} onClick={() => sort('ht')}>
          <span>CA HT estimé</span><strong className="sa-ca">{euros(total.ht)}</strong>
          <small>Prestations comprises</small>
        </button>
        <button type="button" aria-pressed={metric==='systems'} onClick={() => sort('systems')}>
          <span>Systèmes nets</span><strong className="sa-units">{fmt(total.systems)}</strong>
          <small>Avoirs déduits</small>
        </button>
        <button type="button" className="sa-warning" disabled={!total.unknown && focus!=='uncertain'}
          aria-pressed={focus==='uncertain'} onClick={() => update({focus:focus==='uncertain' ? '' : 'uncertain'},'documents')}>
          <span>Quantités à vérifier</span><strong>{fmt(total.unknown)}</strong>
          <small>Lignes hors décompte</small>
        </button>
      </div>
      {sales.some(r => r.xrite) && <div className="sa-xrite" role="group" aria-label="Distribution X-Rite">
        <button type="button" className="sa-xrite-known" aria-pressed={channel==='known'} onClick={() => chooseChannel('known')}>
          <span><b>X-Rite</b><small>Distribution · {yearsLabel}</small></span>
          <span><strong>{fmt(known)}</strong> {Math.abs(known)===1?'système net':'systèmes nets'}</span>
          <small>{fmt(billed.systems)} facturés à X-Rite{validated.systems !== 0 && ' + '+fmt(validated.systems)+' via un circuit validé'}
            {!!(billed.unknown+validated.unknown) && ' · '+quantity(billed.unknown+validated.unknown,'ligne à vérifier','lignes à vérifier')}</small>
          <b className="sa-xrite-action">{channel==='known'?'Retirer le filtre':'Isoler ces ventes'} <I n="right" z={14}/></b>
        </button>
        {(possible.systems !== 0 || possible.unknown || possible.ht !== 0 || channel==='pending') ?
          <button type="button" className="sa-xrite-pending" aria-pressed={channel==='pending'} onClick={() => chooseChannel('pending')}>
            <span><strong>{fmt(possible.systems)}</strong> à confirmer</span>
            <small>{channel==='pending'?'Retirer le filtre':'Hors décompte · Voir les pistes'}</small>
          </button> : null}
      </div>}
      <div className="sa-plot" role="group" aria-label="Résultats par exercice">
        {series.map((r) => {
          const label = r.year + ' · ' + euros(r.ht) + ' · ' + r.systems + ' systèmes';
          return <button key={r.year} type="button" title={label} aria-label={label}
            aria-pressed={r.year===year} onClick={() => update({year:year===r.year?'':r.year})}>
            <i style={{height: Math.max(2, 88*Math.abs(r[metric])/peak)+'px'}} className={r[metric] < 0 ? 'negative' : ''} />
            <span>{r.year}</span>
          </button>;
        })}
      </div>
      <div className="sa-caption">
        <span>{metric==='ht'?'CA HT':'Systèmes nets'} par exercice. Sélectionne une barre pour isoler une année.</span>
        {year && <button className="all" onClick={() => update({year:''})}>Tout le cumul</button>}
      </div>
      <div className="sa-coverage">
        <div>
          <b>{fmt(total.systems-unknown.systems)} sur {fmt(total.systems)}</b> avec pays <small>{euros(total.ht-unknown.ht)}</small>
          {!country && selected.some((r) => r.country === NO_COUNTRY) &&
            <button type="button" className="all" onClick={() => update({country:NO_COUNTRY},'documents')}>Voir les ventes sans pays</button>}
        </div>
        <div>
          <b>{fmt(total.systems-unlinked.systems)} sur {fmt(total.systems)}</b> avec revendeur <small>{euros(total.ht-unlinked.ht)}</small>
          {!partner && selected.some((r) => r.partner === NO_PARTNER) &&
            <button type="button" className="all" onClick={() => update({partner:NO_PARTNER},'documents')}>Voir les ventes sans revendeur attribué</button>}
        </div>
      </div>
    </div>
    <div className="sa-bar" ref={anchor}>
      <div className="sa-tabs">
        {[['country','Pays'],['partner','Revendeurs'],['documents','Pièces']].map(([key,title]) =>
          <button type="button" className={'sa-'+key+'-tab'+(key==='documents'?' sa-documents':'')} key={key}
            aria-pressed={mode===key} onClick={() => update({}, key)}>{title}</button>)}
      </div>
      <Field q={q} set={(v) => update({q:v})} hint="Facture, ID, partenaire…" />
    </div>
    <div className="panel sa-list">
      <div className="sa-top">
        <h2>{details?'Détail des ventes':mode==='partner'?'Par revendeur':'Par pays et territoire'}</h2>
        {!details && <Select label="Classement" v={metric} set={(v) => { sort(v); turn(0); }}
          items={[['ht','CA HT'],['systems','Systèmes']]} />}
      </div>
      {details ?
        visible.map((r,i) => <article className="sa-doc" key={i}>
          <div className="sa-doc-title"><b>{r.doc}</b><small>{r.issuer} {r.year} · {r.kind}</small></div>
          <div className="sa-data">
            <b>{r.country}</b><span>{r.partner}</span>
            <small>{r.gap ? 'Écart entre le cumul annuel et les pièces ventilées' :
              [r.basis==='Facturation'?'Facturation seule':r.basis,
                r.xrite==='Facturé'?'Facturé à X-Rite':r.xrite==='Circuit'?'Distribution X-Rite validée':r.xrite==='Proposition'?'X-Rite à confirmer':'',
                r.status==='X-Rite sans revendeur'?'Revendeur inconnu':r.status,
                r.hint && 'Piste à confirmer — '+r.hint].filter(Boolean).join(' · ')}</small>
            {!!r.ids.length && <div className="sa-ids">{r.ids.map((id) => map.has(id)
              ? <button className="sa-deal" type="button" key={id} onClick={() => open(map.get(id))}>#{id}</button>
              : <small key={id}>#{id} indisponible</small>)}</div>}
          </div>
          <div className="sa-value"><b>{r.missing?'HT non ventilé':euros(r.ht)}</b>
            <small>{r.systems===null?'Quantité à vérifier':r.systems+' système'+(Math.abs(r.systems)===1?'':'s')}</small>
          </div>
        </article>)
        : visible.map((g) =>
          <button type="button" key={g.name} className={'sa-rank'+(g.other?' is-other':'')}
            onClick={() => update({[mode]:g.name},'documents')}>
            <span className="sa-name"><b>{g.name}</b>
              <small>{[quantity(g.pending,'ligne proposée','lignes proposées'),
                quantity(g.unknown,'quantité à vérifier','quantités à vérifier'),
                quantity(g.missing,'montant à rapprocher','montants à rapprocher')].filter(Boolean).join(' · ')}</small></span>
            <span className="sa-track"><i style={{width:Math.min(100,Math.abs(g[metric])*100/maximum)+'%'}} /></span>
            <span className="sa-value"><b>{euros(g.ht)}</b><small>{fmt(g.systems)} système{Math.abs(g.systems)===1?'':'s'}</small></span>
            <I n="right" z={15} />
          </button>)}
      {!lines.length && <p className="empty">{year==='2008'?'Aucune vente constatée en 2008.':'Aucune vente pour ces filtres.'}</p>}
      <Pager n={current} set={nav} total={lines.length} size={pageSize} />
    </div>
    <details className="sa-explain panel">
      <summary>Comment lire ces chiffres ?</summary>
      <p>Les montants HT incluent produits et prestations, hors opérations internes et PPWR identifiés.
        Les montants non affectés restent dans le cumul général. Les vues pays et revendeurs couvrent les mêmes ventes.</p>
      <p>Le pays désigne le site ou, à défaut, un indice commercial ou une destination de livraison.
        La facturation seule ne suffit pas. Le filtre « Site renseigné » écarte les pays déduits.</p>
      <p>Les revendeurs proposés restent à valider. Digital View est retenu pour l’Afrique du Sud.
        Le distributeur X-Rite et le revendeur sont distincts. Une vente liée à plusieurs affaires est comptée une seule fois.
        Si leurs décisions divergent, elle reste à répartir.</p>
      <p>Le total X-Rite regroupe les systèmes facturés à ses entités et les ventes à d’autres acheteurs
        avec X-Rite comme distributeur validé sur toutes les affaires de la ligne. Les propositions restent séparées.
        Un système distribué par X-Rite et vendu par un revendeur compte une seule fois dans le total général.
        Le filtre X-Rite agit sur le graphique et les listes. Les deux boutons gardent le périmètre des autres filtres.</p>
      <p>Les systèmes identifiés sont nets des avoirs. Les accessoires, services, locations et mises à jour seuls sont exclus.
        Les quantités incertaines restent hors du décompte, avec leur CA conservé si disponible.</p>
      <p>Exercices clos en septembre jusqu’en 2013, puis 15 mois en 2014. Le report de 2012 a été neutralisé,
        à confirmer. Le dernier exercice est provisoire. Les validations actualisent les rôles. Les montants reflètent
        le relevé du {dates(report.asOf)}.</p>
    </details>
  </section>;
}
