'use client';

import { useState } from 'react';
import { annual, type Activity } from '@/lib/reseller-activity';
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
    'Client, presse ou référence',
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
export type ReportData = { rows: Activity[]; asOf: string; name: string };
export function ResellerReport({
  data,
  locale,
  initialBoard = false,
}: {
  data: ReportData;
  locale: Locale;
  initialBoard?: boolean;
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
  const [year, setYear] = useState(latest);
  const [board, setBoard] = useState(initialBoard);
  const [tab, setTab] = useState<Tab>('cv');
  const [query, setQuery] = useState('');
  const [month, setMonth] = useState<number | null>(null);
  const [selected, setSelected] = useState<Activity[] | null>(null);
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
    setBoard(false);
    setSelected(null);
    setMonth(null);
    setQuery('');
  };
  const match = (r: Activity) =>
    [r.company, r.country, r.machine, r.ref, r.po, r.source]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  const visible = groups[tab]
    .filter((g) => g.some(match) && (month === null || monthOf(g, tab) === month))
    .sort((a, b) => dates(b, tab).localeCompare(dates(a, tab)));
  const state = (r: Activity) =>
    r.won
      ? ordered
      : r.eligibility === 'rejected'
        ? rejected
        : r.eligibility === 'eligible'
          ? eligible
          : review;
  const columns = [
    { label: follow, items: report.validations.filter((r) => !r.won && r.eligibility !== 'rejected') },
    { label: ordered, items: report.converted },
    { label: rejected, items: report.validations.filter((r) => !r.won && r.eligibility === 'rejected') },
  ];
  const status = (r: Activity) => (
    <span className={'rr-badge ' + (r.won ? 'won' : r.eligibility || '')}>{state(r)}</span>
  );
  const pick = (g: Activity[]) => setSelected(g);
  return (
    <section className="rr" aria-label={title}>
      <div className="rr-head">
        <div>
          <small>
            {name} · {year}
          </small>
          <h2>{board ? sales : title}</h2>
        </div>
        <div className="rr-controls">
          <div className="rr-switch">
            {[overview, sales].map((s, i) => (
              <button
                type="button"
                key={s}
                aria-pressed={board === !!i}
                onClick={() => {
                  changeTab('cv');
                  setBoard(!!i);
                }}
              >
                {s}
              </button>
            ))}
          </div>
          <select
            aria-label={title}
            value={year}
            onChange={(e) => {
              setYear(+e.target.value);
              setQuery('');
              setMonth(null);
              setSelected(null);
            }}
          >
            {[latest, latest - 1, latest - 2].map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>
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
                <span>
                  <i />
                  {names[i]}
                </span>
                <b>{stats[i]}</b>
                <em>{[cv, dealCount(report.deals.length), String(year), count + ' ' + withOrder][i]}</em>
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
                      title={desc}
                      aria-pressed={month === i}
                      onClick={() => {
                        setMonth(i === month ? null : i);
                        setSelected(null);
                      }}
                    >
                      <span>
                        {bucket.map((n, j) => (
                          <i key={j} className={'rr-m' + j} style={{ height: (n / max) * 100 + '%' }}>
                            {n > 0 && <b>{n}</b>}
                          </i>
                        ))}
                      </span>
                      {months[i]}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="rr-summary">
              <h3>{cv}</h3>
              <div className="rr-strip">
                {columns.map((col, i) => (
                  <i key={i} style={{ flex: col.items.length }} />
                ))}
              </div>
              {columns.map((col) => (
                <div key={col.label}>
                  <span>{col.label}</span>
                  <b>{col.items.length}</b>
                </div>
              ))}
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
          <div className="rr-board-tools">
            {tabKeys.slice(1, 3).map((key, i) => (
              <button type="button" key={key} onClick={() => changeTab(key)}>
                {names[i + 1]} · {stats[i + 1]} ↗
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="rr-tools">
        <h3>
          {board ? all : tab === 'converted' ? validations + ' · ' + withOrder : names[tabKeys.indexOf(tab)]}
          {month !== null && !board && (
            <button type="button" onClick={() => setMonth(null)}>
              {months[month]} ×
            </button>
          )}
        </h3>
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
      {board ? (
        <div className="rr-columns">
          {columns.map((col, i) => {
            const filtered = col.items.filter(match).sort((a, b) => b.validated!.localeCompare(a.validated!));
            return (
              <div key={i}>
                <h4>
                  {col.label} <span>{filtered.length}</span>
                </h4>
                {!filtered.length && <p>{empty}</p>}
                {filtered.map((r, j) => (
                  <button key={j} type="button" onClick={() => pick([r])}>
                    <small>
                      #{r.ref || '—'} · {date(r.validated!, locale)}
                    </small>
                    <strong>{r.company || unknown}</strong>
                    <em>{r.machine || '—'}</em>
                    <span>
                      {status(r)} {r.source && <small>{r.source}</small>}
                    </span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rr-list">
          {!visible.length && <p>{empty}</p>}
          {visible.map((g, i) => {
            const r = g[0];
            return (
              <button type="button" className="rr-row" onClick={() => pick(g)} key={i}>
                <span>
                  <strong>
                    {[
                      ...new Map([...g].reverse().map((x) => [x.company.toLowerCase(), x.company])).values(),
                    ].join(' · ') || unknown}
                  </strong>
                  <em>
                    {g
                      .map((x) => x.machine)
                      .filter(Boolean)
                      .join(' · ') ||
                      r.country ||
                      '—'}
                  </em>
                </span>
                <span>{date(dates(g, tab), locale)}</span>
                <span>
                  {tab === 'orders' ? '№ ' + (r.po || unknown) : r.ref ? '#' + r.ref : r.country || '—'}
                  {r.source && <em>{r.source}</em>}
                </span>
                <span>{r.ticket ? support : tab === 'orders' ? dealCount(g.length) : status(r)}</span>
                <span aria-hidden="true">↗</span>
              </button>
            );
          })}
        </div>
      )}
      <footer>
        {scope} · {asOfLabel} {date(asOf, locale)}
      </footer>
      {selected && (
        <dialog
          className="rr-detail"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onClose={() => setSelected(null)}
        >
          <div className="rr-flex">
            <h3>{details}</h3>
            <button type="button" autoFocus onClick={() => setSelected(null)}>
              {back} ×
            </button>
          </div>
          {selected.map((r, i) => (
            <article key={i}>
              <small>
                {r.ref ? caseLabel + ' #' + r.ref : support} · {r.country}
              </small>
              <h2>{r.company || unknown}</h2>
              <p>{r.machine}</p>
              {r.source && (
                <p>
                  {source} · {r.source}
                </p>
              )}
              {r.validated ? (
                <p>
                  {cv} · {date(r.validated, locale)} ·{' '}
                  {r.eligibility === 'eligible' ? eligible : r.eligibility === 'rejected' ? rejected : review}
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
              {!r.ticket && status(r)}
            </article>
          ))}
        </dialog>
      )}
    </section>
  );
}
