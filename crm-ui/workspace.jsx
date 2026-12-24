import { createContext, useContext, useRef, useState, useLayoutEffect } from 'react';
import { ViewSwitch } from '../components/reseller-print';
import { inkOrder } from '../lib/reseller-activity';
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
  academy: 'Academy',
  ideas: 'Boîte à idées',
  home: 'Vue d’ensemble',
  pipeline: 'Pipeline',
  org: 'Organisations',
  contacts: 'Contacts',
  orders: 'Commandes',
  support: 'Support',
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
  academy: 'M2 9l10-5 10 5-10 5L2 9Zm4 2v6q6 4 12 0v-6m4-2v7',
  ideas: 'M9 18h6M10 21h4M9 15c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8ZM9 8a3 3 0 0 1 3-3',
  orders: 'M6 3H4v18h16V3h-2M9 2h6v4H9zM8 11h8M8 16h6',
  support: 'M3 15v-3a9 9 0 0 1 18 0v5q0 4-5 4h-3M3 12h4v6H5a2 2 0 0 1-2-2ZM21 12h-4v6h4',
  chat: 'M4 4h16v13H9l-5 4zM8 9h8M8 13h5',
  permissions: 'M12 3 3 6v5c0 5 4 8 9 10 5-2 9-5 9-10V6ZM8 12l3 3 5-6',
  traces:
    'M8 5h12l-3-3m3 3-3 3M16 19H4l3 3m-3-3 3-3M5 8a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM19 22a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z',
  day: 'M6 3v4M18 3v4M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 15l3 3 5-5',
  resellers: 'M3 11v9h18v-9M9 20v-6h6v6M2 8l2-5h16l2 5c0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0Z',
  sales: 'M3 3v18h18M7 17v-6m5 6V7m5 10V4',
  networks: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  campaigns: 'M3 9h5l11-5v16l-11-5H3zM8 9v6M5 15l2 6h4l-2-6M22 10v4',
  marketing:
    'M9 10l7-4M9 14l7 4M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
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
  eye: 'M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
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
      {elig ? qual[d.elig] : d.s === 'open' ? stages[d.g] || status.open : status[d.s]}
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
            })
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
function Plot({ a, p, c, year, countLabel, onPoint }) {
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
    months(x.sold, 'w', !countLabel).map((v, i, l) =>
      mode ? l.slice(0, i + 1).reduce((a, b) => a + b, 0) : v
    );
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
      Math.max(0, Math.round(((e.clientX - ref.current.getBoundingClientRect().left - lh) * 11) / (r - lh)))
    );
  const display = (v, digits = 0) => (countLabel ? fmt(v) : money(v, c, digits));
  const show = (i) =>
    onPoint
      ? onPoint(i, Boolean(mode))
      : open({
          collection: a.sold.filter((d) => (mode ? +d.w.slice(5, 7) <= i + 1 : +d.w.slice(5, 7) === i + 1)),
          field: 'w',
          kind: 'd',
          title: (mode ? 'Cumul · ' : '') + monthNames[i] + ' ' + year + ' · ' + (countLabel || c),
          info: 'Affaires gagnées sur la période.',
        });
  return (
    <section className="panel plot">
      <BoxTitle extra={<ViewSwitch labels={['Mensuel', 'Cumul']} active={mode} onChange={M} />}>
        {countLabel || 'Ventes gagnées'}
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
        {!countLabel && <small>en {c}</small>}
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
          aria-label={countLabel ? countLabel + ' par mois' : 'Montant des affaires gagnées par mois'}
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
            aria-label={monthNames[i] + ' ' + year + ' · ' + display(v, 2)}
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
            <span>{display(now[pos], 2)}</span>
            {year !== '2019' && (
              <small>
                {year - 1} · {display(old[pos])}
              </small>
            )}
          </div>
        )}
      </div>
    </section>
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
function SheetFrame({ stack, close, back, label, children }) {
  const { previewBanner } = useApp();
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
      {previewBanner}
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
      <div key={stack.length}>{children}</div>
    </dialog>
  );
}

function CrmFrame({
  menu,
  H,
  switcher,
  T,
  options,
  navigation,
  sideFooter,
  children,
  sharedCount,
  searchHint = 'Rechercher une organisation, une affaire…',
  infoLabel = 'Source et actualisation',
  accountHref,
  accountLabel,
  keepCompany = false,
}) {
  const { page, b, brand, open, go } = useApp();
  const nav = (k) => (
    <button
      key={k}
      className={'navitem ' + (k === page ? 'active' : '')}
      aria-current={k === page ? 'page' : undefined}
      onClick={() => go(k)}
    >
      <I n={k} />
      {titles[k]}
      {k === 'shared' && sharedCount != null && <small>{sharedCount}</small>}
    </button>
  );
  return (
    <>
      {menu && <button className="veil" aria-label="Fermer la navigation" onClick={() => H(false)} />}
      <aside className={menu ? 'visible' : ''}>
        <div className="logo">
          <img src="/images/rutherford-logo-black.png" alt="Rutherford.fr" />
          <span>CRM</span>
          <button aria-label="Fermer le menu" className="ib mobile" onClick={() => H(false)}>
            <I n="x" />
          </button>
        </div>
        <div className="chooser">
          <button
            className="scope"
            aria-expanded={switcher}
            disabled={options.length === 1}
            onClick={() => T(!switcher)}
          >
            <B b={b} />
            <span>
              <small>Entreprise</small>
              <b className="cut">{b === 'A' ? 'Rutherford + VEORIA' : brands[b]}</b>
            </span>
            {options.length > 1 && <I n="swap" z={16} />}
          </button>
          {switcher && options.length > 1 && (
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
        <nav>{navigation(nav)}</nav>
        <div className="asidefoot">
          {sideFooter}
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
              T(options.length > 1);
              H(true);
            }}
          >
            <B tag b={b} />
            <I n="down" z={13} />
          </button>
          <button className="lookup" aria-label="Rechercher" onClick={() => open({ search: true })}>
            <I n="search" z={19} />
            <span>{searchHint}</span>
            <kbd>⌘ K</kbd>
          </button>
          <button className="private" aria-label={infoLabel} onClick={() => open({ infoPage: true })}>
            <I n="lock" z={15} />
            <span>Accès privé</span>
          </button>
          <a className="user" href={accountHref} aria-disabled={!accountHref || undefined}>
            <I n="back" z={15} />
            {accountLabel}
          </a>
        </header>
        <div key={keepCompany ? b : page + b} className="canvas">
          {children}
        </div>
      </div>
    </>
  );
}

// Both entry points render the same pipeline and directory. Staff views only
// receive the selected company's permitted fields from the dedicated web API.
function createViews({
  scopes,
  orgs,
  dataFor,
  orgFor,
  shared = [],
  orgCounts,
  current,
  proper,
  totals,
  restricted = false,
}) {
  const dual = scopes.length === 2;
  const yrs = Array.from({ length: Math.max(1, current - 2018) }, (_, i) => [
    String(current - i),
    String(current - i),
  ]);
  function Year({ v, set, all = false }) {
    return (
      <Select n="cal" label="Année" v={v} set={set} items={all ? [['', 'Toutes les années'], ...yrs] : yrs} />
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
          <span>{val ? 'Groupe(s)' : restricted ? 'Pays' : 'Montant'}</span>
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
                    : restricted
                      ? status[d.s]
                      : fr(d.country) || orgs[d.o]?.country ||
                        (!d.o ? 'À rattacher' : d.press?.model || d.t.replace(/\s*-\s*ID\d+$/i, ''))}
                </small>
              </span>
            </span>
            <span className="dbrand cut">{val ? d.press?.model || '—' : <B tag b={d.b} />}</span>
            <span className="dbadge">
              <Badge d={d} elig={val} />
            </span>
            <span className="amt">
              {val ? d.press?.units || '—' : restricted ? d.country || '—' : money(d.v, d.c, 2)}
            </span>
            <span className="when">{date(d[field])}</span>
            <I n="right" z={15} />
          </button>
        ))}
      </div>
    ) : (
      <Empty />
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
            <b>{orgCounts?.R ?? orgFor('R').length}</b>Rutherford
          </div>
          <strong>{shared.length}</strong>
          <div>
            <b>{orgCounts?.V ?? orgFor('V').length}</b>VEORIA
          </div>
        </div>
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
      a.localeCompare(b, 'fr')
    );
    const show = (o) => open({ o, all: common });
    return (
      <>
        <Head
          sub={
            common
              ? 'Même identifiant Pipedrive dans les deux entreprises, sur tout l’historique.'
              : restricted
                ? brands[b] + ' · Organisations des dossiers accessibles.'
                : brands[b] + ' · Organisations rattachées à au moins une affaire.'
          }
        />
        {common && (
          <div className="banner panel">
            <Overprint />
            <div>
              <h2>Une fiche, deux historiques commerciaux</h2>
              <p>{restricted
                ? 'Les fiches affichent les dossiers de ' + brands[b] + '. Change de société pour consulter l’autre historique.'
                : 'Les montants, les produits et les étapes restent rattachés à chaque entreprise. Certaines organisations sont des intermédiaires. Le client final peut varier d’une affaire à l’autre.'}</p>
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
            hint={restricted ? 'Nom, pays ou identifiant…' : 'Nom, ville, pays ou identifiant…'}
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
            <span>{restricted ? 'Dernière activité' : 'Dernière création'}</span>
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
                if (restricted && !n) {
                  const count = o.orders.length || o.contacts.length;
                  return (
                    <span key={k} className="orgbrand">
                      <B b={k} />
                      {count} {o.orders.length ? 'commande' : 'contact'}
                      {count > 1 ? 's' : ''}
                    </span>
                  );
                }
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
              <span className="when">{date(restricted ? o.last : o.deals[0].a)}</span>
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
            {stages[g] || 'Étape à préciser'}
          </b>
          <span>{arr.length}</span>
        </div>
        <small>{restricted ? brands[b] : totals(arr)}</small>
        {arr.slice(0, limit).map((d) => (
          <button className="dealchip panel" key={d.id} onClick={() => open({ d })}>
            <div className="line">
              <B b={d.b} tag />
              <small>#{d.id}</small>
            </div>
            <b>{proper(d)}</b>
            <small className="cut">
              {restricted ? d.country || 'Pays non renseigné' : d.press?.model || d.t}
            </small>
            <div className="line">
              {restricted ? <small>{status[d.s]}</small> : <strong>{money(d.v, d.c, 2)}</strong>}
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
      (d) => (!s || d.s === s) && d.a.startsWith(y) && (!stage || d.g == stage) && hit(d.key, q)
    );
    let board = !mode && !audit && s === 'open';
    const steps = b === 'A' ? [...keys, 15, 16, 17, 18, 19, 20] : keys;
    for (const deal of source) if (!steps.includes(deal.g)) steps.push(deal.g);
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
              ...steps.map((k) => [
                k,
                (b === 'A' ? (k >= 15 ? 'V · ' : 'R · ') : '') + (stages[k] || 'Étape à préciser'),
              ]),
            ]}
          />
        </div>
        <div className="line boardtitle">
          <strong>
            {fmt(arr.length)} {arr.length === 1 ? 'affaire' : 'affaires'}
          </strong>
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

  return { Year, DealTable, Board, OrgView, Overprint };
}
export {
  ctx,
  useApp,
  brands,
  stages,
  status,
  qual,
  titles,
  I,
  fmt,
  money,
  sum,
  monthNames,
  date,
  norm,
  hit,
  fr,
  newest,
  Avatar,
  B,
  Select,
  Empty,
  Badge,
  BoxTitle,
  Field,
  Pager,
  Spark,
  Ink,
  months,
  Plot,
  Head,
  Pairs,
  SheetFrame,
  CrmFrame,
  createViews,
};
