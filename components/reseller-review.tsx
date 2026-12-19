'use client';
import { useState } from 'react';
import { eventDate, type ReviewRow, type Partner } from '@/lib/reseller-activity';
import { ResellerReport } from './reseller-report';

type Decision = { org_id: string | null; excluded: boolean };
export function ResellerReview({
  initial,
  partners,
  asOf,
  simulate = false,
  canManage = false,
}: {
  initial: ReviewRow[];
  partners: Partner[];
  asOf: string;
  simulate?: boolean;
  canManage?: boolean;
}) {
  const [rows, setRows] = useState(initial);
  const [scope, setScope] = useState('pending');
  const [country, setCountry] = useState('');
  const [query, setQuery] = useState('');
  const [xr, setXr] = useState(false);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState(false);
  const partner = partners.find((p) => p.id === scope);
  const changed = simulate ? rows.filter((r) => r.version > 0) : [];
  function exportSimulation() {
    const choices = changed.map((r) => ({
      dossier: r.key,
      client: r.company,
      pays: r.country,
      revendeur: partners.find((p) => p.id === r.org_id)?.name ?? null,
      ecarter: r.excluded,
    }));
    const blob = new Blob([JSON.stringify(choices, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'rutherford-attributions-' + asOf + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const countries = [...new Set(rows.map((r) => r.country).filter(Boolean))].sort();
  const pending = rows.filter((r) => !r.excluded && !r.org_id);
  const visible = rows
    .filter(
      (r) =>
        (scope === 'pending'
          ? !r.org_id && !r.excluded
          : scope === 'excluded'
            ? r.excluded
            : scope === r.org_id) &&
        (!country || country === r.country) &&
        (!xr || r.source === 'X-Rite') &&
        [r.ref, r.company, r.machine, r.domain, r.po, r.won, r.validated, r.ticket]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase())
    )
    .sort((a, b) => eventDate(b).localeCompare(eventDate(a)));
  const last = Math.max(0, Math.ceil(visible.length / 15) - 1);
  const index = Math.min(page, last);
  async function save(r: ReviewRow, choice: string) {
    if (!canManage || busy || !choice) return;
    const decision: Decision = {
      org_id: partners.find((p) => p.id === choice)?.id || null,
      excluded: choice === 'excluded',
    };
    setBusy(true);
    setMessage('');
    try {
      if (!simulate) {
        const res = await fetch('/api/admin/reseller-activity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: r.key, version: r.version, ...decision }),
        });
        if (!res.ok) throw Error();
      }
      setRows((prev) =>
        prev.map((x) => (x.key === r.key ? { ...x, ...decision, version: x.version + 1 } : x))
      );
      setMessage(
        [
          r.company || r.ref,
          partners.find((p) => p.id === choice)?.name || (decision.excluded ? 'Écarté' : 'À vérifier'),
          simulate ? 'Simulation' : 'Enregistré',
        ].join(' · ')
      );
    } catch {
      setMessage('Décision non enregistrée. Actualisez la page avant de réessayer.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rr-admin">
      <div className="rr-head">
        <div>
          <small>Rutherford · Interne</small>
          <h2>Attribution des dossiers</h2>
        </div>
        {simulate && (
          <div className="rr-controls">
          <button type="button" disabled={!changed.length} onClick={exportSimulation}>
            Exporter mes choix ({changed.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setRows(initial);
              setMessage('Simulation réinitialisée.');
            }}
          >
            Réinitialiser la simulation
          </button>
          </div>
        )}
      </div>
      <p>
        {simulate ? 'Simulation privée. Exporte tes choix avant de recharger la page pour les conserver. ' : ''}
        L’adresse de saisie aide à identifier l’auteur. Seul le revendeur confirmé voit le dossier dans son
        bilan.
      </p>
      <div className="rr-review-controls">
        <select
          aria-label="Périmètre"
          value={scope}
          onChange={(e) => {
            setScope(e.target.value);
            setPreview(false);
            setPage(0);
            setCountry('');
            setQuery('');
            setXr(false);
          }}
        >
          <option value="pending">À vérifier ({pending.length})</option>
          {partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({rows.filter((r) => r.org_id === p.id).length})
            </option>
          ))}
          <option value="excluded">Écartés ({rows.filter((r) => r.excluded).length})</option>
        </select>
        {partner && (
          <button type="button" onClick={() => setPreview(!preview)}>
            {preview ? 'Retour aux dossiers' : 'Voir le bilan'}
          </button>
        )}
        {!preview && (
          <>
            <select
              aria-label="Pays"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Tous les pays</option>
              {countries.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={xr}
              onClick={() => {
                setXr(!xr);
                setPage(0);
              }}
            >
              Saisie X-Rite
            </button>
            <input
              type="search"
              aria-label="Rechercher"
              placeholder="Client, référence, année…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </>
        )}
      </div>
      <p role="status">{message}</p>
      {preview && partner ? (
        <ResellerReport
          locale="fr"
          data={{
            name: partner.name,
            asOf,
            rows: rows.filter((r) => r.org_id === partner.id && !r.excluded),
          }}
        />
      ) : (
        <>
          <div className="rr-flex">
            <h3>
              {visible.length} dossier{visible.length !== 1 ? 's' : ''}
            </h3>
            {last > 0 && (
              <div className="rr-controls">
                <button disabled={index === 0} onClick={() => setPage(index - 1)}>
                  ←
                </button>
                {index + 1} / {last + 1}
                <button disabled={index === last} onClick={() => setPage(index + 1)}>
                  →
                </button>
              </div>
            )}
          </div>
          <div className="rr-admin-card">
            {visible.slice(index * 15, index * 15 + 15).map((r) => (
              <form
                key={r.key + '-' + r.version}
                onSubmit={(e) => {
                  e.preventDefault();
                  save(r, String(new FormData(e.currentTarget).get('choice') || ''));
                }}
              >
                <div>
                  <small>
                    {r.country || 'Pays inconnu'} · {eventDate(r)} {r.ref ? ' · #' + r.ref : ''}
                  </small>
                  <strong>{r.company || 'Client à identifier'}</strong>
                  <em>{r.machine || (r.ticket ? 'Support' : '—')}</em>
                </div>
                <div>
                  <small>{r.source || r.domain || 'Source à vérifier'}</small>
                  <span>
                    {r.won
                      ? 'Commande № ' + (r.po || '—')
                      : r.ticket
                        ? 'Ticket de support'
                        : 'Validation console'}
                  </span>
                  {!simulate && r.gid && (
                    <em>
                      <a href={'https://app.asana.com/0/0/' + r.gid} target="_blank" rel="noreferrer">
                        Asana ↗
                      </a>
                    </em>
                  )}
                </div>
                {canManage && (
                  <>
                    <select
                      required
                      name="choice"
                      defaultValue=""
                      aria-label={'Attribution ' + (r.ref || r.company)}
                    >
                      <option disabled value="">
                        Choisir…
                      </option>
                      {partners
                        .filter((p) => p.id !== r.org_id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} {p.country ? '· ' + p.country : ''}
                          </option>
                        ))}
                      {(r.org_id || r.excluded) && <option value="pending">Remettre à vérifier</option>}
                      {!r.excluded && <option value="excluded">Écarter du bilan</option>}
                    </select>
                    <button disabled={busy} type="submit">
                      {simulate ? 'Simuler' : 'Confirmer'}
                    </button>
                  </>
                )}
              </form>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
