import { useState } from 'react';
import { ViewSwitch } from '../components/reseller-print';
import { useApp, I, Avatar, fmt, money, Select, BoxTitle, Spark, Ink, months, Plot } from './workspace';
import { measure } from './sales-overview.mjs';
function OrgRow({ o }) {
  let { open } = useApp();
  return (
    <button className="orgrow" onClick={() => open({ o, all: true })}>
      <Avatar name={o.name} />
      <b className="cut">{o.name}</b>
      <small>
        {o.deals.length} {o.deals.length === 1 ? 'affaire' : 'affaires'}
      </small>
      <I n="right" z={15} />
    </button>
  );
}
function Diff({ now, old, pt, year }) {
  if (old == null || now == null || (!old && !pt) || year === '2019')
    return <small>{now == null ? 'Aucune clôture' : 'Sans comparaison'}</small>;
  const delta = pt ? now - old : (100 * (now - old)) / old;
  return (
    <span className="diff">
      <em className={delta < 0 ? 'negative' : delta > 0 ? 'positive' : ''}>
        {delta < 0 ? '↘ ' : delta > 0 ? '↗ ' : ''}
        {fmt(Math.abs(delta), 1)}
        {pt ? ' pt' : ' %'}
      </em>
      <small>vs {year - 1}</small>
    </span>
  );
}
function Metrics({ a, p, year, c }) {
  const { open } = useApp();
  const sets = [c ? a.sold : a.pending, a.a, a.w, [...a.w, ...a.l]],
    rate = a.values[3],
    list = [c ? 'Montant gagné' : 'Encore ouvertes', 'Affaires créées', 'Affaires gagnées', 'Taux de gain'];
  return (
    <div className="metrics">
      {list.map((t, i) => (
        <button
          className={'panel metric metric' + i}
          key={i}
          onClick={() =>
            open({
              collection: sets[i],
              kind: 'd',
              title: t + (i === 0 && c ? ' · ' + c : '') + ' · ' + year,
              field: (i === 0 && c) || i === 2 ? 'w' : 'a',
              info:
                i === 0 && !c
                  ? 'Affaires créées sur la période et encore ouvertes.'
                  : i === 3
                    ? 'Affaires gagnées sur les affaires clôturées, toutes devises. ' +
                      a.w.length +
                      ' gagnées et ' +
                      a.l.length +
                      ' perdues.'
                    : i === 1
                      ? 'Date de création, tous statuts et toutes devises.'
                      : 'Date de gain. Une commande peut regrouper plusieurs affaires.',
            })
          }
        >
          <span className="ml">
            <I n={[c ? 'rise' : 'time', 'pipeline', 'win', 'target'][i]} z={17} />
            {t}
            {i === 0 && c && <span className="currency">{c}</span>}
          </span>
          <b className="num">
            {i === 0 && c
              ? money(a.values[0], c)
              : i === 3
                ? rate != null
                  ? fmt(rate, 1) + ' %'
                  : '—'
                : fmt(a.values[i])}
          </b>
          <Diff now={a.values[i]} old={p.values[i]} pt={i === 3} year={year} />
          {!i ? (
            <Ink />
          ) : i === 3 ? (
            <svg viewBox="0 0 44 44" className="ring" aria-hidden="true">
              <circle cx="22" cy="22" r="18" stroke="#ece4fc" strokeWidth="5" fill="none" />
              <circle
                cx="22"
                cy="22"
                r="18"
                stroke="#8751e9"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={rate * 1.13097 + ' 114'}
                transform="rotate(-90 22 22)"
              />
            </svg>
          ) : (
            <Spark vs={months(sets[i], i === 1 ? 'a' : 'w')} color={i === 1 ? '#335fff' : '#00ae77'} />
          )}
        </button>
      ))}
    </div>
  );
}
function CommonCard({ shared, Overprint }) {
  const { go } = useApp();
  return (
    <section className="panel commoncard">
      <BoxTitle
        extra={
          <button aria-label="Tous les comptes communs" className="ib" onClick={() => go('shared')}>
            <I n="up" z={16} />
          </button>
        }
      >
        Comptes communs
      </BoxTitle>
      <button className="venn" onClick={() => go('shared')} aria-label="Voir les organisations partagées">
        <Overprint />
      </button>
      <div className="sharedrows">
        {shared.slice(0, 2).map((o) => (
          <OrgRow key={o.id} o={o} />
        ))}
      </div>
      <button onClick={() => go('shared')} className="more">
        {shared.length === 0
          ? 'Voir les comptes communs'
          : shared.length === 1
            ? 'Voir le compte commun'
            : 'Voir les ' + shared.length + ' comptes'}{' '}
        <I n="arrow" z={15} />
      </button>
    </section>
  );
}
export function SalesOverview({ rows, iso, views, year, Y, c, C, shared, activity }) {
  const { Year, DealTable, Overprint } = views;
  const { go, open } = useApp(),
    [mode, L] = useState(0);
  const a = measure(rows, year, c, iso),
    p = measure(rows, year - 1, c, iso, year),
    last = a.a.filter((d) => !mode || d.s === (mode === 1 ? 'open' : 'won'));
  return (
    <>
      <div className="heading">
        <h1>Vue d’ensemble</h1>
        <div className="tools">
          <Year v={year} set={Y} />
          {c && (
            <Select
              v={c}
              set={C}
              items={['EUR', 'USD', 'CAD', 'GBP'].map((k) => [k, k])}
              label="Devise des ventes"
            />
          )}
          <button className="primary" onClick={() => go('pipeline')}>
            Voir le pipeline <I n="arrow" z={16} />
          </button>
        </div>
      </div>
      <Metrics a={a} p={p} c={c} year={year} />
      <div className={shared || activity ? 'middle' : 'middle solo'}>
        <Plot a={a} p={p} c={c} year={year} countLabel={c ? undefined : 'Affaires gagnées'} />
        {shared ? <CommonCard shared={shared} Overprint={Overprint} /> : activity}
      </div>
      {shared && activity}
      <section className="panel recent">
        <BoxTitle
          extra={
            <div className="tools">
              <ViewSwitch active={mode} labels={['Toutes', 'Ouvertes', 'Gagnées']} onChange={L} />
              <button
                className="ib"
                aria-label="Voir les affaires de la sélection"
                onClick={() =>
                  open({
                    collection: last,
                    kind: 'd',
                    title: 'Affaires créées en ' + year,
                    info: ['Tous les statuts', 'Affaires ouvertes', 'Affaires gagnées'][mode],
                  })
                }
              >
                <I n="up" z={16} />
              </button>
            </div>
          }
        >
          Dernières affaires
        </BoxTitle>
        <DealTable arr={last.slice(0, 6)} />
      </section>
    </>
  );
}
