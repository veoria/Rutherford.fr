'use client';
import { useEffect, useState } from 'react';
import {
  blankClient,
  checkConsoleEmail,
  salesSteps,
  canFollow,
  type SalesStep,
  clientKey,
  clientBook,
  describePress,
  matchesActivity,
  readClientFile,
  type ClientFile,
  type Activity,
} from '@/lib/reseller-activity';
import type { Locale } from '@/lib/site-locales';
import { Icon } from './reseller-print';
import { PressSketch } from './reseller-press';

export const crmLabels = {
  fr: [
    'Clients',
    'Fiche client',
    'Nouveau client',
    'Tous',
    'À relancer',
    'Parc machines',
    'Historique',
    'Contact',
    'Prochaine action',
    'Notes',
    'Modifier',
    'Enregistrer',
    'Annuler',
    'Société',
    'Pays',
    'Téléphone',
    'Échéance',
    'Terminer',
    'Données conservées dans ce navigateur pour cet aperçu.',
    'Échec de l’enregistrement. Vérifie les champs et réessaie.',
    'La fiche existe déjà ou a changé. Recharge la page.',
    'Presses documentées',
    'En retard',
    'Systèmes installés',
    'Aucune action planifiée',
    'Contact à renseigner',
    'Terminé',
    'Client, presse, série…',
    'Enregistré',
    'Lecture seule',
  ],
  en: [
    'Clients',
    'Customer file',
    'New customer',
    'All',
    'Follow up',
    'Press fleet',
    'History',
    'Contact',
    'Next action',
    'Notes',
    'Edit',
    'Save',
    'Cancel',
    'Company',
    'Country',
    'Phone',
    'Due',
    'Complete',
    'Saved in this browser for this preview.',
    'Could not save. Check the fields and try again.',
    'Record exists or changed. Reload the page.',
    'Documented presses',
    'Overdue',
    'Installed systems',
    'No planned action',
    'No contact yet',
    'Completed',
    'Customer, press, serial…',
    'Saved',
    'Read only',
  ],
  de: [
    'Kunden',
    'Kundendatei',
    'Neuer Kunde',
    'Alle',
    'Nachfassen',
    'Maschinen',
    'Verlauf',
    'Kontakt',
    'Nächste Aktion',
    'Notizen',
    'Bearbeiten',
    'Speichern',
    'Abbrechen',
    'Firma',
    'Land',
    'Telefon',
    'Fällig',
    'Erledigen',
    'Lokal im Browser gespeichert.',
    'Speichern fehlgeschlagen.',
    'Eintrag geändert. Bitte neu laden.',
    'Erfasste Maschinen',
    'Überfällig',
    'Installierte Systeme',
    'Keine Aktion geplant',
    'Kein Kontakt',
    'Erledigt',
    'Firma, Maschine, Seriennr.',
    'Gespeichert',
    'Nur Lesen',
  ],
  it: [
    'Clienti',
    'Scheda cliente',
    'Nuovo cliente',
    'Tutti',
    'Da seguire',
    'Macchine',
    'Cronologia',
    'Contatto',
    'Prossima azione',
    'Note',
    'Modifica',
    'Salva',
    'Annulla',
    'Azienda',
    'Paese',
    'Telefono',
    'Scadenza',
    'Completa',
    'Salvato nel browser per questa anteprima.',
    'Salvataggio non riuscito.',
    'Scheda modificata. Ricaricare.',
    'Macchine documentate',
    'In ritardo',
    'Sistemi installati',
    'Nessuna azione',
    'Nessun contatto',
    'Completato',
    'Cliente, macchina, matricola…',
    'Salvato',
    'Sola lettura',
  ],
  es: [
    'Clientes',
    'Ficha de cliente',
    'Nuevo cliente',
    'Todos',
    'Seguimiento',
    'Máquinas',
    'Historial',
    'Contacto',
    'Próxima acción',
    'Notas',
    'Editar',
    'Guardar',
    'Cancelar',
    'Empresa',
    'País',
    'Teléfono',
    'Vencimiento',
    'Completar',
    'Guardado en este navegador.',
    'Error al guardar.',
    'La ficha ha cambiado. Recarga la página.',
    'Máquinas documentadas',
    'Vencido',
    'Sistemas instalados',
    'Sin acción prevista',
    'Sin contacto',
    'Completado',
    'Cliente, máquina, n.º de serie…',
    'Guardado',
    'Solo lectura',
  ],
  pt: [
    'Clientes',
    'Ficha de cliente',
    'Novo cliente',
    'Todos',
    'Seguimento',
    'Máquinas',
    'Histórico',
    'Contacto',
    'Próxima ação',
    'Notas',
    'Editar',
    'Guardar',
    'Cancelar',
    'Empresa',
    'País',
    'Telefone',
    'Prazo',
    'Concluir',
    'Guardado neste navegador.',
    'Erro ao guardar.',
    'A ficha mudou. Recarregue a página.',
    'Máquinas documentadas',
    'Em atraso',
    'Sistemas instalados',
    'Sem ação prevista',
    'Sem contacto',
    'Concluído',
    'Cliente, máquina, série…',
    'Guardado',
    'Só de leitura',
  ],
};
export type CrmData = { mode: 'local' | 'server'; files: ClientFile[] };
type Book = ReturnType<typeof clientBook>;
const today = () => new Date().toLocaleDateString('sv-SE');
export const stepNames = {
  fr: ['À qualifier', 'Contact établi', 'Devis envoyé', 'En négociation', 'Sans suite'],
  en: ['To qualify', 'Contacted', 'Quote sent', 'Negotiating', 'Closed without order'],
  de: ['Offen', 'Kontaktiert', 'Angebot versandt', 'In Verhandlung', 'Ohne Auftrag'],
  es: ['Por evaluar', 'Contactado', 'Oferta enviada', 'Negociación', 'Sin pedido'],
  pt: ['Por avaliar', 'Contactado', 'Proposta enviada', 'Negociação', 'Sem encomenda'],
  it: ['Da valutare', 'Contattato', 'Preventivo inviato', 'Trattativa', 'Senza ordine'],
};
export function OrderHint({ order, locale }: { order?: Activity; locale: Locale }) {
  if (!order?.won) return null;
  const text = {
    fr: 'Même presse, commande sur le dossier',
    en: 'Same press, order on case',
    it: 'Stessa macchina, ordine sulla pratica',
    de: 'Gleiche Maschine, Auftrag zu Vorgang',
    es: 'Misma máquina, pedido en expediente',
    pt: 'Mesma máquina, encomenda no processo',
  }[locale];
  return (
    <em className="rr-related">
      {text} #{order.ref} · {order.won.slice(0, 4)}
    </em>
  );
}
export function SalesStage({
  row,
  file,
  locale,
  save,
  disabled = false,
}: {
  row: Activity;
  file: ClientFile;
  locale: Locale;
  save: ReturnType<typeof useFiles>['save'];
  disabled?: boolean;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(0);
  const ref = row.ref;
  if (!ref || !canFollow(row)) return null;
  const step = file.stages[ref] || 'open';
  const names = stepNames[locale];
  const change = async (value: SalesStep) => {
    setSaving(true);
    setError(0);
    try {
      setError(await save({ ...file, stages: { ...file.stages, [ref]: value } }));
    } catch {
      setError(19);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className={'rr-step ' + step}>
      <div>
        <i />
        <select
          disabled={disabled || saving}
          value={step}
          onChange={(e) => void change(e.target.value as SalesStep)}
          aria-label={row.company + ' · #' + ref}
        >
          {salesSteps.map((value, i) => (
            <option key={value} value={value}>
              {names[i]}
            </option>
          ))}
        </select>
        <Icon name="down" size={14} />
      </div>
      {error !== 0 && <em role="alert">{crmLabels[locale][error]}</em>}
    </div>
  );
}
const localKey = 'rutherford-preview.clients.v1.';
function readLocal(key: string): ClientFile[] {
  const stored = JSON.parse(localStorage.getItem(localKey + key) || '[]');
  if (!Array.isArray(stored)) throw Error();
  return stored.map((v) => {
    const file = readClientFile(v);
    if (!file) throw Error();
    return file;
  });
}
export function useFiles(data: CrmData | undefined, name: string) {
  const [files, setFiles] = useState(data?.files || []);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (data?.mode === 'local') {
      try {
        setFiles(readLocal(name));
      } catch {
        setBlocked(true);
      }
    }
  }, [data?.mode, name]);
  const save = async (draft: ClientFile) => {
    const file = readClientFile(draft);
    if (!data || !file) return 19;
    const key = clientKey(file);
    let base = files;
    if (data.mode === 'local') {
      if (!blocked) base = readLocal(name);
      if ((base.find((f) => clientKey(f) === key)?.version || 0) !== file.version) return 20;
    } else {
      const response = await fetch('/api/account/reseller-client', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(file),
      });
      if (!response.ok) return response.status === 409 ? 20 : 19;
    }
    const merge = (current: ClientFile[]) => [
      ...current.filter((f) => clientKey(f) !== key),
      { ...file, version: file.version + 1 },
    ];
    if (data.mode === 'local' && !blocked) {
      const next = merge(base);
      try {
        localStorage.setItem(localKey + name, JSON.stringify(next));
      } catch {
        setBlocked(true);
      }
      setFiles(next);
    } else setFiles(merge);
    return 0;
  };
  return { files, save, blocked };
}

export function Clients({
  locale,
  book,
  focus,
  select,
  open,
  mode,
  save,
  labels,
}: {
  locale: Locale;
  book: Book;
  focus: string;
  select: (key: string) => void;
  open: (g: Activity[]) => void;
  mode?: CrmData['mode'] | 'memory';
  save: ReturnType<typeof useFiles>['save'];
  labels: string[];
}) {
  const t = crmLabels[locale];
  const country = (value: string) => (locale === 'fr' && value === 'South Africa' ? 'Afrique du Sud' : value);
  const label = (index: number, count: number) =>
    locale === 'fr' && count === 1
      ? ['Validation', 'Commande', 'Ticket de support'][index]
      : [labels[8], labels[2], labels[3]][index];
  const [q, setQ] = useState('');
  const [follow, setFollow] = useState(false);
  const [draft, setDraft] = useState<ClientFile | null>(null);
  const [create, setCreate] = useState(false);
  const [msg, setMsg] = useState(0);
  const [busy, setBusy] = useState(false);
  const fmt = (d: string) =>
    new Date(d + 'T12:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const sorted = book
    .slice()
    .sort(
      (a, b) =>
        (a.file.due || '9999').localeCompare(b.file.due || '9999') ||
        b.last.localeCompare(a.last) ||
        a.file.company.localeCompare(b.file.company)
    );
  const active = sorted.filter((c) => c.file.action);
  const shown = (follow ? active : sorted).filter(
    ({ file: f, rows }) =>
      [f.company, f.country, f.person, f.email, f.phone, f.notes, f.action]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase().trim()) || rows.some((r) => matchesActivity(r, q))
  );
  const chosen = shown.find((c) => c.key === focus) || shown[0];
  const edit = (file: ClientFile, add = false) => {
    setMsg(0);
    setCreate(add);
    setDraft({ ...file });
  };
  const submit = async (file: ClientFile) => {
    setBusy(true);
    setMsg(0);
    try {
      if (create && book.some((entry) => entry.key === clientKey(file))) {
        setMsg(20);
        return;
      }
      const code = await save(file);
      if (code) {
        setMsg(code);
        return;
      }
      setDraft(null);
      setCreate(false);
      setMsg(28);
      setQ('');
      setFollow(false);
      select(clientKey(file));
    } catch {
      setMsg(19);
    } finally {
      setBusy(false);
    }
  };
  const field = (
    k: keyof Omit<ClientFile, 'version' | 'stages'>,
    label: string,
    max: number,
    type = 'text'
  ) => (
    <label>
      {label}
      <input
        type={type}
        maxLength={max}
        autoComplete="off"
        required={k === 'company' || (k === 'action' && !!draft?.due)}
        value={draft?.[k] || ''}
        onChange={(e) => draft && setDraft({ ...draft, [k]: e.target.value })}
      />
    </label>
  );
  const emailCheck = draft?.email ? checkConsoleEmail(draft.email) : null;
  const invalidEmail = {
    fr: 'Adresse e-mail à vérifier',
    en: 'Check email address',
    de: 'E-Mail überprüfen',
    it: 'Controlla indirizzo e-mail',
    es: 'Revisa el correo',
    pt: 'Verifique o e-mail',
  }[locale];
  const f = chosen?.file;
  const events = chosen
    ? [
        ...chosen.rows.filter((r) => r.validated).map((r) => ({ d: r.validated!, kind: 0, g: [r] })),
        ...chosen.counts.orders.map((g) => ({ d: g.map((r) => r.won!).sort()[0], kind: 1, g })),
        ...chosen.rows.filter((r) => r.ticket).map((r) => ({ d: r.ticket!, kind: 2, g: [r] })),
      ].sort((a, b) => b.d.localeCompare(a.d) || b.kind - a.kind)
    : [];
  return (
    <div className="rr-crm">
      <aside>
        <div className="rr-find">
          <Icon name="search" />
          <input
            type="search"
            aria-label={t[27]}
            placeholder={t[27]}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setMsg(0);
            }}
          />
        </div>
        <div className="rr-filters">
          {[t[3], t[4]].map((s, i) => (
            <button
              type="button"
              key={s}
              onClick={() => {
                setFollow(!!i);
                setMsg(0);
              }}
              aria-pressed={follow === !!i}
            >
              {s} <b>{i ? active.length : book.length}</b>
            </button>
          ))}
        </div>
        <div className="rr-directory">
          {!shown.length && <p>{labels[15]}</p>}
          {shown.map(({ file: c, key, machines }) => (
            <button
              type="button"
              key={key}
              aria-pressed={chosen.key === key}
              onClick={() => {
                select(key);
                setMsg(0);
              }}
            >
              <span>
                <strong>{c.company}</strong>
                <em>
                  {c.action ? (c.due ? fmt(c.due) + ' · ' : '') + c.action : country(c.country)}
                  {!c.action && machines.length
                    ? ' · ' +
                      (locale === 'fr'
                        ? machines.length + (machines.length === 1 ? ' presse' : ' presses')
                        : t[5] + ' · ' + machines.length)
                    : ''}
                </em>
              </span>
              {c.action ? (
                <i className={c.due && c.due < today() ? 'late' : ''}>
                  <Icon name="calendar" />
                </i>
              ) : (
                <Icon name="next" />
              )}
            </button>
          ))}
        </div>
        {mode && (
          <button type="button" className="rr-primary" onClick={() => edit(blankClient(), true)}>
            <Icon name="plus" />
            {t[2]}
          </button>
        )}
      </aside>
      {chosen ? (
        <section key={chosen.key} className="rr-profile">
          <div className="rr-flex">
            <div>
              <small>
                {t[1]}
                {f.country ? ' · ' + country(f.country) : ''}
              </small>
              <h2>{f.company}</h2>
            </div>
            {mode ? (
              <button className="rr-primary" type="button" onClick={() => edit(f)}>
                {t[10]} <Icon name="arrow" />
              </button>
            ) : (
              <small>{t[29]}</small>
            )}
          </div>
          <div className="rr-totals">
            {[chosen.counts.cv, chosen.counts.orders.length, chosen.counts.support].map((n, i) => (
              <div className={'rr-m' + i} key={i}>
                <b>{n}</b>
                {label(i, n)}
              </div>
            ))}
          </div>
          <div className="rr-actions">
            <div>
              <small>{t[7]}</small>
              {mode && !f.person && !f.email && !f.phone ? (
                <button type="button" onClick={() => edit(f)}>
                  <Icon name="plus" />
                  {t[7]}
                </button>
              ) : (
                <strong>{f.person || (!f.email && !f.phone ? t[25] : '')}</strong>
              )}
              <em>{[f.email, f.phone].filter(Boolean).join(' · ')}</em>
            </div>
            <div>
              <small>{t[8]}</small>
              {(f.action || !mode) && <strong>{f.action || t[24]}</strong>}
              {f.due && (
                <em className={f.due < today() ? 'late' : ''}>
                  {f.due < today() ? t[22] + ' · ' : ''}
                  {fmt(f.due)}
                </em>
              )}
              {mode && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!f.action) return edit(f);
                    const notes = [f.notes, fmt(today()) + ' · ' + t[26] + ' · ' + f.action]
                      .filter(Boolean)
                      .join('\n');
                    const next = { ...f, notes, action: '', due: '' };
                    if (notes.length > 4000) edit(next);
                    else void submit(next);
                  }}
                >
                  <Icon name={f.action ? 'check' : 'plus'} />
                  {f.action ? t[17] : t[8]}
                </button>
              )}
            </div>
          </div>
          {msg && !draft ? <p role="status">{t[msg]}</p> : null}
          {f.notes && (
            <div className="rr-notes">
              <small>{t[9]}</small>
              {f.notes}
            </div>
          )}
          {chosen.systems !== undefined && (
            <p>
              {t[23]} · {chosen.systems}
            </p>
          )}
          {chosen.machines.length > 0 && (
            <>
              <h3>
                {locale === 'fr' && chosen.machines.length === 1 ? 'Presse documentée' : t[21]}{' '}
                <sup>{chosen.machines.length}</sup>
              </h3>
              <div className="rr-fleet">
                {chosen.machines.map((g, i) => {
                  const p = g[0].press!;
                  return (
                    <button key={i} type="button" onClick={() => open(g)}>
                      {p.units ? (
                        <PressSketch press={p} mini />
                      ) : (
                        <span className="rr-no-units" aria-hidden="true">
                          ?
                        </span>
                      )}
                      <span>
                        <strong>{p.model}</strong>
                        <em>
                          {[p.year, p.format ? '≈ ' + p.format : null, p.serial ? '№ ' + p.serial : null]
                            .filter(Boolean)
                            .join(' · ') || labels[29]}
                        </em>
                        <em>{g.map((r) => '#' + r.ref).join(' · ')}</em>
                      </span>
                      <Icon name="arrow" />
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {mode && chosen.rows.some((r) => r.ref && canFollow(r)) && (
            <>
              <h3>{labels[17]}</h3>
              {chosen.rows
                .filter((r) => r.ref && canFollow(r))
                .map((r) => (
                  <div key={r.ref} className="rr-open-sale">
                    <button type="button" onClick={() => open([r])}>
                      <span>
                        #{r.ref} · {describePress(r) || labels[1]}{' '}
                        <OrderHint order={chosen.related.get(r.ref!)} locale={locale} />
                      </span>{' '}
                      <Icon name="arrow" />
                    </button>
                    <SalesStage row={r} file={f} locale={locale} save={save} disabled={busy} />
                  </div>
                ))}
            </>
          )}
          <h3>{t[6]}</h3>
          <div className="rr-history">
            {events.map(({ kind, d, g }, i) => (
              <button className={'rr-m' + kind} key={i} type="button" onClick={() => open(g)}>
                <span>{fmt(d)}</span>
                <span>
                  <strong>
                    {kind === 0 ? labels[1] : label(kind, 1)}{' '}
                    {kind === 1 && g[0].po ? '№ ' + g[0].po : g[0].ref ? '#' + g[0].ref : ''}
                  </strong>
                  <em>{g.map(describePress).join(' · ')}</em>
                </span>
                <Icon name="next" />
              </button>
            ))}
            {!events.length && <em>{labels[15]}</em>}
          </div>
        </section>
      ) : (
        <p>{labels[15]}</p>
      )}
      {draft && (
        <dialog
          className="rr-detail rr-edit"
          aria-label={create ? t[2] : draft.company}
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
          onClose={() => {
            setDraft(null);
            setCreate(false);
            setMsg(0);
          }}
        >
          <h3>{create ? t[2] : draft.company}</h3>
          {mode === 'local' && <p>{t[18]}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(draft);
            }}
          >
            {create && (
              <>
                {field('company', t[13], 160)}
                {field('country', t[14], 100)}
              </>
            )}
            {field('person', t[7], 100)}
            {field('phone', t[15], 48, 'tel')}
            <div>
              {field('email', 'E-mail', 200, 'email')}
              {emailCheck && !emailCheck.valid && (emailCheck.suggestion || msg === 19) && (
                <div role="alert" className="rr-email-warning">
                  {invalidEmail}
                  {emailCheck.suggestion && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraft({ ...draft, email: emailCheck.suggestion! });
                        setMsg(0);
                      }}
                    >
                      {emailCheck.suggestion} <Icon name="check" />
                    </button>
                  )}
                </div>
              )}
            </div>
            {field('action', t[8], 200)}
            {field('due', t[16], 10, 'date')}
            <div>
              <label>
                {t[9]}
                <textarea
                  rows={4}
                  maxLength={4000}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                />
              </label>
            </div>
            {msg > 0 && <div role="alert">{t[msg]}</div>}
            <div className="rr-flex">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDraft(null);
                  setCreate(false);
                  setMsg(0);
                }}
              >
                {t[12]}
              </button>
              <button type="submit" className="rr-primary" disabled={busy}>
                {t[11]} <Icon name="check" />
              </button>
            </div>
          </form>
        </dialog>
      )}
    </div>
  );
}
