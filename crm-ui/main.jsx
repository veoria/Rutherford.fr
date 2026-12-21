import { useState, useRef, useEffect, useLayoutEffect, createContext, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { ViewSwitch } from '../components/reseller-print';
import { PressSketch } from '../components/reseller-press';
import { inkOrder } from '../lib/reseller-activity';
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
    if (e.persisted) lock();
  });
  window.addEventListener('pagehide', () => {
    document.body.style.visibility = 'hidden';
    archiveAccess.abort();
  });
  setInterval(verify, 90000);

  const { ds, orgs, scopes, asOf } = DATA,
    logo = '/images/rutherford-logo-black.png',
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
  const ctx = createContext(null),
    useApp = () => useContext(ctx);
  const brands = { R: 'Rutherford', V: 'VEORIA', A: 'Toutes les entreprises' };
  const stages = {
    1: 'Prospection',
    2: 'Console Validation',
    4: 'Offre envoyée',
    5: 'Négociation',
    6: 'Essai',
    13: 'Affaire confirmée',
    14: 'Accord client',
    15: 'Prospection',
    16: 'Besoin défini',
    17: 'Présentation',
    18: 'Offre envoyée',
    19: 'Négociation',
    20: 'Attente du bon',
  };
  const status = { won: 'Gagnée', lost: 'Perdue', open: 'Ouverte' },
    qual = { eligible: 'Éligible', review: 'En revue', rejected: 'Non éligible' };
  const titles = {
    day: 'Ma journée',
    home: 'Vue d’ensemble',
    pipeline: 'Pipeline',
    org: 'Organisations',
    contacts: 'Contacts',
    networks: 'Circuits de vente',
    sales: 'Analyse des ventes',
    resellers: 'Revendeurs',
    campaigns: 'Campagnes',
    marketing: 'Marketing',
    permissions: 'Utilisateurs et droits',
    products: 'Produits',
    shared: 'Comptes communs',
    val: 'Console Validations',
    press: 'Parc machines',
    traces: 'Suivi des presses',
    audit: 'À rattacher',
    archives: 'Archives',
  };
  const paths = {
    permissions: 'M12 3 3 6v5c0 5 4 8 9 10 5-2 9-5 9-10V6ZM8 12l3 3 5-6',
    traces: 'M8 5h12l-3-3m3 3-3 3M16 19H4l3 3m-3-3 3-3M5 8a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM19 22a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z',
    day: 'M6 3v4M18 3v4M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 15l3 3 5-5',
    resellers: 'M3 11v9h18v-9M9 20v-6h6v6M2 8l2-5h16l2 5c0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0Z',
    sales: 'M3 3v18h18M7 17v-6m5 6V7m5 10V4',
    networks: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
    campaigns: 'M3 9h5l11-5v16l-11-5H3zM8 9v6M5 15l2 6h4l-2-6M22 10v4',
    marketing: 'M9 10l7-4M9 14l7 4M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    home: 'M3 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v6H3ZM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    pipeline: 'M3 4h4v11H3zM10 4h4v16h-4zM17 4h4v7h-4z',
    products: 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
    contacts:
      'M14 21v-2a6 6 0 0 0-12 0v2M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 3a4 4 0 0 1 0 8m1 3a6 6 0 0 1 5 6v1',
    org: 'M3 21h18M5 21V4q0-1 1-1h9v18m0-14h4v14M8 7h1m2 0h1M8 11h1m2 0h1M8 15h1m2 0h1M9 21v-3h2v3',
    shared: 'M14 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0M22 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0',
    val: 'M20 12v7q0 2-2 2H6q-2 0-2-2V6q0-2 2-2h8M9 11l3 3L22 4',
    press: 'M6 9V3h12v6M6 17H2V9h20v8h-4M6 14h12v7H6zM17 11.5h1',
    audit: 'M9 4a5 5 0 1 0 0 10A5 5 0 1 0 9 4ZM2 21q0-5 7-5t7 5M19 7v5m0 3v.2',
    archives: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
    db: 'M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0',
    search: 'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 15l5 6',
    down: 'm6 9 6 6 6-6',
    right: 'm9 6 6 6-6 6',
    back: 'm14 6-6 6 6 6',
    up: 'M5 19 19 5M5 5h14v14',
    arrow: 'M3 12h17M14 5l7 7-7 7',
    lock: 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M7 10V7a5 5 0 0 1 10 0v3M12 14v3',
    cal: 'M3 7q0-2 2-2h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2ZM7 3v4m10-4v4M3 10h18',
    x: 'M5 5l14 14M19 5 5 19',
    check: 'M4 13l5 5L21 6',
    menu: 'M3 6h18M3 12h18M3 18h18',
    list: 'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
    euro: 'M19 6a8 8 0 1 0 0 12M3 10h12M3 14h11',
    rise: 'M2 17l7-7 4 4 9-9M15 5h7v7',
    target: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.2',
    plus: 'M12 4v16M4 12h16',
    pic: 'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M16 8h.1',
    swap: 'M8 8l4-4 4 4m0 8-4 4-4-4',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.1',
    win: 'M6 3h12v5a6 6 0 0 1-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 2v6m-5 1h10',
    minus: 'M4 12h16',
    time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  };
  function I({ n, z = 18 }) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={z}
        height={z}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={paths[n]} />
      </svg>
    );
  }
  const fmt = (n, d = 0) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: d }),
    money = (n, c = 'EUR', digits = 0) =>
      fmt(n, digits) + '\u00a0' + ({ EUR: '€', USD: '$', CAD: '$ CA', GBP: '£' }[c] || c),
    sum = (a) => a.reduce((s, d) => s + (d.v || 0), 0);
  const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  const date = (t) =>
    t ? t.slice(8, 10) + ' ' + monthNames[+t.slice(5, 7) - 1].toLowerCase() + ' ' + t.slice(0, 4) : '—';
  const norm = (v) =>
    String(v || '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[\W_]+/g, ' ')
      .trim();
  const hit = (text, q) =>
    norm(q)
      .split(' ')
      .every((s) => text.includes(s));
  const countries = {
    Albania: 'Albanie',
    Algeria: 'Algérie',
    Brazil: 'Brésil',
    Spain: 'Espagne',
    China: 'Chine',
    Greece: 'Grèce',
    Germany: 'Allemagne',
    Argentina: 'Argentine',
    Australia: 'Australie',
    Morocco: 'Maroc',
    Poland: 'Pologne',
    Belgium: 'Belgique',
    Italy: 'Italie',
    Japan: 'Japon',
    Mexico: 'Mexique',
    Netherlands: 'Pays-Bas',
    Romania: 'Roumanie',
    Russia: 'Russie',
    India: 'Inde',
    Indonesia: 'Indonésie',
    Switzerland: 'Suisse',
    Portugal: 'Portugal',
    Croatia: 'Croatie',
    Thailand: 'Thaïlande',
    'United States': 'États-Unis',
    'United Kingdom': 'Royaume-Uni',
    'United Arab Emirates': 'Émirats arabes unis',
    'South Africa': 'Afrique du Sud',
    'South Korea': 'Corée du Sud',
    'Saudi Arabia': 'Arabie saoudite',
    Egypt: 'Égypte',
    Sweden: 'Suède',
    Colombia: 'Colombie',
    Bulgaria: 'Bulgarie',
    Malaysia: 'Malaisie',
    Finland: 'Finlande',
    Kuwait: 'Koweït',
    Mauritius: 'Maurice',
    Malta: 'Malte',
    Pakistan: 'Pakistan',
    Taiwan: 'Taïwan',
    Jordan: 'Jordanie',
    Israel: 'Israël',
    'New Zealand': 'Nouvelle-Zélande',
    Slovenia: 'Slovénie',
    Namibia: 'Namibie',
    Ecuador: 'Équateur',
  };
  const fr = (x) => countries[x] || x || '';
  const newest = (a, b) => b.a.localeCompare(a.a) || b.id - a.id;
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
  const alpha = (s) =>
    s
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0))
      .join('')
      .toUpperCase();
  function Avatar({ name = '', big = false }) {
    return (
      <span
        aria-hidden="true"
        className={
          'avatar a' + (Array.from(name).reduce((a, c) => a + c.charCodeAt(0), 0) % 6) + (big ? ' big' : '')
        }
      >
        {alpha(name)}
      </span>
    );
  }
  function B({ b, tag = false }) {
    return (
      <span className={'brand ' + b + (tag ? ' tag' : '')}>
        <i>{b === 'A' ? <I n="shared" /> : b}</i>
        {tag && brands[b]}
      </span>
    );
  }
  function Select({ v, set, items, n, label, cls = '' }) {
    return (
      <label className={'select ' + cls}>
        {n && <I n={n} z={16} />}
        <span>{items.find((t) => String(t[0]) === String(v))?.[1]}</span>
        <I n="down" z={14} />
        <select aria-label={label} value={v} onChange={(e) => set(e.target.value)}>
          {items.map(([i, l]) => (
            <option key={i} value={i}>
              {l}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const yrs = Array.from({ length: Math.max(1, current - 2018) }, (_, i) => [
    String(current - i),
    String(current - i),
  ]);
  function Year({ v, set, all = false }) {
    return (
      <Select n="cal" label="Année" v={v} set={set} items={all ? [['', 'Toutes les années'], ...yrs] : yrs} />
    );
  }
  function Empty({ children }) {
    return (
      <div className="empty">
        <I n="search" z={23} />
        {children || 'Aucun résultat avec ces filtres.'}
      </div>
    );
  }
  function Badge({ d, elig = false }) {
    return (
      <span className={'badge ' + (elig ? d.elig : d.s === 'open' ? 's' + d.g : d.s)}>
        <i />
        {elig ? qual[d.elig] : d.s === 'open' ? stages[d.g] : status[d.s]}
      </span>
    );
  }
  function BoxTitle({ children, nav, action, extra }) {
    const { go } = useApp();
    return (
      <div className="line">
        <h2>{children}</h2>
        {extra}
        {nav && (
          <button className="all" onClick={() => go(nav)}>
            {action || 'Tout voir'} <I n="arrow" z={15} />
          </button>
        )}
      </div>
    );
  }
  function Field({ q, set, hint = 'Rechercher…' }) {
    return (
      <label className="field">
        <I n="search" />
        <input
          aria-label={hint}
          placeholder={hint}
          type="search"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </label>
    );
  }
  function Pager({ n, set, total, size = 20 }) {
    const end = Math.ceil(total / size);
    if (end < 2) return null;
    return (
      <div className="pager">
        <span>
          {fmt(n * size + 1)}–{fmt(Math.min((n + 1) * size, total))} sur {fmt(total)}
        </span>
        <button aria-label="Page précédente" disabled={!n} onClick={() => set(n - 1)} className="ib">
          <I n="back" />
        </button>
        <button aria-label="Page suivante" disabled={n >= end - 1} onClick={() => set(n + 1)} className="ib">
          <I n="right" />
        </button>
      </div>
    );
  }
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
  function DealTable({ arr, field = 'a', val = false }) {
    const { open } = useApp();
    return arr.length ? (
      <div className="table">
        <div className="drow thead">
          <span>{val ? 'Dossier' : 'Organisation / Affaire'}</span>
          <span>{val ? 'Presse' : 'Entreprise'}</span>
          <span>{val ? 'Validation' : 'Étape'}</span>
          <span>{val ? 'Groupe(s)' : 'Montant'}</span>
          <span>{field === 'w' ? 'Gain' : field === 'l' ? 'Perte' : val ? 'Demande' : 'Création'}</span>
          <span />
        </div>
        {arr.map((d) => (
          <button key={d.id} className="drow" onClick={() => open({ d })}>
            <span className="identity">
              {<Avatar name={val ? d.company || proper(d) : proper(d)} />}
              <span>
                <b className="cut">{val ? d.company || proper(d) : proper(d)}</b>
                <small className="cut">
                  #{d.id} ·{' '}
                  {val
                    ? fr(d.country) || 'Pays inconnu'
                    : orgs[d.o]?.country ||
                      (!d.o ? 'À rattacher' : d.press?.model || d.t.replace(/\s*-\s*ID\d+$/i, ''))}
                </small>
              </span>
            </span>
            <span className="dbrand cut">{val ? d.press?.model || '—' : <B tag b={d.b} />}</span>
            <span className="dbadge">
              <Badge d={d} elig={val} />
            </span>
            <span className="amt">{val ? d.press?.units || '—' : money(d.v, d.c, 2)}</span>
            <span className="when">{date(d[field])}</span>
            <I n="right" z={15} />
          </button>
        ))}
      </div>
    ) : (
      <Empty />
    );
  }

  function linePath(xy) {
    return xy
      .map(([x, y], i) => {
        if (!i) return 'M' + x + ' ' + y;
        let [a, b] = xy[i - 1],
          h = (x - a) * 0.44;
        return 'C' + (a + h) + ' ' + b + ' ' + (x - h) + ' ' + y + ' ' + x + ' ' + y;
      })
      .join(' ');
  }
  function Spark({ vs, color }) {
    let m = Math.max(...vs, 1);
    const pts = vs.map((v, i) => [i * 8, 34 - (29 * v) / m]),
      path = linePath(pts);
    return (
      <svg className="spark" viewBox="-1 0 91 40" aria-hidden="true" style={{ color }}>
        <defs>
          <linearGradient id={'sq' + color.slice(1)} x2="0" y2="1">
            <stop stopColor={color} stopOpacity=".24" />
            <stop offset="1" stopColor={color} stopOpacity=".01" />
          </linearGradient>
        </defs>
        <path d={path + 'V40H0Z'} fill={'url(#sq' + color.slice(1) + ')'} />
        <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  function Ink() {
    return (
      <svg className="ink" viewBox="0 0 160 160" aria-hidden="true">
        {['#00d6ff', '#f22496', '#ffe14c'].map((col, k) => (
          <g
            key={k}
            style={{ mixBlendMode: 'screen' }}
            transform={'translate(' + k * 23 + ' ' + k * 7 + ') rotate(-24 100 90)'}
          >
            {Array.from({ length: 24 }, (_, j) =>
              Array.from({ length: 14 }, (_, i) => {
                let x = 54 + i * 7 + Math.sin(j * 0.22 + k * 0.7) * 22,
                  y = j * 7,
                  r = Math.max(0.15, 3.8 - Math.abs(5 - i) * 0.51) * Math.min(1, j / 13);
                return <circle key={j + '-' + i} cx={x} cy={y} r={r} fill={col} />;
              }),
            )}
          </g>
        ))}
      </svg>
    );
  }
  const months = (a, k = 'a', value = false) =>
    monthNames.map((m, i) => {
      let rows = a.filter((d) => +d[k]?.slice(5, 7) === i + 1);
      return value ? sum(rows) : rows.length;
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
  function Plot({ a, p, c, year }) {
    const { open } = useApp(),
      [mode, M] = useState(0),
      [pos, F] = useState(-1),
      ref = useRef(null),
      [width, W] = useState(600);
    useLayoutEffect(() => {
      const obs = new ResizeObserver(([e]) => W(Math.max(200, e.contentRect.width)));
      obs.observe(ref.current);
      return () => obs.disconnect();
    }, []);
    const build = (x) =>
      months(x.sold, 'w', true).map((v, i, l) => (mode ? l.slice(0, i + 1).reduce((a, b) => a + b, 0) : v));
    const now = build(a),
      old = build(p),
      max = Math.max(...now, ...old, 4),
      step = 10 ** Math.floor(Math.log10(max / 4)),
      hi = 4 * Math.ceil(max / 4 / step) * step;
    const sw = width < 390,
      lh = sw ? 38 : 50,
      r = width - 15,
      h = 185,
      bt = 204,
      X = (i) => lh + ((r - lh) * i) / 11,
      Y = (v) => bt - (v * h) / hi,
      curve = (xs) => linePath(xs.map((v, i) => [X(i), Y(v)])),
      current = curve(now);
    const at = (e) =>
      Math.min(
        11,
        Math.max(
          0,
          Math.round(((e.clientX - ref.current.getBoundingClientRect().left - lh) * 11) / (r - lh)),
        ),
      );
    const show = (i) =>
      open({
        collection: a.sold.filter((d) => (mode ? +d.w.slice(5, 7) <= i + 1 : +d.w.slice(5, 7) === i + 1)),
        field: 'w',
        title: (mode ? 'Cumul · ' : '') + monthNames[i] + ' ' + year + ' · ' + c,
        info: 'Affaires gagnées sur la période.',
      });
    return (
      <section className="panel plot">
        <BoxTitle extra={<ViewSwitch labels={['Mensuel', 'Cumul']} active={mode} onChange={M} />}>
          Ventes gagnées
        </BoxTitle>
        <div className="legend">
          <i />
          {year}
          {year !== '2019' && (
            <>
              <i />
              {year - 1}
            </>
          )}
          <small>en {c}</small>
        </div>
        <div
          className="graph"
          ref={ref}
          onPointerMove={(e) => F(at(e))}
          onPointerLeave={() => F(-1)}
          onClick={(e) => show(at(e))}
        >
          <svg
            width="100%"
            height="242"
            viewBox={'0 0 ' + width + ' 242'}
            aria-label="Montant des affaires gagnées par mois"
            role="img"
          >
            <defs>
              <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#4062ff" stopOpacity=".25" />
                <stop offset="1" stopColor="#456eff" stopOpacity=".015" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((i) => {
              let v = (hi * i) / 4,
                y = Y(v);
              return (
                <g key={i}>
                  <line x1={lh} x2={r} y1={y} y2={y} stroke="#e1e4ec" strokeDasharray={i ? '3 4' : ''} />
                  <text x={lh - 10} y={y + 4} textAnchor="end">
                    {v >= 1000 ? fmt(v / 1000, 1) + 'k' : fmt(v)}
                  </text>
                </g>
              );
            })}
            <g key={year + c + mode} className="trace">
              <path d={current + ' L' + r + ' ' + bt + ' H' + lh + 'Z'} fill="url(#wash)" />
              {year !== '2019' && (
                <path
                  d={curve(old)}
                  fill="none"
                  stroke="#b6bfce"
                  strokeWidth="2"
                  strokeDasharray="5 6"
                  strokeLinecap="round"
                />
              )}
              <path d={current} fill="none" stroke="#305bfa" strokeWidth="3" strokeLinecap="round" />
              {now.map((v, i) => (
                <g key={i}>
                  {
                    <text x={X(i)} y="231" textAnchor="middle">
                      {sw ? monthNames[i].slice(0, 1) : monthNames[i]}
                    </text>
                  }
                  {pos === i && (
                    <line x1={X(i)} x2={X(i)} y1="13" y2={bt} stroke="#8195f2" strokeDasharray="4 4" />
                  )}
                  <circle
                    cx={X(i)}
                    cy={Y(v)}
                    r={pos === i ? 6 : i === 11 ? 4 : 3}
                    stroke={i === 11 || pos === i ? 'white' : '#305bfa'}
                    strokeWidth="2"
                    fill={i === 11 || pos === i ? '#305bfa' : 'white'}
                  />
                </g>
              ))}
            </g>
          </svg>
          {now.map((v, i) => (
            <button
              className="point"
              key={i}
              style={{ left: X(i), top: Y(v) }}
              onFocus={() => F(i)}
              onBlur={() => F(-1)}
              onClick={(e) => {
                e.stopPropagation();
                show(i);
              }}
              aria-label={monthNames[i] + ' ' + year + ' · ' + money(v, c, 2)}
            />
          ))}
          {pos >= 0 && (
            <div
              className="tip"
              style={{
                left: Math.max(1, Math.min(width - 155, X(pos) - 72)),
                top: Y(now[pos]) < 105 ? 110 : 3,
              }}
            >
              <b>
                {monthNames[pos]} {year}
              </b>
              <span>{money(now[pos], c, 2)}</span>
              {year !== '2019' && (
                <small>
                  {year - 1} · {money(old[pos], c)}
                </small>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }
  function Overprint() {
    return (
      <div className="over">
        <div className="target t1" />
        <div className="target t2" />
        <div className="disc cyan" />
        <div className="disc mag" />
        <div className="overtext">
          <div>
            <b>{orgFor('R').length}</b>Rutherford
          </div>
          <strong>{shared.length}</strong>
          <div>
            <b>{orgFor('V').length}</b>VEORIA
          </div>
        </div>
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

  function Head({ sub, actions }) {
    const { page } = useApp();
    return (
      <div className="heading">
        <div>
          <h1>{titles[page]}</h1>
          {sub && <p>{sub}</p>}
        </div>
        {actions}
      </div>
    );
  }
  function OrgView({ common }) {
    const { open, b } = useApp(),
      [q, Q] = useState(''),
      [page, P] = useState(0),
      [cc, K] = useState(''),
      base = common ? shared : orgFor(b);
    let list = base
      .filter((o) => hit(o.key, q) && (!cc || o.country === cc))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    let countries = [...new Set(base.map((o) => o.country).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'fr'),
    );
    const show = (o) => open({ o, all: common });
    return (
      <>
        <Head
          sub={
            common
              ? 'Même identifiant Pipedrive dans les deux entreprises, sur tout l’historique.'
              : brands[b] + ' · Organisations rattachées à au moins une affaire.'
          }
        />
        {common && (
          <div className="banner panel">
            <Overprint />
            <div>
              <h2>Une fiche, deux historiques commerciaux</h2>
              <p>
                Les montants, les produits et les étapes restent rattachés à chaque entreprise. Certaines
                organisations sont des intermédiaires. Le client final peut varier d’une affaire à l’autre.
              </p>
            </div>
          </div>
        )}
        <div className="filters">
          <Field
            q={q}
            set={(v) => {
              Q(v);
              P(0);
            }}
            hint="Nom, ville, pays ou identifiant…"
          />
          <Select
            v={cc}
            set={(v) => {
              K(v);
              P(0);
            }}
            label="Pays"
            items={[['', 'Tous pays'], ...countries.map((c) => [c, c])]}
          />
          <strong>
            {fmt(list.length)} {list.length === 1 ? 'fiche' : 'fiches'}
          </strong>
        </div>
        <div className={dual ? 'panel orglist' : 'panel orglist singleScope'}>
          <div className="orow thead">
            <span>Organisation</span>
            <span>Pays</span>
            {scopes.map((k) => (
              <span key={k}>{brands[k]}</span>
            ))}
            <span>Dernière création</span>
            <span />
          </div>
          {list.slice(page * 20, page * 20 + 20).map((o) => (
            <button key={o.id} className="orow" onClick={() => show(o)}>
              <span className="identity">
                <Avatar name={o.name} />
                <span>
                  <b className="cut">{o.name}</b>
                  <small>
                    #{o.id}
                    {o.common ? ' · En commun' : ''}
                  </small>
                </span>
              </span>
              <span className="ocountry">{o.country || '—'}</span>
              {scopes.map((k) => {
                let n = o.deals.filter((d) => d.b === k).length;
                return (
                  <span key={k} className="orgbrand">
                    {n ? (
                      <>
                        <B b={k} />
                        {n} {n === 1 ? 'affaire' : 'affaires'}
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                );
              })}
              <span className="when">{date(o.deals[0].a)}</span>
              <I n="right" z={16} />
            </button>
          ))}
          {!list.length && <Empty />}
          <Pager total={list.length} n={page} set={P} />
        </div>
      </>
    );
  }
  function Lane({ g, arr, i }) {
    const { open, b } = useApp(),
      useAllLanes = b === 'A',
      [limit, L] = useState(8);
    return (
      <section className="lane" style={{ '--lane': 'var(--ecg-' + inkOrder[i % 7] + ')' }}>
        <div className="lanehead">
          <b>
            {useAllLanes ? (g >= 15 ? 'V · ' : 'R · ') : ''}
            {stages[g]}
          </b>
          <span>{arr.length}</span>
        </div>
        <small>{totals(arr)}</small>
        {arr.slice(0, limit).map((d) => (
          <button className="dealchip panel" key={d.id} onClick={() => open({ d })}>
            <div className="line">
              <B b={d.b} tag />
              <small>#{d.id}</small>
            </div>
            <b>{proper(d)}</b>
            <small className="cut">{d.press?.model || d.t}</small>
            <div className="line">
              <strong>{money(d.v, d.c, 2)}</strong>
              <small>{date(d.a)}</small>
            </div>
          </button>
        ))}
        {!arr.length && <div className="laneempty">Aucune affaire</div>}
        {limit < arr.length && (
          <button className="more" onClick={() => L(limit + 12)}>
            Afficher la suite · {arr.length - limit}
          </button>
        )}
      </section>
    );
  }
  function Board({ audit }) {
    const { b, open } = useApp(),
      [q, Q] = useState(''),
      [y, Y] = useState(''),
      [s, S] = useState(audit ? '' : 'open'),
      [mode, M] = useState(audit ? 1 : 0),
      [page, P] = useState(0),
      [stage, G] = useState('');
    const source = dataFor(b).filter((d) => !audit || !d.o),
      keys = b === 'V' ? [15, 16, 17, 18, 19, 20] : [1, 2, 4, 5, 6, 13, 14];
    let arr = source.filter(
      (d) => (!s || d.s === s) && d.a.startsWith(y) && (!stage || d.g == stage) && hit(d.key, q),
    );
    let board = !mode && !audit && s === 'open';
    const steps = b === 'A' ? [...keys, 15, 16, 17, 18, 19, 20] : keys;
    const change = (f) => (v) => {
      P(0);
      f(v);
    };
    const lanes = useRef(null);
    return (
      <>
        <Head
          sub={
            audit
              ? 'Affaires sans identifiant d’organisation dans Pipedrive. Aucun rattachement automatique.'
              : brands[b] + ' · Filtre par année de création.'
          }
          actions={
            !audit &&
            s === 'open' && <ViewSwitch labels={['Tableau', 'Liste']} active={mode} onChange={change(M)} />
          }
        />
        <div className="filters">
          <Field q={q} set={change(Q)} hint="Affaire, client, référence…" />
          <Year v={y} set={change(Y)} all />
          <Select
            label="Statut"
            v={s}
            set={change(S)}
            items={[
              ['open', 'Ouvertes'],
              ['won', 'Gagnées'],
              ['lost', 'Perdues'],
              ['', 'Tous statuts'],
            ]}
          />
          <Select
            label="Étape"
            v={stage}
            set={change(G)}
            items={[
              ['', 'Toutes les étapes'],
              ...steps.map((k) => [k, (b === 'A' ? (k >= 15 ? 'V · ' : 'R · ') : '') + stages[k]]),
            ]}
          />
        </div>
        <div className="line boardtitle">
          <strong>{fmt(arr.length)} affaires</strong>
          {board && (
            <div className="tools">
              <button
                className="ib"
                aria-label="Étapes précédentes"
                onClick={() => lanes.current.scrollBy({ left: -562, behavior: 'smooth' })}
              >
                <I n="back" />
              </button>
              <button
                className="ib"
                aria-label="Étapes suivantes"
                onClick={() => lanes.current.scrollBy({ left: 562, behavior: 'smooth' })}
              >
                <I n="right" />
              </button>
            </div>
          )}
        </div>
        {board ? (
          <div className="lanes" ref={lanes} key={stage}>
            {steps
              .filter((k) => !stage || k == stage)
              .map((g, i) => (
                <Lane key={g} g={g} i={steps.indexOf(g)} arr={arr.filter((d) => d.g === g)} />
              ))}
          </div>
        ) : (
          <section className="panel">
            <DealTable arr={arr.slice(page * 20, page * 20 + 20)} />
            <Pager n={page} set={P} total={arr.length} />
          </section>
        )}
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
  function Pairs({ items }) {
    return (
      <dl>
        {items
          .filter(([l, v]) => v != null && v !== '')
          .map(([l, v]) => (
            <div key={l}>
              <dt>{l}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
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
    const item = stack.at(-1),
      ref = useRef(null);
    useLayoutEffect(() => {
      const dialog = ref.current;
      dialog.showModal();
      document.body.classList.add('locked');
      return () => {
        dialog.close();
        document.body.classList.remove('locked');
      };
    }, []);
    useLayoutEffect(() => {
      ref.current.scrollTop = 0;
      const el = ref.current.querySelector('.find input') || ref.current.querySelector('button');
      el?.focus({ preventScroll: true });
    }, [item]);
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
      <dialog
        ref={ref}
        aria-label={label}
        className={item.collection ? 'wide' : ''}
        onCancel={(e) => {
          e.preventDefault();
          back();
        }}
        onClick={(e) => {
          if (e.target === ref.current && e.clientX < ref.current.getBoundingClientRect().left) close();
        }}
      >
        <div className="sheetbar">
          {stack.length > 1 && (
            <button className="ib" aria-label="Retour" onClick={back}>
              <I n="back" />
            </button>
          )}
          <b className="cut">{label}</b>
          <button aria-label="Fermer" className="ib" onClick={close}>
            <I n="x" />
          </button>
        </div>
        <div key={stack.length}>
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
        </div>
      </dialog>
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
    const nav = (k) => (
      <button
        key={k}
        className={'navitem ' + (k === page ? 'active' : '')}
        aria-current={k === page ? 'page' : undefined}
        onClick={() => go(k)}
      >
        <I n={k} />
        {titles[k]}
        {k === 'shared' && <small>{shared.length}</small>}
      </button>
    );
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
        {menu && <button className="veil" aria-label="Fermer la navigation" onClick={() => H(false)} />}
        <aside className={menu ? 'visible' : ''}>
          <div className="logo">
            <img src={logo} alt="Rutherford.fr" />
            <span>CRM</span>
            <button aria-label="Fermer le menu" className="ib mobile" onClick={() => H(false)}>
              <I n="x" />
            </button>
          </div>
          <div className="chooser">
            <button className="scope" aria-expanded={switcher} onClick={() => T(!switcher)}>
              <B b={b} />
              <span>
                <small>Entreprise</small>
                <b className="cut">{b === 'A' ? 'Rutherford + VEORIA' : brands[b]}</b>
              </span>
              <I n="swap" z={16} />
            </button>
            {switcher && (
              <>
                <button className="hidepop" aria-label="Fermer le sélecteur" onClick={() => T(false)} />
                <div className="pop">
                  {options.map((k) => (
                    <button key={k} onClick={() => brand(k)}>
                      <B tag b={k} />
                      {k === b && <I n="check" z={16} />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <nav>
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
          </nav>
          <div className="asidefoot">
            <button onClick={() => open({ infoPage: true })}>
              <span className="pd">p</span>
              <span>
                <b>Pipedrive · 30 min</b>
                <small>{stamp}</small>
              </span>
              <I n="info" z={16} />
            </button>
            <div className="inks">
              {[...inkOrder].map((x) => (
                <i key={x} style={{ background: 'var(--ecg-' + x + ')' }} />
              ))}
            </div>
          </div>
        </aside>
        <div className="workspace">
          <header>
            <button aria-label="Ouvrir le menu" className="ib mobile" onClick={() => H(true)}>
              <I n="menu" />
            </button>
            <button
              className="mbrand mobile"
              onClick={() => {
                T(true);
                H(true);
              }}
            >
              <B tag b={b} />
              <I n="down" z={13} />
            </button>
            <button className="lookup" aria-label="Rechercher" onClick={() => open({ search: true })}>
              <I n="search" z={19} />
              <span>Rechercher une organisation, une affaire…</span>
              <kbd>⌘ K</kbd>
            </button>
            <button
              className="private"
              aria-label="Source et actualisation"
              onClick={() => open({ infoPage: true })}
            >
              <I n="lock" z={15} />
              <span>Accès privé</span>
            </button>
            <a className="user" href="/admin">
              <I n="back" z={15} />
              Admin
            </a>
          </header>
          <div key={page + b} className="canvas">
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
              <TeamPermissions dirtyRef={draftDirty} />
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
          </div>
        </div>
        {stack.length > 0 && <Sheet stack={stack} close={close} back={back} />}
      </ctx.Provider>
    );
  }
  root.render(<App />);
}
