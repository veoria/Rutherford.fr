import { useEffect, useRef, useState } from 'react';
import { ViewSwitch } from '../components/reseller-print';
import { dealRoleChoices, partyOptions } from './contacts';
import { SalesHistory } from './sales';
import { LocalRevenue } from './revenue';
import './networks.css';
import './network-reviews.css';

const titles = { ...dealRoleChoices, end: 'Client final' };
const order = ['distributor', 'reseller', 'referrer', 'direct', 'end'];
const has = (roles, k) => roles.some((x) => x.role === k || (k === 'end' && x.role === 'direct'));
const count = (n) => n.toLocaleString('fr-FR');
const roleName = (p) => p.name || (p.entity === 'org' ? 'Organisation' : 'Contact') + ' #' + p.id;
const fold = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const companyName = (b) => (b === 'R' ? 'Rutherford' : 'VEORIA');
const decisions = { pending: 'À valider', approved: 'Validé', dismissed: 'Écarté' };

async function readList(url, body, signal) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
    cache: 'no-store',
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    signal,
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error();
  const data = await response.json();
  if (!Array.isArray(data?.items)) throw Error();
  return data;
}

function useNetworks(brand, version, orgId, review = false) {
  const [retry, R] = useState(0),
    [result, set] = useState(null);
  const key = JSON.stringify([brand, version, orgId, retry, review]);
  useEffect(() => {
    if (review && brand !== 'R' && brand !== 'A') return;
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    async function load() {
      if (review) {
        const { items, years } = await readList(
          '/admin/crm/reviews', { brand: 'R', action: 'list' }, controller.signal,
        );
        if (!Array.isArray(years) || items.some((x) =>
          !x?.proposal || !Object.hasOwn(decisions, x.status) ||
          !['suggestions', 'sources', 'warnings', 'references'].every((k) => Array.isArray(x.proposal[k]))
        )) throw Error();
        return { items, years, pending: items.filter((x) => x.status === 'pending').length };
      }
      const rows = await Promise.all((brand === 'A' ? ['R', 'V'] : [brand]).map(async (b) => {
        const data = await readList('/admin/crm/parties', { brand: b, action: 'list', orgId }, controller.signal);
        return data.items.map((x) => ({ ...x, b }));
      }));
      return { index: new Map(rows.flat().map((x) => [x.b + '-' + x.deal, x])) };
    }
    load()
      .then((data) => {
        if (live) set({ key, ...data });
      })
      .catch(() => {
        if (live) set({ key, error: true });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [key]);
  return { retry: () => R((n) => n + 1), ...(result?.key === key ? result : {}) };
}
function Failure({ retry }) {
  return (
    <div className="nw-alert" role="alert">
      Impossible de charger les rôles.{' '}
      <button className="all" onClick={retry}>
        Réessayer
      </button>
    </div>
  );
}
function Badges({ parties }) {
  return (
    <span className="nw-links">
      {order.flatMap((k) =>
        parties
          .filter((x) => x.role === k)
          .map((x, i) => (
            <span data-kind={k} key={k + '-' + i}>
              <i />
              {titles[k]}
              <b>
                {roleName(x)}
                {x.missing ? ' · à vérifier' : ''}
              </b>
              {x.nameOnly && <span className="nr-name-only">Nom seul</span>}
            </span>
          )),
      )}
    </span>
  );
}

export function OrgRoles({ brand, orgId, deals, version, open }) {
  const { index, retry, error } = useNetworks(brand, version, orgId);
  const [more, setMore] = useState(false);
  if (error) return <Failure retry={retry} />;
  if (!index?.size) return null;
  const matches = deals.filter((d) => index.has(d.b + '-' + d.id));
  if (!matches.length) return null;
  return (
    <section className="nw-org">
      <h2>Rôles dans les affaires</h2>
      {matches.slice(0, more ? matches.length : 4).map((d) => (
        <button key={d.b + '-' + d.id} onClick={() => open(d)}>
          <small>
            {companyName(d.b)} · Affaire #{d.id}
          </small>
          <b>{d.t}</b>
          <Badges parties={index.get(d.b + '-' + d.id).parties} />
        </button>
      ))}
      {matches.length > 4 && (
        <button className="all" onClick={() => setMore(!more)}>
          {more ? 'Réduire' : 'Voir les ' + count(matches.length) + ' affaires'}
        </button>
      )}
    </section>
  );
}

function withLabels(parties, labels) {
  if (!labels?.length) return parties;
  const all = [...parties];
  for (const { role, name } of labels) {
    if (!name || !order.includes(role) || all.some((p) => p.role === role && fold(p.name) === fold(name))) continue;
    all.push({ role, name, nameOnly: true });
  }
  return all;
}

export function Networks(props) {
  const { brand, version } = props;
  const parties = useNetworks(brand, version);
  const reviews = useNetworks(brand, version, undefined, true);
  const enabled = brand === 'R' || brand === 'A';
  const [tab, select] = useState(props.historyFirst ? 2 : 0);
  const [refresh, reload] = useState(0);
  const current = enabled ? tab : 0;
  if (props.reseller !== undefined && enabled && props.archiveSignal) {
    return <SalesHistory key={brand} {...props} refresh={refresh} links={parties} reviews={reviews}
      reload={() => { reload((n) => n + 1); parties.retry(); reviews.retry(); }} />;
  }
  const pending = reviews.pending == null ? '' : ' · ' + count(reviews.pending);
  return (
    <div className="nw-main">
      <div className="heading">
        <div>
          <h1>{current === 2 ? 'Analyse des ventes' : 'Circuits de vente'}</h1>
          <p>{[
            'Une ligne par affaire · Rôles confirmés dans le CRM',
            'Rutherford · Ouvre une affaire pour vérifier les rôles proposés.',
            'Rutherford · Historique des ventes et des circuits',
          ][current]}</p>
        </div>
        <button className="secondary" onClick={() => { reload((n) => n+1); parties.retry(); if (enabled) reviews.retry(); }}>
          Actualiser
        </button>
      </div>
      {enabled && (
        <div className="nr-switch">
          <ViewSwitch key={pending} labels={['Circuits', 'À valider' + pending, 'Historique']}
            active={current} onChange={select} />
        </div>
      )}
      {enabled && reviews.error && (
        <div className="nw-alert" role="alert">
          Propositions, rôles au nom seul et historique indisponibles.{' '}
          <button className="all" onClick={reviews.retry}>Réessayer</button>
        </div>
      )}
      <CircuitList {...props} visible={current === 0} links={parties} reviews={reviews} />
      {current === 2 && props.archiveSignal && <SalesHistory key={brand} {...props} refresh={refresh} links={parties} reviews={reviews} />}
      {enabled && <ReviewPanel {...props} tab={current} select={select} links={parties} reviews={reviews} />}
    </div>
  );
}

function CircuitList({ brand, deals, open, proper, showContacts, tools, visible, links, reviews }) {
  const { index, error, retry } = links;
  const [q, Q] = useState(''),
    [mode, M] = useState(''),
    [via, setVia] = useState(''),
    [page, P] = useState(0),
    [state, S] = useState(''),
    [year, Y] = useState('');
  const { Field, Select, Pager, Badge, B, I } = tools;
  if (!visible) return null;
  function change(f) {
    return (v) => {
      P(0);
      f(v);
    };
  }
  const partners = new Map();
  const keyOf = (b, p) => [b, p.role, p.entity, p.id].join(':');
  for (const entry of index?.values() || []) {
    for (const p of entry.parties) {
      if (p.missing || ['direct', 'end'].includes(p.role)) continue;
      const key = keyOf(entry.b, p);
      partners.set(key, { ...p, brand: entry.b, key });
    }
  }
  const options = Object.entries(partyOptions([...partners.values()], brand === 'A', via)).sort((a, b) =>
    a[1].localeCompare(b[1], 'fr'),
  );
  const years = [...new Set(deals.map((d) => d.a?.slice(0, 4)).filter(Boolean))].sort().reverse();
  const labels = new Map((reviews.items || []).filter((x) => x.status === 'approved' && x.labels?.length)
    .map((x) => ['R-' + x.deal, x.labels]));
  const all = deals
    .filter((d) => (!state || state === d.s) && (!year || d.a?.slice(0, 4) === year))
    .map((d) => {
      const key = d.b + '-' + d.id;
      return { d, parties: withLabels(index?.get(key)?.parties || [], labels.get(key)) };
    });
  const words = fold(q).split(' ').filter(Boolean);
  const base = all.filter(({ d, parties }) => {
    if (via && !parties.some((p) => !p.nameOnly && !p.missing && keyOf(d.b, p) === via)) return false;
    if (!q) return true;
    const text = fold(
      [d.key, d.t, d.id, proper(d), ...parties.flatMap((p) => [p.name, p.orgName])].join(' '),
    );
    return words.every((w) => text.includes(w));
  });
  const filters = [
    ['', 'Toutes les affaires'],
    ['blank', 'Sans rôle confirmé'],
    ['assigned', 'Avec rôles'],
    ...Object.entries(dealRoleChoices),
  ];
  const matches = (a, k) => !k || (k === 'blank' ? !a.length : k === 'assigned' ? !!a.length : has(a, k));
  const rows = base.filter((x) => matches(x.parties, mode));
  const from = Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1));
  const target = via ? via[0] : brand;
  const linked = (role) => rows.some((x) => has(x.parties.filter((p) => !p.nameOnly), role));
  const selected = order.includes(mode) && target !== 'A' && (!labels.size || linked(mode));
  const endUsers = via && (!mode || mode === 'assigned') && linked('end');
  return (
    <>
      <div className="nw-filters">
        <Field q={q} set={change(Q)} hint="Affaire, organisation, apporteur…" />
        <Select v={mode} set={change(M)} items={filters} label="Rôle confirmé" />
        {options.length > 0 && (
          <Select
            cls="nw-via"
            v={via}
            set={change(setVia)}
            items={[['', 'Tous les partenaires'], ...options]}
            label="Partenaire de l’affaire"
          />
        )}
        <Select
          v={state}
          set={change(S)}
          items={[
            ['', 'Tous les statuts'],
            ['won', 'Gagnées'],
            ['open', 'Ouvertes'],
            ['lost', 'Perdues'],
          ]}
          label="Statut de l’affaire"
        />
        <Select
          v={year}
          set={change(Y)}
          items={[['', 'Toutes les années'], ...years.map((y) => [y, y])]}
          label="Année de création"
        />
      </div>
      {error ? (
        <Failure retry={retry} />
      ) : !index ? (
        <p role="status">Chargement des circuits…</p>
      ) : (
        <>
          <div className="nw-metrics panel">
            {order.map((k) => (
              <button
                key={k}
                data-kind={k}
                aria-pressed={mode === k}
                onClick={() => change(M)(mode === k ? '' : k)}
              >
                <span>
                  <i />
                  {titles[k]}
                </span>
                <b>{count(base.filter((x) => has(x.parties, k)).length)}</b>
              </button>
            ))}
          </div>
          <p className="nw-help">
            Chaque compteur indique le nombre d’affaires avec ce rôle. Un client direct achète sans
            distributeur ni revendeur et compte aussi comme client final. Un apporteur peut intervenir dans
            les deux cas.
            {!!labels.size && ' Les rôles « Nom seul » restent sans fiche et hors campagnes.'}
          </p>
          <section className="nw-ledger panel">
            <div className="nw-bar">
              <strong>
                {count(rows.length)} {rows.length > 1 ? 'affaires' : 'affaire'}
              </strong>
              {(selected || endUsers) && !year && !state && !q && rows.length > 0 ? (
                <button
                  className="all"
                  onClick={() =>
                    showContacts(target, {
                      dealRole: endUsers ? 'end' : mode,
                      ...(via ? { viaParty: via } : {}),
                    })
                  }
                >
                  {endUsers ? 'Voir les clients finaux' : 'Voir les contacts de ce rôle'} <I n="right" />
                </button>
              ) : (
                <small>Ouvre une affaire pour attribuer ses rôles.</small>
              )}
            </div>
            {!rows.length && <div className="empty">Aucune affaire avec ces critères.</div>}
            {rows.slice(from * 20, from * 20 + 20).map(({ d, parties }) => (
              <button className="nw-entry" key={d.b + '-' + d.id} onClick={() => open(d)}>
                <span className="nw-ident">
                  <span>
                    <B b={d.b} />
                    <small>
                      #{d.id} · {d.a?.slice(0, 4)}
                    </small>
                    <Badge d={d} />
                  </span>
                  <b className="cut">{proper(d)}</b>
                  <small className="cut">{d.t}</small>
                </span>
                {parties.length ? (
                  <Badges parties={parties} />
                ) : (
                  <span className="nw-blank">＋ Attribuer les rôles</span>
                )}
                <I n="right" z={16} />
              </button>
            ))}
            <Pager n={from} set={P} total={rows.length} />
          </section>
        </>
      )}
    </>
  );
}

const initialFilters = { q: '', status: 'pending', year: '', flag: '' };
const size = 20;

function ReviewPanel({ brand, archiveSignal, tab, select, reviews, links, deals, proper, open, tools }) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(0);
  const bar = useRef(null);
  const { Field, Select, Pager, B, I } = tools;
  const { items, years, error } = reviews;
  const { q, status, year, flag } = filters;
  if (!tab || error) return null;
  if (!items) return <p role="status">Chargement des propositions Rutherford…</p>;
  function update(patch) {
    setPage(0);
    setFilters({ ...filters, ...patch });
  }
  if (tab === 2) {
    return <>

      <AnnualHistory items={items} years={years} inspect={(y) => {
      update({ ...initialFilters, status: '', year: String(y) });
      select(1);
    }} />
    {archiveSignal && <LocalRevenue key={brand} signal={archiveSignal} />}
    </>;
  }
  const yearsInScope = [...new Set(items.map((x) => x.proposal.year).filter(Boolean))].sort((a, b) => b - a);
  const byId = new Map(deals.filter((d) => d.b === 'R').map((d) => [String(d.id), d]));
  const words = fold(q).split(' ').filter(Boolean);
  const matches = [];
  for (const item of items) {
    const p = item.proposal;
    if (status && item.status !== status) continue;
    if (year && String(p.year) !== year) continue;
    if (flag === 'shared' && !p.shared) continue;
    if (flag === 'warning' && !p.warnings.length) continue;
    if (flag === 'clear' && (p.warnings.length || p.shared)) continue;
    const d = byId.get(String(item.deal));
    const parties = item.status === 'approved'
      ? withLabels(links.index?.get('R-' + item.deal)?.parties || [], item.labels)
      : p.suggestions;
    if (words.length) {
      const text = fold([
        item.deal, d?.key, d?.t, d?.po, d && proper(d), p.year, ...p.references, ...p.sources,
        ...p.warnings, ...parties.flatMap((x) => [titles[x.role], x.name, x.source]),
      ].join(' '));
      if (!words.every((w) => text.includes(w))) continue;
    }
    matches.push({ d, parties, item });
  }
  matches.sort((a, b) => b.item.proposal.year - a.item.proposal.year || b.item.deal - a.item.deal);
  const from = Math.min(page, Math.max(0, Math.ceil(matches.length / size) - 1));
  const change = (key) => (v) => update({ [key]: v });
  return (
    <>
      <div className="nw-filters nr-filters" ref={bar}>
        <Field q={q} set={change('q')} hint="Affaire, partenaire, commande…" />
        <Select v={status} set={change('status')} label="Décision sur le circuit"
          items={[['pending', 'À valider'], ['approved', 'Validés'], ['dismissed', 'Écartés'], ['', 'Tous les statuts']]} />
        <Select v={year} set={change('year')} n="cal" label="Année de l’affaire"
          items={[['', 'Toutes les années'], ...yearsInScope.map((y) => [String(y), String(y)])]} />
        <Select v={flag} set={change('flag')} label="Points à vérifier"
          items={[['', 'Tous les cas'], ['warning', 'Avec alerte'], ['shared', 'Commande partagée'],
            ['clear', 'Sans alerte ni partage']]} />
      </div>
      {links.error && status !== 'pending' && status !== 'dismissed' && <Failure retry={links.retry} />}
      <section className="nw-ledger panel" aria-label="Propositions Rutherford">
        <div className="nw-bar">
          <strong role="status">{count(matches.length)} circuit{matches.length > 1 ? 's' : ''}
            {year && ' · ' + year}</strong>
          {q || flag || year || status !== 'pending' ? (
            <button type="button" className="all" onClick={() => update(initialFilters)}>Réinitialiser</button>
          ) : <small>Une commande peut couvrir plusieurs affaires.</small>}
        </div>
        {!matches.length && <div className="empty">
          {status === 'pending' && !reviews.pending ? 'Aucun circuit en attente.' : 'Aucun circuit avec ces filtres.'}
        </div>}
        {matches.slice(from * size, (from + 1) * size).map(({ d, item, parties }) => {
          const p = item.proposal;
          const sources = [...new Set([...p.sources, ...p.suggestions.map((x) => x.source)].filter(Boolean))];
          const refs = [d?.po && 'Bon ' + d.po, ...p.references.filter((ref) => ref !== d?.po)].filter(Boolean);
          return (
            <button type="button" className="nw-entry nr-row" key={item.deal}
              disabled={!d} onClick={() => open(d)}>
              <span className="nw-ident">
                <span>
                  <B b="R" />
                  <small>#{item.deal} · {p.year}</small>
                  <span className={'nr-status ' + item.status}>{decisions[item.status]}</span>
                </span>
                <b className="cut">{d ? proper(d) : 'Affaire hors du relevé CRM'}</b>
                {d?.t && d.t !== proper(d) && <small className="cut">{d.t}</small>}
                {refs.length > 0 && <small className="nr-refs">{[...new Set(refs)].join(' · ')}</small>}
              </span>
              <span className="nr-body">
                {parties.length ? <Badges parties={parties} /> : <small>
                  {item.status === 'approved' ? 'Rôles à consulter sur la fiche' : 'Attribution à préciser'}
                </small>}
                {!!sources.length && <small>{sources.join(' · ')}</small>}
                {(p.shared || !!p.warnings.length) && (
                  <span className="nr-warning">
                    <I n="info" z={15} />
                    <span>{[p.shared && 'Commande partagée', ...p.warnings].filter(Boolean).join(' · ')}</span>
                  </span>
                )}
              </span>
              {d && <I n="right" z={16} />}
            </button>
          );
        })}
        <Pager n={from} total={matches.length} size={size} set={(n) => {
          setPage(n);
          bar.current?.scrollIntoView({ block: 'start' });
        }} />
      </section>
      <p className="nw-help">Les propositions ne donnent aucun accès aux campagnes. Un rôle validé
        avec la mention « Nom seul » reste sans fiche de contact.</p>
    </>
  );
}

function AnnualHistory({ items, years, inspect }) {
  const byYear = new Map(years.map((row) => [Number(row.year), row]));
  const reviews = new Map();
  for (const { proposal, status } of items) {
    const year = Number(proposal.year);
    const tally = reviews.get(year) || { total: 0, approved: 0 };
    tally.total++;
    if (status === 'approved') tally.approved++;
    reviews.set(year, tally);
  }
  const latest = Math.max(2008, ...[...byYear.keys(), ...reviews.keys()]
    .filter((y) => Number.isInteger(y) && y <= 2100));
  const range = Array.from({ length: latest - 2007 }, (_, i) => latest - i);
  const missing = <span className="nr-na" aria-label="Source indisponible">—</span>;
  const documents = (source) => source ? (
    <>
      <strong>{count(source.invoices)}</strong> facture{source.invoices > 1 ? 's' : ''}
      <small>{count(source.credits)} avoir{source.credits > 1 ? 's' : ''}
        {source.cancelled != null && ' · ' + count(source.cancelled) + ' annulée' + (source.cancelled > 1 ? 's' : '')}
      </small>
    </>
  ) : missing;
  return (
    <section className="panel nr-history" aria-labelledby="nr-title">
      <div className="nr-explainer">
        <h2 id="nr-title">Activité par année</h2>
        <p>Une commande peut couvrir plusieurs affaires et donner lieu à plusieurs factures.
          Les sources peuvent se recouper. Les chiffres proviennent du relevé du 20 décembre 2026. Les circuits sont classés par année de gain ou, à défaut, de création de l’affaire. Les validations se mettent à jour à chaque décision.</p>
        <small>Un tiret indique une donnée indisponible. Un zéro indique un décompte nul.</small>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Année</th>
            <th scope="col">COGILOG <small>PLF DAVID</small></th>
            <th scope="col">Pennylane</th>
            <th scope="col">Affaires gagnées</th>
            <th scope="col">Circuits validés</th>
          </tr>
        </thead>
        {range.map((year) => {
          const row = year === 2008 ? { note: 'Comptabilité locale uniquement.' } : byYear.get(year);
          const tally = reviews.get(year);
          return (
            <tbody key={year}>
              <tr>
                <th scope="row">{year}</th>
                <td data-source="COGILOG · PLF DAVID">{documents(row?.cogilog)}</td>
                <td data-source="Pennylane">{documents(row?.pennylane)}</td>
                <td data-source="Affaires gagnées">{row?.crm ? <strong>{count(row.crm.won)}</strong> : missing}</td>
                <td data-source="Circuits validés">
                  {tally && year !== 2008 ? (
                    <button className="all" aria-label={'Voir les propositions de ' + year + ' · ' +
                      count(tally.approved) + ' circuits validés sur ' + count(tally.total)}
                      onClick={(event) => {
                        event.currentTarget.closest('.nw-main')?.scrollIntoView({ block: 'start' });
                        inspect(year);
                      }}>
                      {count(tally.approved)} sur {count(tally.total)}
                    </button>
                  ) : missing}
                </td>
              </tr>
              {row?.note && <tr className="nr-note"><td colSpan="5">{row.note}</td></tr>}
            </tbody>
          );
        })}
      </table>
    </section>
  );
}
