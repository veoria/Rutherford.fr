import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { parseRevenue } from './revenue.mjs';

const currency = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const euros = (cents) => currency.format(cents / 100);

export function LocalRevenue({ signal }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const current = useRef(null);
  const input = useRef(null);
  function stop() {
    const reader = current.current;
    current.current = null;
    if (reader) {
      reader.onload = reader.onerror = null;
      reader.abort();
    }
  }
  useLayoutEffect(() => {
    const revoke = () => {
      stop();
      flushSync(() => { setData(null); setRevoked(true); });
    };
    signal.addEventListener('abort', revoke, { once: true });
    return () => {
      signal.removeEventListener('abort', revoke);
      stop();
    };
  }, [signal]);
  if (signal.aborted || revoked) return null;
  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || current.current || signal.aborted) return;
    if (!/\.json$/i.test(file.name) || !file.size || file.size > 16000) return setError(true);
    setError(false);
    setBusy(true);
    const reader = new FileReader();
    current.current = reader;
    function finish() {
      if (current.current !== reader || signal.aborted) return;
      current.current = null;
      reader.onload = reader.onerror = null;
      setBusy(false);
      try {
        setData(parseRevenue(reader.result));
      } catch {
        setError(true);
      }
    }
    reader.onload = reader.onerror = finish;
    try {
      reader.readAsText(file, 'utf-8');
    } catch {
      finish();
    }
  }
  return (
    <section className="panel nr-revenue" aria-busy={busy}>
      <div className="nr-open">
        <h2>Comparer un bilan local</h2>
        {data || busy ? (
          <button type="button" className="secondary" onClick={() => {
            stop(); setData(null); setBusy(false);
          }}>{busy ? 'Annuler' : 'Fermer le fichier'}</button>
        ) : (
          <>
            <input ref={input} hidden autoComplete="off" type="file" accept=".json,application/json" onChange={choose} />
            <button type="button" className="secondary" onClick={() => input.current.click()}>Ouvrir le bilan local</button>
          </>
        )}
      </div>
      {error && <p role="alert">Choisis le bilan annuel au format JSON préparé pour Rutherford.</p>}
      {data ? <Trend {...data} /> : (
        <p>Pour comparer les totaux annuels, ouvre un fichier JSON sur ton Mac. Ce fichier reste sur ton appareil.</p>
      )}
    </section>
  );
}

function Trend({ asOf, rows }) {
  const [selected, select] = useState(rows.length - 1);
  const peak = Math.max(1, ...rows.map((r) => Math.abs(r.net)));
  const row = rows[selected];
  return (
    <>
      <div className="nr-indicators" aria-live="polite">
        <div>Cumul estimé de 2008 à {row.year}<b className="nr-total">{euros(row.cumulative)}</b></div>
        <div>Exercice {row.year}<b>{euros(row.net)}</b></div>
      </div>
      <div className="nr-trend" role="group" aria-label="Choisir le dernier exercice du cumul">
        {rows.map(({ year, net }, index) => (
          <button key={year} type="button" aria-pressed={selected === index}
            title={year + ' · ' + euros(net)} aria-label={year + ' · ' + euros(net)}
            onClick={() => select(index)} className={index > selected ? 'nr-after' : ''}>
            <span style={{ height: Math.max(2, Math.abs(net) * 90 / peak) + 'px' }} />
            {year}
          </button>
        ))}
      </div>
      <p>Choisis une année pour voir le cumul jusqu’à cet exercice. Estimation PLF DAVID et Rutherford
        au {asOf}, hors vente interne et PPWR identifié. Dernier exercice provisoire.</p>
      <small>Report de 2012 neutralisé, à confirmer. Clôtures en septembre jusqu’en 2013.
        L’exercice 2014 couvre 15 mois. Les montants disparaissent en quittant cette vue.</small>
    </>
  );
}
