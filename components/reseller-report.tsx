'use client';

import { useState } from 'react';
import { Icon, InkArt, ViewSwitch } from './reseller-print';
import { PressSketch, PressDetail } from './reseller-press';
import {
  Clients,
  crmLabels,
  OrderHint,
  SalesStage,
  stepNames,
  useFiles,
  type CrmData,
} from './reseller-clients';
import {
  annual,
  inkOrder,
  canFollow,
  clientKey,
  clientBook,
  matchesActivity,
  describePress,
  type Directory,
  type Activity,
} from '@/lib/reseller-activity';
import type { Locale } from '@/lib/site-locales';
import './reseller-report.css';

const labels = {
  fr: [
    'Bilan annuel',
    'Validation console',
    'Commandes',
    'Tickets de support',
    'Conversion',
    'avec commande',
    'affaires gagnées',
    'Activité mensuelle',
    'Validations',
    'À suivre',
    'Commande reçue',
    'Non éligible',
    'En revue',
    'Éligible',
    'Client, presse, série, référence…',
    'Aucun résultat',
    'Détail',
    'Suivi commercial',
    'Bilan',
    'Retour',
    'Dossier',
    'Ouvert le',
    'Date de commande',
    'Sans validation associée',
    'Toutes les validations',
    'Source',
    'Dossiers attribués uniquement',
    'Indisponible',
    'Données au',
    'À confirmer',
    'Nouvelle validation',
  ],
  en: [
    'Annual report',
    'Console validation',
    'Orders',
    'Support tickets',
    'Conversion',
    'with an order',
    'won deals',
    'Monthly activity',
    'Validations',
    'Follow up',
    'Order received',
    'Not eligible',
    'In review',
    'Eligible',
    'Customer, press or reference',
    'No results',
    'Details',
    'Sales follow-up',
    'Overview',
    'Back',
    'Case',
    'Opened on',
    'Order date',
    'No linked validation',
    'All validations',
    'Source',
    'Assigned cases only',
    'Unavailable',
    'Data as of',
    'To confirm',
    'New validation',
  ],
  de: [
    'Jahresbilanz',
    'Konsolenvalidierung',
    'Bestellungen',
    'Supporttickets',
    'Abschlussquote',
    'mit Bestellung',
    'gewonnene Deals',
    'Monatliche Aktivität',
    'Validierungen',
    'Nachfassen',
    'Bestellt',
    'Nicht geeignet',
    'In Prüfung',
    'Geeignet',
    'Kunde, Maschine oder Referenz',
    'Keine Ergebnisse',
    'Details',
    'Vertrieb',
    'Übersicht',
    'Zurück',
    'Vorgang',
    'Eröffnet am',
    'Bestelldatum',
    'Ohne Validierung',
    'Alle Validierungen',
    'Quelle',
    'Nur zugeordnete Vorgänge',
    'Nicht verfügbar',
    'Stand',
    'Zu bestätigen',
    'Neue Validierung',
  ],
  it: [
    'Bilancio annuale',
    'Validazione console',
    'Ordini',
    'Ticket di supporto',
    'Conversione',
    'con ordine',
    'trattative vinte',
    'Attività mensile',
    'Validazioni',
    'Da seguire',
    'Ordine ricevuto',
    'Non idonea',
    'In esame',
    'Idonea',
    'Cliente, macchina o riferimento',
    'Nessun risultato',
    'Dettagli',
    'Attività commerciale',
    'Riepilogo',
    'Indietro',
    'Pratica',
    'Aperta il',
    'Data ordine',
    'Senza validazione',
    'Tutte le validazioni',
    'Origine',
    'Solo pratiche assegnate',
    'Non disponibile',
    'Dati al',
    'Da confermare',
    'Nuova validazione',
  ],
  es: [
    'Balance anual',
    'Validación de consola',
    'Pedidos',
    'Tickets de soporte',
    'Conversión',
    'con pedido',
    'tratos ganados',
    'Actividad mensual',
    'Validaciones',
    'Seguimiento',
    'Pedido recibido',
    'No apta',
    'En revisión',
    'Apta',
    'Cliente, prensa o referencia',
    'Sin resultados',
    'Detalles',
    'Seguimiento comercial',
    'Resumen',
    'Volver',
    'Caso',
    'Fecha de apertura',
    'Fecha del pedido',
    'Sin validación asociada',
    'Todas las validaciones',
    'Origen',
    'Solo casos asignados',
    'No disponible',
    'Datos del',
    'Por confirmar',
    'Nueva validación',
  ],
  pt: [
    'Balanço anual',
    'Validação da consola',
    'Encomendas',
    'Pedidos de suporte',
    'Conversão',
    'com encomenda',
    'negócios ganhos',
    'Atividade mensal',
    'Validações',
    'A acompanhar',
    'Encomenda recebida',
    'Não elegível',
    'Em análise',
    'Elegível',
    'Cliente, máquina ou referência',
    'Sem resultados',
    'Detalhes',
    'Acompanhamento comercial',
    'Resumo',
    'Voltar',
    'Caso',
    'Abertura',
    'Data da encomenda',
    'Sem validação',
    'Todas as validações',
    'Origem',
    'Apenas casos atribuídos',
    'Indisponível',
    'Dados de',
    'A confirmar',
    'Nova validação',
  ],
};
const date = (d: string, locale: Locale) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
type Tab = 'cv' | 'orders' | 'tickets' | 'converted';
const tabKeys: Tab[] = ['cv', 'orders', 'tickets', 'converted'];
export type ReportData = { rows: Activity[]; asOf: string; name: string; crm?: CrmData };
export function ResellerReport({
  data,
  locale,
  initialBoard = false,
  initialClients = false,
  initialFocus = '',
  initialRef,
  directory = [],
}: {
  data: ReportData;
  locale: Locale;
  initialBoard?: boolean;
  initialClients?: boolean;
  initialFocus?: string;
  initialRef?: number;
  directory?: Directory;
}) {
  const { rows, asOf, name } = data;
  const [
    title,
    cv,
    orders,
    support,
    conversion,
    withOrder,
    deals,
    monthly,
    validations,
    follow,
    ordered,
    rejected,
    review,
    eligible,
    placeholder,
    empty,
    details,
    sales,
    overview,
    back,
    caseLabel,
    opened,
    orderDate,
    unlinked,
    all,
    source,
    scope,
    ,
    asOfLabel,
    unknown,
  ] = labels[locale];
  const dealCount = (n: number) =>
    n +
    ' ' +
    (n === 1
      ? {
          fr: 'affaire gagnée',
          en: 'won deal',
          de: 'gewonnener Deal',
          it: 'trattativa vinta',
          es: 'trato ganado',
          pt: 'negócio ganho',
        }[locale]
      : deals);
  const latest = Number(asOf.slice(0, 4));
  const initialRow = initialRef ? rows.find((r) => r.ref === initialRef) : undefined;
  const [year, setYear] = useState(initialRow?.validated ? Number(initialRow.validated.slice(0, 4)) : latest);
  const [view, setView] = useState(initialClients || (!rows.length && data.crm) ? 2 : initialBoard ? 1 : 0);
  const board = view === 1;
  const [focus, setFocus] = useState(initialFocus);
  const [stage, setStage] = useState<number | null>(null);
  const crm = useFiles(data.crm, name);
  const book = clientBook(rows, crm.files, directory);
  const clientText = crmLabels[locale];
  const [tab, setTab] = useState<Tab>('cv');
  const [query, setQuery] = useState('');
  const [month, setMonth] = useState<number | null>(null);
  const [selected, setSelected] = useState<Activity[] | null>(initialRow ? [initialRow] : null);
  const report = annual(rows, year);
  const { rate } = report;
  const one = (r: Activity) => [r];
  const groups = {
    cv: report.validations.map(one),
    orders: report.orders,
    tickets: report.tickets.map(one),
    converted: report.converted.map(one),
  };
  const dates = (g: Activity[], key: Tab) =>
    key === 'orders' ? g.map((r) => r.won!).sort()[0] : key === 'tickets' ? g[0].ticket! : g[0].validated!;
  const monthOf = (g: Activity[], key: Tab) => Number(dates(g, key).slice(5, 7)) - 1;
  const months = Array.from({ length: 12 }, (_, i) =>
    new Date(year, i, 1).toLocaleDateString(locale, { month: 'short' })
  );
  const stats = [
    report.validations.length,
    report.orders.length,
    report.tickets.length,
    rate === null ? '—' : rate + ' %',
  ];
  const names = [validations, orders, support, conversion];
  const buckets = months.map((_, i) =>
    tabKeys.slice(0, 3).map((k) => groups[k].filter((g) => monthOf(g, k) === i).length)
  );
  const max = Math.max(2, ...buckets.flat());
  const count = report.converted.length + ' / ' + report.validations.length;
  const changeTab = (key: Tab) => {
    setTab(key);
    setView(0);
    setStage(null);
    setSelected(null);
    setMonth(null);
    setQuery('');
  };
  const match = (r: Activity) => matchesActivity(r, query);
  const state = (r: Activity) =>
    r.won
      ? ordered
      : r.eligibility === 'rejected'
        ? rejected
        : r.eligibility === 'eligible'
          ? eligible
          : review;
  const clientsByKey = new Map(book.map((c) => [c.key, c.file]));
  const related = new Map(book.flatMap((c) => Array.from(c.related)));
  const clientFor = (r: Activity) => clientsByKey.get(clientKey(r));
  const closed = (r: Activity) => canFollow(r) && !!r.ref && clientFor(r)?.stages[r.ref] === 'closed';
  const archived = report.validations.filter(closed);
  const columns = [
    { label: follow, items: report.validations.filter((r) => canFollow(r) && !closed(r)) },
    { label: ordered, items: report.converted },
    { label: rejected, items: report.validations.filter((r) => !r.won && r.eligibility === 'rejected') },
  ];
  if (archived.length) columns.push({ label: stepNames[locale][4], items: archived });
  const visible = groups[tab]
    .filter(
      (g) =>
        g.some(match) &&
        (month === null || monthOf(g, tab) === month) &&
        (stage === null || columns[stage]?.items.includes(g[0]))
    )
    .sort((a, b) => dates(b, tab).localeCompare(dates(a, tab)));
  const status = (r: Activity) =>
    closed(r) ? (
      <span className="rr-badge rejected">{stepNames[locale][4]}</span>
    ) : (
      <span className={'rr-badge ' + (r.won ? 'won' : r.eligibility || '')}>{state(r)}</span>
    );
  const pick = (g: Activity[]) => setSelected(g);
  return (
    <section className="rr" aria-label={title}>
      <div className="rr-head">
        <div>
          <small>
            {name} · {view === 2 ? latest - 2 + ' – ' + latest : year}
          </small>
          <h2 key={view}>
            {[title, sales, clientText[0]][view]}
            <span aria-hidden="true" className="rr-inks">
              {(locale === 'fr'
                ? ['Noir', 'Cyan', 'Magenta', 'Jaune', 'Orange', 'Vert', 'Violet']
                : ['Black', 'Cyan', 'Magenta', 'Yellow', 'Orange', 'Green', 'Violet']
              ).map((color, index) => (
                <i
                  key={color}
                  data-ink={inkOrder[index] + ' · ' + color}
                  style={{
                    animationDelay: index * 38 + 'ms',
                    background: 'var(--ecg-' + inkOrder[index] + ')',
                  }}
                />
              ))}
            </span>
          </h2>
        </div>
        <div className="rr-controls">
          <ViewSwitch
            labels={[overview, sales, clientText[0]]}
            active={view}
            onChange={(i) => {
              if (view === i) return;
              changeTab('cv');
              setView(i);
            }}
          />
          {view !== 2 ? (
            <div className="rr-year">
              <Icon name="calendar" />
              <select
                aria-label={title}
                value={year}
                onChange={(e) => {
                  setYear(+e.target.value);
                  setQuery('');
                  setMonth(null);
                  setStage(null);
                  setSelected(null);
                }}
              >
                {[latest, latest - 1, latest - 2].map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
              <Icon name="down" size={14} />
            </div>
          ) : (
            <span className="rr-years">
              {latest - 2} – {latest}
            </span>
          )}
        </div>
      </div>
      {crm.blocked && (
        <p role="status">
          {locale === 'fr'
            ? 'Stockage local indisponible. Les essais seront effacés au rechargement.'
            : 'Storage unavailable. Preview changes will be lost on reload.'}
        </p>
      )}
      <div className="rr-panel" key={view + '-' + year}>
        {view === 2 ? (
          <Clients
            locale={locale}
            book={book}
            focus={focus}
            select={setFocus}
            open={pick}
            mode={crm.blocked ? 'memory' : data.crm?.mode}
            save={crm.save}
            labels={labels[locale]}
          />
        ) : (
          <>
            {!board ? (
              <>
                <div className="rr-stats">
                  {tabKeys.map((k, i) => (
                    <button
                      className={'rr-metric rr-m' + i}
                      key={k}
                      type="button"
                      aria-pressed={tab === k}
                      onClick={() => changeTab(k)}
                    >
                      <InkArt kind={i} />
                      <span>
                        {names[i]}
                        <Icon name="arrow" size={17} />
                      </span>
                      <b>{stats[i]}</b>
                      <em>
                        {[cv, dealCount(report.deals.length), String(year), count + ' ' + withOrder][i]}
                      </em>
                    </button>
                  ))}
                </div>
                <div className="rr-analysis">
                  <div className="rr-chart">
                    <div className="rr-flex">
                      <h3>{monthly}</h3>
                      <div className="rr-legend">
                        {names.slice(0, 3).map((s, i) => (
                          <span key={s} className={'rr-m' + i}>
                            <i />
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="rr-bars">
                      {buckets.map((bucket, i) => {
                        const desc = months[i] + ' · ' + bucket.map((n, j) => names[j] + ' ' + n).join(' · ');
                        return (
                          <button
                            type="button"
                            key={i}
                            aria-label={desc}
                            aria-pressed={month === i}
                            onClick={() => {
                              setMonth(i === month ? null : i);
                              setSelected(null);
                            }}
                          >
                            <span>
                              {bucket.map((n, j) => (
                                <i
                                  key={j}
                                  className={'rr-m' + j}
                                  style={{ height: (n / max) * 100 + '%', animationDelay: 35 * i + 'ms' }}
                                >
                                  {n > 0 && <b>{n}</b>}
                                </i>
                              ))}
                            </span>
                            {months[i].replace('.', '')}
                            <span className="rr-tip" aria-hidden="true">
                              {months[i]} {year}
                              {bucket.map((n, j) => (
                                <em key={j}>
                                  {names[j]} <b>{n}</b>
                                </em>
                              ))}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="rr-summary">
                    <h3>{cv}</h3>
                    <div className="rr-breakdown">
                      <div className="rr-ring">
                        <svg viewBox="0 0 110 110" aria-hidden="true">
                          <circle cx="55" cy="55" r="44" fill="none" stroke="#edf0f1" strokeWidth="17" />
                          {columns.map(({ items }, i) => {
                            const total = report.validations.length;
                            if (!items.length) return null;
                            const length = (items.length * 100) / total;
                            const start =
                              (columns.slice(0, i).reduce((sum, c) => sum + c.items.length, 0) * 100) / total;
                            return (
                              <circle
                                key={i}
                                className={'rr-stage' + i}
                                cx="55"
                                cy="55"
                                r="44"
                                fill="none"
                                stroke="var(--band)"
                                strokeWidth={stage === i ? 21 : 17}
                                pathLength="100"
                                strokeDasharray={Math.max(0.5, length - (length === 100 ? 0 : 1)) + ' 100'}
                                strokeDashoffset={-start}
                                opacity={stage !== null && stage !== i ? 0.22 : 1}
                              />
                            );
                          })}
                        </svg>
                        <b>{report.validations.length}</b>
                      </div>
                      <div>
                        {columns.map((col, i) => (
                          <button
                            type="button"
                            className={'rr-stage' + i}
                            key={i}
                            aria-pressed={stage === i}
                            disabled={!col.items.length}
                            onClick={() => {
                              changeTab('cv');
                              setStage(stage === i ? null : i);
                            }}
                          >
                            <i />
                            {col.label}
                            <b>{col.items.length}</b>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="rr-callout">
                <div>
                  <small>
                    {follow} · {year}
                  </small>
                  <strong>
                    {columns[0].items.length} / {report.validations.length}
                  </strong>
                </div>
                <InkArt kind={1} />
                <div className="rr-board-tools">
                  {tabKeys.slice(1, 3).map((key, i) => (
                    <button type="button" key={key} onClick={() => changeTab(key)}>
                      {names[i + 1]} · {stats[i + 1]} <Icon name="arrow" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="rr-tools">
              <h3>
                {board
                  ? all
                  : tab === 'converted'
                    ? validations + ' · ' + withOrder
                    : names[tabKeys.indexOf(tab)]}
                <sup>{board ? report.validations.filter(match).length : visible.length}</sup>
                {stage !== null && (
                  <button type="button" onClick={() => setStage(null)}>
                    {columns[stage]?.label} ×
                  </button>
                )}
                {month !== null && (
                  <button type="button" onClick={() => setMonth(null)}>
                    {months[month]} ×
                  </button>
                )}
              </h3>
              <div className="rr-find">
                <Icon name="search" />
                <input
                  type="search"
                  value={query}
                  placeholder={placeholder}
                  aria-label={placeholder}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSelected(null);
                  }}
                />
              </div>
            </div>
            {board ? (
              <div className={archived.length ? 'rr-columns rr-four' : 'rr-columns'}>
                {columns.map((col, i) => {
                  const filtered = col.items
                    .filter(match)
                    .sort((a, b) => b.validated!.localeCompare(a.validated!));
                  return (
                    <div key={i} className={'rr-stage' + i}>
                      <h4>
                        {col.label}
                        <span>{filtered.length}</span>
                      </h4>
                      {!filtered.length && <p>{empty}</p>}
                      {filtered.map((r, j) => {
                        const file = clientFor(r);
                        return (
                          <div className="rr-sales-card" key={r.ref || j}>
                            <button type="button" onClick={() => pick([r])}>
                              <small>
                                #{r.ref || '—'} · {date(r.validated!, locale)} <Icon name="arrow" />
                              </small>
                              <strong>{r.company || unknown}</strong>
                              <em>{describePress(r) || '—'}</em>
                              {r.press?.units && <PressSketch press={r.press} mini />}
                              <span>
                                {status(r)} {r.source && <small>{r.source}</small>}
                                {r.press && (
                                  <em>
                                    {[r.press.year, r.press.format ? '≈ ' + r.press.format : '']
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </em>
                                )}
                              </span>
                              {r.ref && <OrderHint order={related.get(r.ref)} locale={locale} />}
                              {file?.action && (
                                <em className="rr-note-date">
                                  <Icon name="calendar" size={13} />
                                  {file.due ? date(file.due, locale) + ' · ' : ''}
                                  {file.action}
                                </em>
                              )}
                            </button>
                            {file && data.crm && (
                              <SalesStage row={r} file={file} locale={locale} save={crm.save} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rr-list" key={tab + '-' + stage + '-' + month}>
                {!visible.length && <p>{empty}</p>}
                {visible.map((g, i) => {
                  const r = g[0];
                  return (
                    <button type="button" className="rr-row" onClick={() => pick(g)} key={i}>
                      <span>
                        <strong>
                          {[
                            ...new Map(
                              [...g].reverse().map((x) => [x.company.toLowerCase(), x.company])
                            ).values(),
                          ].join(' · ') || unknown}
                        </strong>
                        <em>{g.map(describePress).filter(Boolean).join(' · ') || r.country || '—'}</em>
                        {r.ref && <OrderHint order={related.get(r.ref)} locale={locale} />}
                      </span>
                      <span className="rr-row-press">
                        {g.map((x, j) =>
                          x.press?.units ? <PressSketch press={x.press} mini key={j} /> : null
                        )}
                        {g.length === 1 && r.press && (
                          <em>
                            {[r.press.year, r.press.format ? '≈ ' + r.press.format : '']
                              .filter(Boolean)
                              .join(' · ')}
                          </em>
                        )}
                      </span>
                      <span>{date(dates(g, tab), locale)}</span>
                      <span>
                        {tab === 'orders' ? '№ ' + (r.po || unknown) : r.ref ? '#' + r.ref : r.country || '—'}
                        {r.source && <em>{r.source}</em>}
                      </span>
                      <span>{r.ticket ? support : tab === 'orders' ? dealCount(g.length) : status(r)}</span>
                      <Icon name="arrow" size={18} />
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
        <footer>
          {scope} · {asOfLabel} {date(asOf, locale)}
          {view === 2 && !crm.blocked && data.crm?.mode === 'local' ? ' · ' + clientText[18] : ''}
        </footer>
      </div>
      {selected && (
        <dialog
          className="rr-detail"
          aria-label={details}
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onClose={() => setSelected(null)}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              const b = e.currentTarget.getBoundingClientRect();
              if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
                e.currentTarget.close();
            }
          }}
        >
          <div className="rr-flex">
            <h3>{details}</h3>
            <button type="button" autoFocus onClick={(e) => e.currentTarget.closest('dialog')?.close()}>
              {back}
              <Icon name="close" />
            </button>
          </div>
          {selected.map((r, i) => {
            const file = book.find((b) => b.key === clientKey(r));
            return (
              <article key={i}>
                <small>
                  {r.ref ? caseLabel + ' #' + r.ref : support} ·{' '}
                  {locale === 'fr' && r.country === 'South Africa' ? 'Afrique du Sud' : r.country}
                  {r.source ? ' · ' + source + ' ' + r.source : ''}
                </small>
                <div className="rr-flex">
                  <h2>{r.company || unknown}</h2>
                  {!r.ticket && status(r)}
                </div>
                {r.ref && <OrderHint order={related.get(r.ref)} locale={locale} />}
                {r.press ? (
                  <PressDetail press={r.press} locale={locale} />
                ) : r.machine ? (
                  <p>{r.machine}</p>
                ) : null}
                {r.validated ? (
                  <p>
                    {cv} · {date(r.validated, locale)} ·{' '}
                    {r.eligibility === 'eligible'
                      ? eligible
                      : r.eligibility === 'rejected'
                        ? rejected
                        : review}
                  </p>
                ) : r.ticket ? (
                  <p>
                    {opened} · {date(r.ticket, locale)}
                  </p>
                ) : (
                  <p>{unlinked}</p>
                )}
                {r.won && (
                  <p>
                    {orderDate} · {date(r.won, locale)} <b>№ {r.po || unknown}</b>
                  </p>
                )}
                {file && view !== 2 && (
                  <button
                    className="rr-primary"
                    type="button"
                    onClick={() => {
                      setFocus(file.key);
                      setSelected(null);
                      setView(2);
                    }}
                  >
                    {clientText[1]} <Icon name="arrow" />
                  </button>
                )}
              </article>
            );
          })}
        </dialog>
      )}
    </section>
  );
}
