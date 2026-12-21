import { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { ViewSwitch } from '../components/reseller-print';
import { PressSketch } from '../components/reseller-press';

import './styles.css';
import './organisation-social.css';
import { Day } from './day';
import { DealParties } from './deal-parties';
import { OrderLinks } from './order-links';
import { Archives } from './archives';
import { canReadArchives } from './archives.mjs';
import { ProfileLink } from './reseller-profile';
import { PressTraces } from './press-traces';
import { pressSeries } from './press-series.mjs';
import './press-history-detail.css';
import { Networks, OrgRoles } from './networks';
import { Campaigns } from './campaigns';
import { Marketing } from './marketing';
import { TeamPermissions } from './team-permissions';
import { Contacts, OrgContacts } from './contacts';
import { ctx, useApp, brands, stages, status, qual, titles, I, fmt, money, sum, monthNames, date, norm, hit, fr, newest, Avatar, B, Select, Empty, Badge, BoxTitle, Field, Pager, Spark, Ink, months, Plot, Head, Pairs, SheetFrame, CrmFrame, createViews } from './workspace';
const node = document.getElementById('root');
const root = createRoot(node);
const socialPlatforms = [
  ['linkedin', 'LinkedIn', 'https://www.linkedin.com'],
  ['instagram', 'Instagram', 'https://www.instagram.com'],
  ['tiktok', 'TikTok', 'https://www.tiktok.com'],
  ['x', 'X', 'https://x.com'],
  ['youtube', 'YouTube', 'https://www.youtube.com'],
  ['facebook', 'Facebook', 'https://www.facebook.com'],
];

function OrganisationSocial({ social }) {
  const links = socialPlatforms.flatMap(([key, label, origin]) => {
    const value = social?.[key];
    if (typeof value !== 'string' || !value.startsWith(origin + '/')) return [];
    try {
      const url = new URL(value);
      if (url.origin !== origin || url.username || url.password || url.search || url.hash ||
          url.href !== value || !/^\/[^/]/.test(url.pathname)) return [];
      return [{ key, label, href: url.href }];
    } catch {
      return [];
    }
  });
  if (!links.length) return null;
  return (
    <nav className="org-social" aria-label="Réseaux sociaux de l’organisation">
      {links.map(({ key, label, href }) => (
        <a key={key} href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
          aria-label={label + ' (nouvel onglet)'}>
          {label} <span aria-hidden="true">↗</span>
        </a>
      ))}
      <small>Certains comptes représentent l’ensemble du groupe.</small>
    </nav>
  );
}

function sessionRequest(method) {
  return fetch('/admin/crm/data', {
    method,
    credentials: 'same-origin',
    mode: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers: { 'X-CRM-Request': '1' },
    signal: AbortSignal.timeout(method === 'POST' ? 60000 : 20000),
  });
}
async function boot() {
  try {
    const r = await sessionRequest('GET');
    if (!r.ok) throw Error();
    render(await r.json());
  } catch {
    root.render(
      <div className="empty" role="alert">
        CRM indisponible ou session expirée.<a href="/admin/crm">Réessayer</a>
        <a href="/admin">Retour à l’administration</a>
      </div>,
    );
  }
}
boot();
function render(DATA) {
  let active = true;
  const archiveAccess = new AbortController();
  const lock = () => {
    if (active) {
      active = false;
      document.body.style.visibility = 'hidden';
      archiveAccess.abort();
      location.replace('/admin/crm');
    }
  };
  const verify = async () => {
    if (!active || document.hidden) return;
    try {
      const res = await sessionRequest('HEAD');
      if (!res.ok || res.headers.get('X-CRM-Scope') !== DATA.scopes.join('')) {
        lock();
        return;
      }
      document.body.style.visibility = 'visible';
    } catch {
      lock();
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) document.body.style.visibility = 'hidden';
    else verify();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      // Recheck the session from scratch on Back, preserving only the
      // non-authoritative selector of the member we were inspecting.
      if (/^#permissions\/[a-f0-9-]{36}$/i.test(location.hash)) location.reload();
      else lock();
    }
  });
  window.addEventListener('pagehide', () => {
    document.body.style.visibility = 'hidden';
    archiveAccess.abort();
  });
  setInterval(verify, 90000);

  const { ds, orgs, scopes, asOf } = DATA,
    dual = scopes.length === 2,
    archivesAllowed = canReadArchives(scopes),
    options = dual ? ['R', 'V', 'A'] : scopes,
    stamp = new Intl.DateTimeFormat('fr-FR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Paris',
    }).format(new Date(asOf)),
    iso = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date(asOf)),
    current = +iso.slice(0, 4);
  ds.sort(newest);
  const organisations = Object.values(orgs);
  for (let o of organisations) {
    o.country = fr(o.country);
    o.deals = ds.filter((d) => d.o === o.id);
    o.bs = ['R', 'V'].filter((b) => o.deals.some((d) => d.b === b));
    o.common = o.bs.length === 2;
    o.key = norm([o.name, o.id, o.city, o.country].join(' '));
  }
  const shared = organisations
    .filter((o) => o.common)
    .sort((a, b) => b.deals[0].a.localeCompare(a.deals[0].a));
  const proper = (d) =>
    orgs[d.o]?.name || d.company || d.t.replace(/\s*-\s*ID\s*\d+$/i, '') || 'Affaire #' + d.id;
  for (let d of ds)
    d.key = norm(
      [
        orgs[d.o]?.key,
        d.id,
        d.t,
        d.company,
        d.country,
        d.press?.model,
        d.press?.console,
        d.press?.serial,
        d.po,
        brands[d.b],
      ].join(' '),
    );
  const dataFor = (b) => ds.filter((d) => d.b === b || b === 'A');
  const series = archivesAllowed ? pressSeries(ds, orgs) : [];
  function TraceDetail({ org, deal }) {
    const { b } = useApp();
    if (!archivesAllowed || b === 'V') return null;
    const rows = DATA.traces?.filter(t => org ? t.orgs.includes(org) : t.deals.includes(deal)) || [];
    const candidates = deal ? series.filter(s => s.records.some(r => r.id === deal && r.source.startsWith('Titre'))) : [];
    if (!rows.length && !candidates.length) return null;
    return <section className="press-history-detail">
      <h2>Suivi des presses</h2>
      {rows.map(t => <details key={t.id}>
        <summary>{t.machine} · {date(t.date)}</summary>
        <p>{t.evidence}</p>
        <p><b>À vérifier</b> · {t.next}</p>
        <small>{t.source}</small>
      </details>)}
      {candidates.map(s => <p key={s.serial}><b>{s.serial}</b> · {s.records.find(r => r.id === deal).machine}
        <small>N° relevé dans le titre Pipedrive, à vérifier sur la plaque.</small>
      </p>)}
    </section>;
  }
  const orgFor = (b) => organisations.filter((o) => b === 'A' || o.bs.includes(b));
  const totals = (arr) =>
    [...new Set(arr.map((d) => d.c))]
      .sort()
      .map((c) => money(sum(arr.filter((d) => d.c === c)), c, 2))
      .join('  ·  ') || '—';
  const booked = (a, y) => a.filter((d) => d.s === 'won' && d.w?.startsWith(y));
  const period = (a, y, field = 'a') => a.filter((d) => d[field]?.startsWith(y));
  function OrgRow({ o }) {
    let { open } = useApp();
    return (
      <button className="orgrow" onClick={() => open({ o, all: true })}>
        <Avatar name={o.name} />
        <b className="cut">{o.name}</b>
        <small>{o.deals.length} affaires</small>
        <I n="right" z={15} />
      </button>
    );
  }
  const {Year,DealTable,Board,OrgView,Overprint} = createViews({
    scopes,orgs,dataFor,orgFor,shared,current,proper,totals,
  });
  function measure(rows, y, c, yearForCut = y) {
    const cut =
        String(y) +
        (Number(y) === current || (Number(y) === current - 1 && Number(yearForCut) === current)
          ? iso.slice(4)
          : '-12-31'),
      a = rows.filter((d) => d.a <= cut && d.a.startsWith(y)),
      w = booked(rows, y).filter((d) => d.w <= cut),
      l = rows.filter((d) => d.s === 'lost' && d.l?.startsWith(y) && d.l <= cut),
      sold = w.filter((d) => d.c === c);
    return {
      a,
      w,
      l,
      sold,
      values: [
        sum(sold),
        a.length,
        w.length,
        w.length + l.length ? (100 * w.length) / (w.length + l.length) : null,
      ],
    };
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
    const sets = [a.sold, a.a, a.w, [...a.w, ...a.l]],
      rate = a.values[3],
      list = ['Montant gagné', 'Affaires créées', 'Affaires gagnées', 'Taux de gain'];
    return (
      <div className="metrics">
        {list.map((t, i) => (
          <button
            className={'panel metric metric' + i}
            key={i}
            onClick={() =>
              open({
                collection: sets[i],
                title: t + (i === 0 ? ' · ' + c : '') + ' · ' + year,
                field: i === 0 || i === 2 ? 'w' : 'a',
                info:
                  i === 3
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
              <I n={['rise', 'pipeline', 'win', 'target'][i]} z={17} />
              {t}
              {i === 0 && <span className="currency">{c}</span>}
            </span>
            <b className="num">
              {i === 0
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
  function CommonCard() {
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
          Voir les {shared.length} comptes <I n="arrow" z={15} />
        </button>
      </section>
    );
  }
  function Dash() {
    const { year, Y, b, go, open, c, C } = useApp(),
      [mode, L] = useState(0);
    const rows = dataFor(b),
      a = measure(rows, year, c),
      p = measure(rows, year - 1, c, year),
      last = a.a.filter((d) => !mode || d.s === (mode === 1 ? 'open' : 'won'));
    return (
      <>
        <div className="heading">
          <h1>Vue d’ensemble</h1>
          <div className="tools">
            <Year v={year} set={Y} />
            <Select
              v={c}
              set={C}
              items={['EUR', 'USD', 'CAD', 'GBP'].map((k) => [k, k])}
              label="Devise des ventes"
            />
            <button className="primary" onClick={() => go('pipeline')}>
              Voir le pipeline <I n="arrow" z={16} />
            </button>
          </div>
        </div>
        <Metrics a={a} p={p} c={c} year={year} />
        <div className={dual ? 'middle' : 'middle solo'}>
          <Plot a={a} p={p} c={c} year={year} />
          {dual && <CommonCard />}
        </div>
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

  function Machines({ val }) {
    const { b, open, brand } = useApp(),
      [q, Q] = useState(''),
      [y, Y] = useState(''),
      [s, S] = useState(''),
      [page, P] = useState(0),
      [view, M] = useState(0);
    const change = (f) => (v) => {
        P(0);
        f(v);
      },
      all = dataFor(b).filter((d) => (val ? d.val : d.press)),
      aa = all.filter(
        (d) =>
          (val ? d.val : d.a).startsWith(y) &&
          hit(d.key, q) &&
          (!s || (val ? d.elig === s : s === 'serial' ? d.press.serial : d.press.units)),
      );
    const arr = aa.sort((a, b) => (val ? b.val.localeCompare(a.val) || b.id - a.id : newest(a, b)));
    const field = val ? 'val' : 'a',
      size = view ? 20 : 12,
      part = arr.slice(page * size, (page + 1) * size);
    return (
      <>
        <Head
          sub={
            val
              ? 'Validations reliées par référence d’affaire · Historique Rutherford.'
              : 'Une entrée par affaire documentée. Une presse peut apparaître dans plusieurs dossiers.'
          }
          actions={<ViewSwitch labels={['Galerie', 'Liste']} active={view} onChange={change(M)} />}
        />
        {b === 'V' ? (
          <section className="panel empty">
            Les dossiers techniques proviennent de Rutherford.
            <button className="primary" onClick={() => brand('R')}>
              Voir Rutherford
            </button>
          </section>
        ) : (
          <>
            <div className="filters">
              <Field q={q} set={change(Q)} hint="Client, presse, série, référence…" />
              <Year v={y} set={change(Y)} all />
              <Select
                label={val ? 'Éligibilité' : 'Configuration'}
                v={s}
                set={change(S)}
                items={
                  val
                    ? [['', 'Tous les avis'], ...Object.entries(qual)]
                    : [
                        ['', 'Toutes les presses'],
                        ['units', 'Groupes connus'],
                        ['serial', 'N° de série connu'],
                      ]
                }
              />
            </div>
            <div className="line boardtitle">
              <strong>{fmt(arr.length)} dossiers</strong>
              <small>{val ? 'Date de demande' : 'Date de création'}</small>
            </div>
            {view ? (
              <div className="panel">
                <DealTable field={field} arr={part} val={val} />
              </div>
            ) : (
              <div className="media-grid">
                {part.map((d) => (
                  <button className="panel machine" key={d.id} onClick={() => open({ d })}>
                    <div className="visual">
                      {d.press?.units ? (
                        <PressSketch mini press={d.press} />
                      ) : (
                        <div className="nopic">
                          <I n="press" z={36} />
                          <small>Configuration à compléter</small>
                        </div>
                      )}
                      <span className="labelid">#{d.id}</span>
                    </div>
                    <div className="mcbody">
                      <div className="line">
                        <Badge d={d} elig={val} />
                        <small>{date(d[field])}</small>
                      </div>
                      <h3 className="cut">{d.company || proper(d)}</h3>
                      <span className="cut">{d.press?.model || d.pr || d.press?.console || d.t}</span>
                      <div className="machine-foot">
                        <small className="cut">
                          {[
                            fr(d.country) || orgs[d.o]?.country,
                            d.press?.units ? d.press.units + ' groupes' + (d.press.inferred ? '*' : '') : '',
                            d.press?.year,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Informations partielles'}
                        </small>
                        <I n="up" z={15} />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {!arr.length && !view && <Empty />}
            <Pager n={page} set={P} total={arr.length} size={size} />
          </>
        )}
      </>
    );
  }

  function Products() {
    const { b } = useApp();
    const [q, Q] = useState(''),
      [status, K] = useState('active'),
      [page, P] = useState(0);
    const companies = b === 'A' ? scopes : [b];
    const catalogs = (DATA.catalogs || []).filter((r) => companies.includes(r.company));
    const list = catalogs
      .flatMap((c) => c.products.map((p) => ({ ...p, company: c.company })))
      .filter(
        (p) =>
          (status === 'all' || p.archived === (status === 'archived')) &&
          hit(norm([p.label, p.reference, p.unit, brands[p.company]].join(' ')), q),
      )
      .sort((a, b) => a.label.localeCompare(b.label, 'fr', { numeric: true }));
    return (
      <>
        <Head sub="Produits déjà facturés par la société sélectionnée · Prix HT dans la devise d’origine." />
        <div className="catalog-state">
          {companies.map((k) => {
            const catalog = catalogs.find((c) => c.company === k);
            const configured = DATA.configured?.includes(k);
            return (
              <section className="panel" key={k}>
                <B b={k} tag />
                {catalog ? (
                  <>
                    <strong>
                      {fmt(catalog.products.filter((p) => !p.archived).length)} produits actifs déjà facturés
                    </strong>
                    <p>
                      Dernier relevé le{' '}
                      {new Date(catalog.as_of).toLocaleString('fr-FR', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                        timeZone: 'Europe/Paris',
                      })}{' '}
                      · Paris
                    </p>
                  </>
                ) : (
                  <>
                    <strong>{configured ? 'Premier relevé en attente' : 'Pennylane à connecter'}</strong>
                    <p>
                      {configured
                        ? 'Le catalogue apparaîtra après la première synchronisation réussie.'
                        : 'Lecture des produits et des factures clients à configurer dans Pennylane.'}
                    </p>
                  </>
                )}
              </section>
            );
          })}
        </div>
        {!!catalogs.length && (
          <>
            <div className="filters">
              <Field
                q={q}
                set={(v) => {
                  Q(v);
                  P(0);
                }}
                hint="Nom ou référence du produit…"
              />
              <Select
                v={status}
                set={(v) => {
                  K(v);
                  P(0);
                }}
                label="État du produit"
                items={[
                  ['active', 'Actifs'],
                  ['archived', 'Archivés'],
                  ['all', 'Tous les produits'],
                ]}
              />
              <strong>
                {fmt(list.length)} {list.length === 1 ? 'produit' : 'produits'}
              </strong>
            </div>
            <div className="panel">
              {list.slice(page * 20, page * 20 + 20).map((p) => (
                <div className="product-row" key={p.company + '-' + p.id}>
                  <B b={p.company} />
                  <div>
                    <b>{p.label}</b>
                    <p>
                      {p.reference || 'Sans référence'}
                      {p.archived ? ' · Archivé' : ''}
                    </p>
                  </div>
                  <div>
                    <b>
                      {p.price === null
                        ? '—'
                        : Number(p.price).toLocaleString('fr-FR', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 6,
                          }) +
                          ' ' +
                          p.currency}
                    </b>
                    <p>{p.unit}</p>
                  </div>
                </div>
              ))}
              {!list.length && <div className="empty">Aucun produit pour cette sélection.</div>}
              <Pager n={page} set={P} total={list.length} />
            </div>
          </>
        )}
      </>
    );
  }

  function Info() {
    const [state, S] = useState('');
    async function refresh() {
      S('pending');
      try {
        const r = await sessionRequest('POST');
        if (r.ok) {
          location.reload();
          return;
        }
        if (r.status === 401 || r.status === 403) {
          location.replace('/admin/crm');
          return;
        }
        S(
          r.status === 429
            ? 'Attends une minute entre deux actualisations.'
            : 'Actualisation indisponible. Les dernières données sont conservées.',
        );
      } catch {
        S('Connexion indisponible. Réessaie plus tard.');
      }
    }
    return (
      <div className="detail info">
        <h1>Synchronisation Pipedrive</h1>
        <p>
          La synchronisation se lance toutes les 30 minutes, même quand le CRM est fermé. Dernier relevé
          affiché le {stamp}, heure de Paris. Les modifications commerciales restent dans Pipedrive.
          L’actualisation relit les affaires et organisations de {scopes.map((k) => brands[k]).join(' et ')}.
        </p>
        {Date.now() - Date.parse(asOf) > 65 * 60 * 1000 && (
          <p role="status">
            Ce relevé a plus d’une heure. Recharge la page pour vérifier si des données plus récentes sont
            disponibles.
          </p>
        )}
        <button className="primary" disabled={state === 'pending'} onClick={refresh}>
          {state === 'pending' ? 'Actualisation…' : 'Actualiser depuis Pipedrive'} <I n="db" z={16} />
        </button>
        {state && state !== 'pending' && <p role="status">{state}</p>}
        <h3>Contacts</h3>
        <p>
          Le répertoire se met à jour séparément toutes les 30 minutes. La langue vient du segment e-mail
          Pipedrive lorsqu’il est renseigné. Les produits indiquent des centres d’intérêt. Les achats sont
          suivis dans les affaires. Les fiches sans attribution restent hors des audiences.
        </p>
        <h3>Circuits de vente</h3>
        <p>
          Les rôles sont confirmés affaire par affaire dans le CRM. La synchronisation Pipedrive les conserve.
          Une vente directe inclut un client final sans distributeur ni revendeur. Un apporteur d’affaires
          peut intervenir. Le filtre par année utilise la date de création de l’affaire.
        </p>
        {DATA.billingGuide && (
          <>
            <h3>Historique de facturation Rutherford</h3>
            <p>{DATA.billingGuide}</p>
          </>
        )}
        <h3>Périmètre</h3>
        <p>
          {fmt(ds.length)} affaires et {fmt(organisations.length)} organisations rattachées.{' '}
          {dual && 'Les ' + shared.length + ' comptes communs partagent un identifiant Pipedrive.'} Les
          affaires sans organisation sont incluses dans les totaux.
        </p>
        <h3>Lecture des chiffres</h3>
        <p>
          Montants gagnés à la date de gain, sans conversion de devise. Une commande peut regrouper plusieurs
          affaires. Le taux de gain porte sur les affaires clôturées, toutes devises confondues. L’année en
          cours est comparée à la même période de l’année précédente.
        </p>
        {scopes.includes('R') && (
          <>
            <h3>Atelier</h3>
            <p>
              Les validations sont rattachées par numéro d’affaire. Les schémas sont indicatifs. Un astérisque
              indique le nombre de groupes déduit du modèle déclaré.
            </p>
          </>
        )}
      </div>
    );
  }

  function Results({ collection, title, field = 'a', info }) {
    const [q, Q] = useState(''),
      [page, P] = useState(0),
      arr = collection
        .filter((d) => hit(d.key, q))
        .sort((a, b) => b[field].localeCompare(a[field]) || b.id - a.id);
    return (
      <div className="detail">
        <h1>{title}</h1>
        <p>{info}</p>
        <div className="filters">
          <Field
            q={q}
            set={(v) => {
              Q(v);
              P(0);
            }}
            hint="Filtrer les résultats…"
          />
          <strong>{arr.length} affaires</strong>
        </div>
        <DealTable arr={arr.slice(page * 20, page * 20 + 20)} field={field} />
        <Pager n={page} set={P} total={arr.length} />
      </div>
    );
  }
  function OrgDetail({ o, all }) {
    const { open, b, showContacts, openDeal, networkVersion, showReseller } = useApp(),
      [scope, S] = useState(!all && b !== 'A' && o.bs.includes(b) ? b : 'A');
    const contactScope = scope === 'A' && o.bs.length === 1 ? o.bs[0] : scope;
    const list = o.deals.filter((d) => scope === 'A' || scope === d.b);
    return (
      <div className="detail">
        <div className="dtop">
          <Avatar big name={o.name} />
          <div>
            <h1>{o.name}</h1>
            <p>{[o.city, o.country, 'Organisation #' + o.id].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <OrganisationSocial social={o.social} />
        {contactScope !== 'V' && o.bs.includes('R') && <TraceDetail org={o.id} />}
        {o.common && (
          <div className="notice">
            <I n="shared" /> Compte commun à Rutherford et VEORIA
          </div>
        )}
        {archivesAllowed && contactScope !== 'V' && b !== 'V' && o.bs.includes('R') &&
          <ProfileLink org={o} signal={archiveAccess.signal} show={showReseller} />}
        <div className="bsums">
          {o.bs.map((k) => {
            let deals = o.deals.filter((d) => d.b === k),
              w = deals.filter((d) => d.s === 'won');
            return (
              <button
                key={k}
                className={'panel ' + (scope === k ? 'selected' : '')}
                onClick={() => S(scope === k ? 'A' : k)}
              >
                <B b={k} tag />
                <b>{totals(w)}</b>
                <small>
                  {w.length} {w.length === 1 ? 'gain' : 'gains'} sur {deals.length}{' '}
                  {deals.length === 1 ? 'affaire' : 'affaires'}
                </small>
              </button>
            );
          })}
        </div>
        <OrgRoles
          brand={contactScope}
          orgId={o.id}
          deals={ds}
          version={networkVersion}
          open={(d) => open({ d })}
        />
        <OrgContacts
          openDeal={openDeal}
          b={contactScope}
          orgId={o.id}
          showAll={() => showContacts(contactScope, o.id)}
          showNetwork={(brand, filters) => showContacts(brand, null, filters)}
        />
        <div className="line">
          <h2>Historique</h2>
          {o.common && (
            <ViewSwitch
              labels={['Tout', 'Rutherford', 'VEORIA']}
              active={['A', 'R', 'V'].indexOf(scope)}
              onChange={(i) => S(['A', 'R', 'V'][i])}
            />
          )}
        </div>
        <div className="timeline">
          {list.map((d) => (
            <button key={d.id} onClick={() => open({ d })}>
              <B b={d.b} />
              <span>
                <div className="line">
                  <small>
                    {date(d.a)} · #{d.id}
                  </small>
                  <Badge d={d} />
                </div>
                <b>{d.t}</b>
                <div className="line">
                  <span>{money(d.v, d.c, 2)}</span>
                  <I n="right" z={15} />
                </div>
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  function DealDetail({ d }) {
    const { open, showContacts, openDeal, onPartiesSaved } = useApp(),
      o = orgs[d.o],
      p = d.press;
    return (
      <div className="detail deal">
        <div className="line">
          <B b={d.b} tag />
          <Badge d={d} />
        </div>
        <h1>{d.company || proper(d)}</h1>
        <p>{d.t}</p>
        <div className="dealstats">
          <strong>{money(d.v, d.c, 2)}</strong>
          <small>Créée le {date(d.a)}</small>
        </div>
        {o ? (
          <button className="orglink" onClick={() => open({ o, all: o.common })}>
            <Avatar name={o.name} />
            <span>
              <small>{o.common ? 'Compte commun · Rutherford et VEORIA' : 'Organisation Pipedrive'}</small>
              <b>{o.name}</b>
            </span>
            <I n="right" />
          </button>
        ) : (
          <div className="notice">Organisation à rattacher</div>
        )}
        {d.b === 'R' && <TraceDetail deal={d.id} />}
        <DealParties
          deal={d}
          organization={o}
          showContacts={(brand, filters) => showContacts(brand, null, filters)}
          openOrg={(id) => {
            if (orgs[id]) open({ o: orgs[id] });
          }}
          onSaved={onPartiesSaved}
        />
        {o && (
          <OrgContacts
            openDeal={openDeal}
            b={d.b}
            orgId={o.id}
            showAll={() => showContacts(d.b, o.id)}
            showNetwork={(brand, filters) => showContacts(brand, null, filters)}
          />
        )}
        <OrderLinks
          deal={d}
          deals={ds}
          notes={DATA.orderNotes}
          guide={d.b === 'R' ? DATA.billingGuide : null}
          open={openDeal}
          date={date}
          name={proper}
          status={status}
        />
        {d.val && (
          <>
            <div className="line sec">
              <h2>Console Validation</h2>
              <Badge d={d} elig />
            </div>
            <p>{[date(d.val), fr(d.country), d.src].filter(Boolean).join(' · ')}</p>
          </>
        )}
        {p && (
          <section className="technical">
            <h3>{p.model || 'Fiche machine'}</h3>
            {p.units && (
              <>
                <PressSketch press={p} />
                <small>Réception ← Schéma indicatif ← Margeur</small>
              </>
            )}
            <Pairs
              items={[
                [
                  'Groupes',
                  p.inferred
                    ? p.units + ' · d’après le modèle*'
                    : p.units || (p.check ? 'À vérifier' : 'Non renseigné'),
                ],
                ['Année', p.year || 'Non renseignée'],
                ['Format indicatif', p.format],
                ['Console / type', p.console],
                ['Clés par groupe', p.keys],
                ['N° de série', p.serial],
                ['Vernis', p.coater ? 'Oui' : null],
              ]}
            />
            {p.inferred && <p>* Nombre déduit du modèle déclaré, à confirmer sur la machine.</p>}
          </section>
        )}
        <h2 className="sec">Suivi commercial</h2>
        <Pairs
          items={[
            ['Référence', '#' + d.id],
            ['Étape Pipedrive', stages[d.g]],
            ['Statut', status[d.s]],
            ['Date de gain', d.w && date(d.w)],
            ['Date de perte', d.l && date(d.l)],
            ['Clôture prévue', d.s === 'open' && d.due ? date(d.due) : null],
            ['N° de commande', d.po],
            ['Mise à jour', date(d.u)],
            ['Produits', d.items],
            ['Activités à faire', d.todo],
            ['Notes', d.notes],
            ['E-mails', d.mail],
          ]}
        />
      </div>
    );
  }
  function Search() {
    const [q, Q] = useState(''),
      { open, b } = useApp();
    const oo = orgFor(b).filter((o) => hit(o.key, q)),
      a = dataFor(b).filter((d) => hit(d.key, q));
    return (
      <div className="detail find">
        <input
          autoFocus
          type="search"
          placeholder="Nom, affaire, n° de série, commande…"
          aria-label="Recherche globale"
          value={q}
          onChange={(e) => Q(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && q.trim()) {
              if (oo.length) open({ o: oo[0], all: true });
              else if (a.length) open({ d: a[0] });
            }
          }}
        />
        <small>{brands[b]} · Tout l’historique</small>
        {oo.length > 0 && (
          <>
            <h3>{q ? 'Organisations · ' + oo.length : dual ? 'Comptes communs' : 'Organisations'}</h3>
            {(q || !dual ? oo : shared).slice(0, 5).map((o) => (
              <button key={o.id} className="result" onClick={() => open({ o, all: true })}>
                <Avatar name={o.name} />
                <b className="cut">{o.name}</b>
                {o.common && <I n="shared" />}
                <I n="right" />
              </button>
            ))}
          </>
        )}
        {a.length > 0 && (
          <>
            <h3>{q ? 'Affaires · ' + a.length : 'Dernières affaires'}</h3>
            {a.slice(0, 12).map((d) => (
              <button key={d.id} className="result" onClick={() => open({ d })}>
                <B b={d.b} />
                <span className="cut">{d.t}</span>
                <small>#{d.id}</small>
              </button>
            ))}
          </>
        )}
        {!a.length && !oo.length && <Empty />}
      </div>
    );
  }
  function Sheet({ stack, close, back }) {
    const item = stack.at(-1);
    const label = item.o
      ? 'Organisation'
      : item.d
        ? 'Affaire #' + item.d.id
        : item.infoPage
          ? 'Actualiser'
          : item.search
            ? 'Recherche'
            : 'Détail des affaires';
    return (
      <SheetFrame {...{ stack, close, back, label }}>
          {item.o ? (
            <OrgDetail {...item} />
          ) : item.d ? (
            <DealDetail d={item.d} />
          ) : item.search ? (
            <Search />
          ) : item.infoPage ? (
            <Info />
          ) : (
            <Results {...item} />
          )}
      </SheetFrame>
    );
  }
  function App() {
    const draftDirty = useRef(false);
    const [networkVersion, bumpNetwork] = useState(0);
    const [page, P] = useState('home'),
      [reseller, pickReseller] = useState(0),
      [networkVisit, enterNetwork] = useState(0),
      [b, Bs] = useState(scopes[0]),
      [contactOrg, setContactOrg] = useState(null),
      [contactStart, setContactStart] = useState(null),
      [previewMember, setPreviewMember] = useState(null),
      [year, Y] = useState(String(current)),
      [c, C] = useState('EUR'),
      [menu, H] = useState(false),
      [switcher, T] = useState(false),
      [stack, S] = useState([]);
    const currentPage = useRef(page);
    currentPage.current = page;
    const close = () => S([]),
      back = () => S((s) => s.slice(0, -1)),
      open = (x) => {
        H(false);
        T(false);
        S((s) => [...s, x]);
      };
    function onPartiesSaved() {
      bumpNetwork((n) => n + 1);
      window.dispatchEvent(new Event('crm-parties-updated'));
    }
    function openDeal(id) {
      const d = ds.find((x) => x.id === id);
      if (d) open({ d });
    }
    function showContacts(scope, orgId, filters = null) {
      if (go('contacts', orgId, filters)) Bs(scope);
    }
    function showReseller(id) {
      if (go('resellers')) {
        pickReseller(id);
        Bs('R');
        history.replaceState(null, '', id ? '#revendeur-' + id : '#resellers');
      }
    }
    function go(k, orgId = null, filters = null) {
      if (['archives','sales','resellers','traces','marketing','permissions'].includes(k) && !archivesAllowed) return false;
      if (
        draftDirty.current &&
        currentPage.current !== k &&
        !window.confirm('Quitter sans enregistrer les modifications ?')
      )
        return false;
      setContactStart(filters);
      setContactOrg(orgId);
      if (k !== 'permissions') setPreviewMember(null);
      if (k === 'resellers') {
        pickReseller(0);
        history.replaceState(null, '', '#resellers');
      } else if (k === 'traces') {
        history.replaceState(null, '', '#traces');
        Bs('R');
      } else if (k === 'marketing' || k === 'permissions' || /^#(revendeur-|resellers$|traces$|marketing$|permissions$)/.test(location.hash)) {
        history.replaceState(null, '', '#' + k);
      }
      if (['sales','networks'].includes(k)) enterNetwork((n) => n + 1);
      P(k);
      H(false);
      T(false);
      close();
      window.scrollTo(0, 0);
      return true;
    }
    function brand(k) {
      if (
        draftDirty.current &&
        k !== b &&
        !window.confirm('Changer de société sans enregistrer les modifications ?')
      )
        return;
      Bs(k);
      C('EUR');
      go(page === 'shared' || (['sales','resellers','traces'].includes(page) && k==='V') ? 'home' : page);
    }
    useEffect(() => {
      const route = () => {
        const h = location.hash.slice(1);
        if (/^revendeur-([1-9][0-9]{0,14}|h-[a-z0-9-]{1,60})$/.test(h) && archivesAllowed)
          showReseller(h.startsWith('revendeur-h-') ? h.slice(10) : Number(h.slice(10)));
        else if (h === 'resellers' && archivesAllowed) showReseller(0);
        else if (/^permissions\/[a-f0-9-]{36}$/i.test(h) && archivesAllowed) {
          if (go('permissions')) setPreviewMember(h.slice('permissions/'.length));
        }
        else if (
          Object.hasOwn(titles, h) &&
          !(h === 'shared' && !dual) &&
          !(['val', 'press'].includes(h) && !scopes.includes('R'))
        )
          go(h);
        else if (h.startsWith('compte-') && orgs[h.slice(7)]) {
          go(dual ? 'shared' : 'org');
          open({ o: orgs[h.slice(7)], all: true });
        } else if (h.startsWith('affaire-') && ds.find((d) => d.id == h.slice(8))) {
          go('pipeline');
          open({ d: ds.find((d) => d.id == h.slice(8)) });
        }
      };
      route();
      window.addEventListener('hashchange', route);
      return () => window.removeEventListener('hashchange', route);
    }, []);
    useEffect(() => {
      const key = (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          T(false);
          H(false);
          S([{ search: true }]);
        }
        if (e.key === 'Escape') {
          T(false);
          H(false);
        }
      };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }, []);
    return (
      <ctx.Provider
        value={{
          page,
          go,
          showContacts,
          year,
          Y,
          b,
          brand,
          open,
          c,
          C,
          networkVersion,
          onPartiesSaved,
          showReseller,
          openDeal,
        }}
      >
        <CrmFrame {...{ menu, H, switcher, T, options }} sharedCount={shared.length}
          accountHref="/admin" accountLabel="Admin"
          navigation={nav => <>
            <h4>Commercial</h4>
            {[
              'day',
              'home',
              'pipeline',
              'org',
              'contacts',
              'networks',
              ...(archivesAllowed && b !== 'V' ? ['sales','resellers'] : []),
              ...(archivesAllowed ? ['marketing'] : []),
              'campaigns',
              ...(dual ? ['shared'] : []),
              'products',
              ...(archivesAllowed ? ['archives'] : []),
            ].map(nav)}
            {scopes.includes('R') && (
              <>
                <h4>Technique</h4>
                {['val', 'press'].map(nav)}
              </>
            )}
            <h4>Qualité des données</h4>
            {archivesAllowed && b !== 'V' && nav('traces')}
            {nav('audit')}
            {archivesAllowed && <><h4>Administration</h4>{nav('permissions')}</>}
          </>}
          sideFooter={
            <button onClick={() => open({ infoPage: true })}>
              <span className="pd">p</span>
              <span>
                <b>Pipedrive · 30 min</b>
                <small>{stamp}</small>
              </span>
              <I n="info" z={16} />
            </button>
          }>
            {page === 'home' ? (
              <Dash />
            ) : page === 'day' ? (
              <Day
                brand={b}
                openDeal={openDeal}
                version={networkVersion}
                openContacts={(scope, filters) => showContacts(scope, null, filters)}
                openCampaign={(scope, filters, draft) => {
                  if (!filters?.linkedDeal || filters.dealRole !== 'end' || !scopes.includes(scope)) return;
                  if (go('campaigns', null, { dayDraft: draft, filters })) Bs(scope);
                }}
              />
            ) : page === 'networks' || (['sales','resellers'].includes(page) && archivesAllowed && b !== 'V') ? (
              <Networks key={page + networkVisit} historyFirst={page === 'sales'}
                reseller={page === 'resellers' ? reseller : undefined}
                showReseller={showReseller}
                openOrg={(id) => { if (orgs[id]) open({ o:orgs[id] }); }}
                archiveSignal={archivesAllowed ? archiveAccess.signal : null}
                brand={b}
                deals={dataFor(b)}
                version={networkVersion}
                open={(d) => open({ d })}
                proper={proper}
                showContacts={(brand, filters) => showContacts(brand, null, filters)}
                tools={{ Field, Select, Pager, Badge, B, I, hasOrg:(id) => orgs[id]?.bs.includes("R") }}
              />
            ) : page === 'permissions' && archivesAllowed ? (
              <TeamPermissions dirtyRef={draftDirty} initialMember={previewMember} />
            ) : page === 'marketing' && archivesAllowed ? (
              <Marketing brand={b} chooseBrand={brand} dirtyRef={draftDirty} />
            ) : page === 'campaigns' ? (
              <Campaigns b={b} seed={contactStart} chooseBrand={brand} dirtyRef={draftDirty} />
            ) : page === 'contacts' ? (
              <Contacts
                openDeal={openDeal}
                b={b}
                dual={dual}
                key={JSON.stringify([b, contactOrg, contactStart])}
                initialFilters={contactStart}
                onCampaign={(filters) => go('campaigns', null, filters)}
                orgId={contactOrg}
                openOrg={(id) => {
                  if (orgs[id]) open({ o: orgs[id] });
                }}
              />
            ) : page === 'traces' && archivesAllowed && b !== 'V' ? (
              <PressTraces traces={DATA.traces} serials={series} deals={dataFor('R')} orgs={orgs}
                openDeal={openDeal} openOrg={id => { if (orgs[id]?.bs.includes('R')) open({ o:orgs[id] }); }}
                tools={{ Field, Select, Pager, I }} />
            ) : page === 'products' ? (
              <Products />
            ) : page === 'archives' && archivesAllowed ? (
              <Archives signal={archiveAccess.signal} tools={{ I, Select, Pager, ViewSwitch }} />
            ) : ['org', 'shared'].includes(page) ? (
              <OrgView common={page === 'shared'} />
            ) : ['pipeline', 'audit'].includes(page) ? (
              <Board audit={page === 'audit'} />
            ) : (
              <Machines val={page === 'val'} />
            )}
            {page !== 'archives' && (
              <footer>
                Rutherford CRM <span>·</span> Affaires du {stamp}{' '}
                <button onClick={() => open({ infoPage: true })}>
                  Sources et calculs <I n="info" z={14} />
                </button>
              </footer>
            )}
        </CrmFrame>
        {stack.length > 0 && <Sheet stack={stack} close={close} back={back} />}
      </ctx.Provider>
    );
  }
  root.render(<App />);
}
