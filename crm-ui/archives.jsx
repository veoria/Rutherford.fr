import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { filterSales, journalSummary, maxArchiveBytes, parseArchive } from './archives.mjs';
import './archives.css';

const years = [['', 'Toutes les années'], ...[2023, 2022, 2021, 2020, 2019, 2018].map((y) => [y, String(y)])];
const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const number = new Intl.NumberFormat('fr-FR');
const pageSize = 10;

// The parent retains only a reset counter. Closing unmounts the file reader,
// data, search field and results together, including any interrupted read.
export function Archives({ signal, tools }) {
  const [session, reset] = useState(0);
  useLayoutEffect(() => {
    const revoke = () => flushSync(() => reset(-1));
    signal.addEventListener('abort', revoke, { once: true });
    return () => signal.removeEventListener('abort', revoke);
  }, [signal]);
  if (signal.aborted || session < 0) return null;
  return <ArchiveSession key={session} tools={tools} close={() => reset(session + 1)} />;
}

function ArchiveSession({ tools, close }) {
  const { I } = tools;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const reader = useRef(null);
  useLayoutEffect(() => () => {
    const pending = reader.current;
    reader.current = null;
    if (pending) {
      pending.onload = pending.onerror = null;
      pending.abort();
    }
  }, []);
  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || reader.current) return;
    if (!/\.json$/i.test(file.name) || !file.size || file.size > maxArchiveBytes) {
      setError('Choisissez un fichier JSON non vide de 2 Mo maximum.');
      return;
    }
    setBusy(true);
    setError('');
    const current = new FileReader();
    reader.current = current;
    function finish() {
      if (reader.current !== current) return;
      reader.current = null;
      current.onload = current.onerror = null;
      setBusy(false);
      try {
        setData(parseArchive(current.result));
      } catch {
        setError('Fichier illisible ou incompatible. Choisissez l’index Cogilog préparé pour PLF DAVID.');
      }
    }
    current.onload = current.onerror = finish;
    try {
      current.readAsArrayBuffer(file);
    } catch {
      finish();
    }
  }
  return (
    <div className="archives">
      <div className="heading">
        <div>
          <h1>Archives</h1>
          <p>Cogilog de PLF DAVID, de 2018 à 2023</p>
        </div>
        {(data || busy) && (
          <button type="button" className="secondary" onClick={close}>
            <I n="x" z={16} /> {busy ? 'Annuler' : 'Fermer le fichier'}
          </button>
        )}
      </div>
      {data ? <ArchiveTables data={data} tools={tools} /> : (
        <section className="panel arc-open" aria-busy={busy}>
          <div className="arc-icon"><I n="archives" z={27} /></div>
          <h2>Consulter un fichier local</h2>
          <p>Ouvrez l’index JSON pour retrouver une facture, un avoir ou un bon de commande et consulter les totaux des journaux hors paie.</p>
          <input ref={input} hidden type="file" accept=".json,application/json" autoComplete="off" onChange={choose} />
          <button type="button" className="primary" disabled={busy} onClick={() => input.current.click()}>
            {busy ? 'Lecture en cours…' : 'Choisir un fichier JSON'}
          </button>
          {error && <p role="alert">{error}</p>}
        </section>
      )}
      <p className="arc-privacy">
        <I n="lock" z={15} />
        Le fichier reste sur cet appareil. Le CRM oublie son contenu dès que vous le fermez, quittez cette vue ou changez d’entreprise.
      </p>
    </div>
  );
}

function ArchiveTables({ data, tools }) {
  const { I, Select, ViewSwitch, Pager } = tools;
  const [mode, setMode] = useState(0);
  const [year, setYear] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const showIds = data.sales.some((sale) => sale.ids.length);
  const change = (update) => (value) => {
    setPage(0);
    update(value);
  };
  return (
    <>
      <div className="filters">
        <ViewSwitch labels={['Gestion', 'Comptabilité']} active={mode} onChange={change(setMode)} />
        <Select v={year} set={change(setYear)} items={years} n="cal" label="Année des archives" />
        {!mode && (
          <label className="field">
            <I n="search" />
            <input
              type="search" autoComplete="off" spellCheck={false} maxLength={60}
              aria-label="Rechercher dans les archives"
              placeholder={showIds ? 'Facture, avoir, commande ou ID' : 'Facture, avoir ou commande'}
              value={query} onChange={(e) => change(setQuery)(e.target.value)}
            />
          </label>
        )}
      </div>
      {mode ? (
        <Journals journals={data.journals} year={year} />
      ) : (
        <Sales rows={filterSales(data.sales, year, query)} showIds={showIds} Pager={Pager} page={page} setPage={setPage} />
      )}
    </>
  );
}

function Sales({ rows, showIds, Pager, page, setPage }) {
  return (
    <section className="panel">
      <div className="arc-title">
        <h2>Factures et avoirs</h2>
        <strong role="status">{number.format(rows.length)} référence{rows.length > 1 ? 's' : ''}</strong>
        <p>Historique partiel. Les variantes d’une pièce sont regroupées. Seuls les numéros de commande lus dans les PDF apparaissent ici.</p>
      </div>
      {rows.length ? (
        <>
          <div className="arc-grid">
            <table aria-label="Pièces de gestion">
              <thead>
                <tr>
                  <th scope="col">Année</th><th scope="col">N° de pièce</th><th scope="col">Type</th>
                  <th scope="col">Bon de commande</th>{showIds && <th scope="col">ID console</th>}
                </tr>
              </thead>
              <tbody>
                {rows.slice(page * pageSize, (page + 1) * pageSize).map((row) => (
                  <tr key={row.ref}>
                    <td>{row.year}</td><th scope="row">{row.ref.slice(2)}</th>
                    <td>{row.type === 'invoice' ? 'Facture' : 'Avoir'}</td>
                    <td>{row.orders.join(', ') || '—'}</td>
                    {showIds && <td>{row.ids.join(', ') || '—'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager n={page} set={setPage} total={rows.length} size={pageSize} />
        </>
      ) : <p className="empty">Aucune pièce ne correspond à ces critères.</p>}
    </section>
  );
}

function Amounts({ row }) {
  return (
    <>
      <td>{number.format(row.count)}</td>
      <td>{eur.format(row.debit)}</td>
      <td>{eur.format(row.credit)}</td>
    </>
  );
}
function Journals({ journals, year }) {
  const { rows, total } = journalSummary(journals, year);
  return (
    <section className="panel">
      <div className="arc-title">
        <h2>Journaux hors paie</h2>
        <p>Les débits et crédits correspondent aux mouvements cumulés des journaux sélectionnés.</p>
        {(!year || year === '2021') && (
          <p className="arc-limit">L’export de 2021 est partiel. Il s’arrête au 26 octobre pour les ventes et au 29 octobre pour la banque.</p>
        )}
        {!year && <p className="arc-limit">Aucun export comptable disponible pour 2023.</p>}
      </div>
      {total ? (
        <div className="arc-grid">
          <table className="arc-journals" aria-label="Agrégats comptables hors paie">
            <thead>
              <tr>
                <th scope="col">Année</th><th scope="col">Journal</th><th scope="col">Lignes</th>
                <th scope="col">Débit</th><th scope="col">Crédit</th>
              </tr>
            </thead>
            <tbody>
              <tr className="arc-total"><th scope="row" colSpan={2}>Total hors paie</th><Amounts row={total} /></tr>
              {rows.map((row) => (
                <tr key={row.year + row.code}>
                  <td>{row.year}</td><th scope="row">{row.code}</th><Amounts row={row} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty" role="status">
          {year === '2023' ? 'Aucun export comptable disponible pour 2023.' : 'Aucun journal pour cette sélection.'}
        </p>
      )}
    </section>
  );
}
