import { useMemo, useRef, useState } from 'react';
import { ViewSwitch } from '../components/reseller-print';
import './press-traces.css';

const kinds = {
  sale: 'Cession signalée',
  auction: 'Enchères annoncées',
  lead: 'Piste',
  lease: 'Mise à disposition',
};
const kindOptions = [['', 'Tous les statuts'], ...Object.entries(kinds)];
const steps = [
  ['origin', 'Origine'], ['seller', 'Vendeur'], ['buyer', 'Acheteur'], ['destination', 'Destination'],
];
const movementFilters = [
  ['Tous les dossiers', () => true],
  ['Vendeur à identifier', (t) => t.kind !== 'lease' && !t.seller],
  ['Acheteur à identifier', (t) => t.kind !== 'lease' && !t.buyer],
  ['Destination à préciser', (t) => !t.destination],
];
const serialFilters = [
  ['Tous les numéros', () => true],
  ['À contrôler', (s) => s.review],
  ['Plusieurs affaires', (s) => new Set(s.records.map((r) => r.id)).size > 1],
  ['Une seule affaire', (s) => s.records.length > 0 && s.records.every((r) => r.id === s.records[0].id)],
];

const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/#/g, '').toLowerCase().trim();
const searchable = (values) => fold(values.join(' '));
const fmt = (n) => n.toLocaleString('fr-FR');

function DealLink({ id, links }) {
  if (!links.deals.has(id)) return null;
  return (
    <button className="pt-link" type="button" onClick={() => links.openDeal(id)}>
      Affaire #{id} <links.I n="right" z={14} />
    </button>
  );
}

function Movement({ row, links }) {
  const { I } = links;
  const lease = row.kind === 'lease';
  const orgIds = row.orgs.filter((id) => links.orgs[id]?.bs?.includes('R'));
  const dealIds = row.deals.filter((id) => links.deals.has(id));
  return (
    <article className="panel pt-card">
      <div className="pt-title">
        <h2>{row.machine || 'Presse à identifier'}</h2>
        <span className={'pt-badge pt-' + row.kind}>{kinds[row.kind]}</span>
        <time dateTime={row.date}><I n="cal" z={14} /> Document du {date.format(new Date(row.date))}</time>
      </div>
      <dl className="pt-route">
        {steps.map(([field, label]) => {
          const role = lease && field === 'seller' ? 'Mis à disposition par'
            : lease && field === 'buyer' ? 'Bénéficiaire' : label;
          return (
            <div key={field} className={row[field] ? '' : 'pt-unknown'}>
              <dt>{role}</dt>
              <dd>{row[field] || 'À identifier'}</dd>
            </div>
          );
        })}
      </dl>
      <div className="pt-details">
        <div>
          <p>{row.evidence || 'Éléments à recueillir'}</p>
          <div className="pt-source"><I n="db" z={14} /><span>Source · {row.source || 'À préciser'}</span></div>
        </div>
        <div className="pt-next">
          <h3><I n="target" z={16} /> Prochaine étape</h3>
          <p>{row.next || 'À définir'}</p>
        </div>
      </div>
      {(orgIds.length > 0 || dealIds.length > 0) && (
        <div className="pt-links">
          {orgIds.map((id) => (
            <button type="button" className="pt-link" key={id} onClick={() => links.openOrg(id)}>
              <I n="org" z={15} /><span>{links.orgs[id].name}</span><I n="right" z={14} />
            </button>
          ))}
          {dealIds.map((id) => <DealLink id={id} key={id} links={links} />)}
        </div>
      )}
    </article>
  );
}

function Serial({ row, links }) {
  return (
    <article className="pt-serial">
      <div className="pt-number">
        <h2><span>N° </span>{row.serial}</h2>
        {row.review && <span className="pt-badge pt-lead">À contrôler</span>}
      </div>
      <div>
        {row.records.map((r, i) => (
          <div className="pt-match" key={i}>
            <div><b>{r.company || 'Entreprise à identifier'}</b><p>{r.machine || 'Presse à préciser'}</p></div>
            <small>Source · {r.source || 'À préciser'}</small>
            <DealLink id={r.id} links={links} />
          </div>
        ))}
      </div>
    </article>
  );
}

function Results({ entries, serialMode, tools, links }) {
  const { Field, Select, Pager, I } = tools;
  const [query, search] = useState('');
  const [kind, select] = useState('');
  const [filter, choose] = useState(0);
  const [page, turn] = useState(0);
  const start = useRef(null);
  const size = serialMode ? 12 : 6;
  const filters = serialMode ? serialFilters : movementFilters;
  const terms = fold(query).split(/\s+/).filter(Boolean);
  const matches = entries.filter(({ row, index }) => (!kind || row.kind === kind)
    && terms.every((term) => index.includes(term)));
  const results = matches.filter(({ row }) => filters[filter][1](row));
  const n = Math.min(page, Math.max(0, Math.ceil(results.length / size) - 1));
  const change = (set) => (v) => { set(v); turn(0); };
  const reset = () => { search(''); select(''); choose(0); turn(0); };
  const Record = serialMode ? Serial : Movement;
  return (
    <>
      <div className="pt-controls">
        <Field q={query} set={change(search)} hint={serialMode
          ? 'N° de série, presse, société, source…' : 'Presse, entreprise, affaire, source…'} />
        {!serialMode && <Select label="Statut du dossier" items={kindOptions} v={kind} set={change(select)} />}
        {(query || kind || filter !== 0) && <button className="all" type="button" onClick={reset}>
          <I n="x" z={14} /> Effacer les filtres
        </button>}
      </div>
      <div className="pt-stats panel" role="group" aria-label="Filtrer les résultats">
        {filters.map(([label, test], i) => (
          <button type="button" key={label} aria-pressed={i === filter}
            onClick={() => change(choose)(i === filter ? 0 : i)}>
            <span>{label}</span>
            <strong>{fmt(matches.filter(({ row }) => test(row)).length)}</strong>
          </button>
        ))}
      </div>
      <div className="pt-summary" ref={start} role="status">
        <b>{filters[filter][0]} · {fmt(results.length)}</b>
        <span>{serialMode ? 'Numéros à contrôler en premier' : 'Documents les plus récents en premier'}</span>
      </div>
      {!results.length ? (
        <div className="panel empty">
          <I n="search" z={22} />
          {entries.length ? 'Aucun résultat avec ces filtres.' : serialMode
            ? 'Aucun numéro de série disponible.' : 'Aucun mouvement enregistré.'}
          {!!entries.length && <button className="all" onClick={reset} type="button">Tout afficher</button>}
        </div>
      ) : (
        <div className={serialMode ? 'panel pt-serials' : 'pt-movements'}>
          {results.slice(n * size, (n + 1) * size).map(({ row }) =>
            <Record key={serialMode ? row.serial : row.id} row={row} links={links} />)}
        </div>
      )}
      <Pager n={n} total={results.length} size={size}
        set={(i) => { turn(i); start.current?.scrollIntoView({ block: 'start' }); }} />
    </>
  );
}

export function PressTraces({ traces, serials, orgs, deals, openDeal, openOrg, tools }) {
  const [tab, switchTab] = useState(0);
  const serialMode = tab === 1;
  const dealIds = useMemo(() => new Set(deals.filter((d) => d.b === 'R').map((d) => d.id)), [deals]);
  const entries = useMemo(() => {
    if (serialMode) {
      return serials.map((row) => ({
        row,
        index: searchable([row.serial, ...row.records.flatMap((r) => [r.id, r.company, r.machine, r.source])]),
      })).sort((a, b) => Number(b.row.review) - Number(a.row.review)
        || a.row.serial.localeCompare(b.row.serial, 'fr', { numeric: true }));
    }
    return traces?.map((row) => ({
      row,
      index: searchable([row.machine, row.date, kinds[row.kind], row.origin, row.seller, row.buyer,
        row.destination, row.evidence, row.next, row.source, ...row.deals.filter((id) => dealIds.has(id)),
        ...row.orgs.filter((id) => orgs[id]?.bs?.includes('R')).map((id) => orgs[id].name)]),
    })).sort((a, b) => b.row.date.localeCompare(a.row.date));
  }, [traces, serials, orgs, dealIds, serialMode]);
  return (
    <div className="pt-root">
      <div className="pt-head">
        <div><div className="rp-kicker">Rutherford · Parc machines</div><h1>Suivi des presses</h1></div>
        <ViewSwitch labels={['Mouvements', 'N° de série']} active={tab} onChange={switchTab} />
        <p>{serialMode
          ? 'Compare les entreprises et les modèles associés à chaque numéro. Un numéro commun ne suffit pas à prouver une cession.'
          : 'Retrouve le vendeur, l’acheteur et le site d’installation. Ces mouvements sont suivis séparément des ventes Rutherford.'}</p>
      </div>
      {entries ? <Results key={tab} entries={entries} serialMode={serialMode} tools={tools}
        links={{ deals: dealIds, orgs, openOrg, openDeal, I: tools.I }} />
        : <div className="panel empty" role="alert">Impossible de lire les mouvements. Actualise la page pour réessayer.</div>}
    </div>
  );
}
