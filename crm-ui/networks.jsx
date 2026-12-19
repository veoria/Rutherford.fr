import { useEffect, useState } from 'react';
import { dealRoleChoices, partyOptions } from './contacts';
import './networks.css';

const titles = { ...dealRoleChoices, end: 'Client final' };
const order = ['distributor', 'reseller', 'referrer', 'direct', 'end'];
const has = (roles, k) => roles.some((x) => x.role === k || (k === 'end' && x.role === 'direct'));
const count = (n) => n.toLocaleString('fr-FR');
const roleName = (p) => p.name || (p.entity === 'org' ? 'Organisation' : 'Contact') + ' #' + p.id;
const fold = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const companyName = (b) => (b === 'R' ? 'Rutherford' : 'VEORIA');

function useNetworks(brand, version, orgId) {
  const [retry, R] = useState(0),
    [result, set] = useState(null);
  const key = JSON.stringify([brand, version, orgId, retry]);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    async function load(b) {
      const response = await fetch('/admin/crm/parties', {
        method: 'POST',
        headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
        cache: 'no-store',
        credentials: 'same-origin',
        mode: 'same-origin',
        redirect: 'error',
        signal: controller.signal,
        body: JSON.stringify({ brand: b, action: 'list', orgId }),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!Array.isArray(data?.items)) throw Error();
      return data.items.map((x) => ({ ...x, b }));
    }
    Promise.all((brand === 'A' ? ['R', 'V'] : [brand]).map(load))
      .then((rows) => {
        if (live) set({ key, index: new Map(rows.flat().map((x) => [x.b + '-' + x.deal, x])) });
      })
      .catch(() => {
        if (live) set({ key, error: true });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [key]);
  return { retry: () => R((n) => n + 1), ...(result?.key === key ? result : {}) };
}
function Failure({ retry }) {
  return (
    <div className="nw-alert" role="alert">
      Impossible de charger les rôles.{' '}
      <button className="all" onClick={retry}>
        Réessayer
      </button>
    </div>
  );
}
function Badges({ parties }) {
  return (
    <div className="nw-links">
      {order.flatMap((k) =>
        parties
          .filter((x) => x.role === k)
          .map((x) => (
            <span data-kind={k} key={k + x.entity + x.id}>
              <i />
              {titles[k]}
              <b>
                {roleName(x)}
                {x.missing ? ' · à vérifier' : ''}
              </b>
            </span>
          )),
      )}
    </div>
  );
}

export function OrgRoles({ brand, orgId, deals, version, open }) {
  const { index, retry, error } = useNetworks(brand, version, orgId);
  const [more, setMore] = useState(false);
  if (error) return <Failure retry={retry} />;
  if (!index?.size) return null;
  const matches = deals.filter((d) => index.has(d.b + '-' + d.id));
  if (!matches.length) return null;
  return (
    <section className="nw-org">
      <h2>Rôles dans les affaires</h2>
      {matches.slice(0, more ? matches.length : 4).map((d) => (
        <button key={d.b + '-' + d.id} onClick={() => open(d)}>
          <small>
            {companyName(d.b)} · Affaire #{d.id}
          </small>
          <b>{d.t}</b>
          <Badges parties={index.get(d.b + '-' + d.id).parties} />
        </button>
      ))}
      {matches.length > 4 && (
        <button className="all" onClick={() => setMore(!more)}>
          {more ? 'Réduire' : 'Voir les ' + count(matches.length) + ' affaires'}
        </button>
      )}
    </section>
  );
}

export function Networks({ brand, deals, version, open, proper, showContacts, tools }) {
  const { index, error, retry } = useNetworks(brand, version);
  const [q, Q] = useState(''),
    [mode, M] = useState(''),
    [via, setVia] = useState(''),
    [page, P] = useState(0),
    [state, S] = useState(''),
    [year, Y] = useState('');
  const { Field, Select, Pager, Badge, B, I } = tools;
  function change(f) {
    return (v) => {
      P(0);
      f(v);
    };
  }
  const partners = new Map();
  const keyOf = (b, p) => [b, p.role, p.entity, p.id].join(':');
  for (const entry of index?.values() || []) {
    for (const p of entry.parties) {
      if (p.missing || ['direct', 'end'].includes(p.role)) continue;
      const key = keyOf(entry.b, p);
      partners.set(key, { ...p, brand: entry.b, key });
    }
  }
  const options = Object.entries(partyOptions([...partners.values()], brand === 'A', via)).sort((a, b) =>
    a[1].localeCompare(b[1], 'fr'),
  );
  const years = [...new Set(deals.map((d) => d.a?.slice(0, 4)).filter(Boolean))].sort().reverse();
  const all = deals
    .filter((d) => (!state || state === d.s) && (!year || d.a?.slice(0, 4) === year))
    .map((d) => ({ d, parties: index?.get(d.b + '-' + d.id)?.parties || [] }));
  const words = fold(q).split(' ').filter(Boolean);
  const base = all.filter(({ d, parties }) => {
    if (via && !parties.some((p) => !p.missing && keyOf(d.b, p) === via)) return false;
    if (!q) return true;
    const text = fold(
      [d.key, d.t, d.id, proper(d), ...parties.flatMap((p) => [p.name, p.orgName])].join(' '),
    );
    return words.every((w) => text.includes(w));
  });
  const filters = [
    ['', 'Toutes les affaires'],
    ['blank', 'Sans rôle confirmé'],
    ['assigned', 'Avec rôles'],
    ...Object.entries(dealRoleChoices),
  ];
  const matches = (a, k) => !k || (k === 'blank' ? !a.length : k === 'assigned' ? !!a.length : has(a, k));
  const rows = base.filter((x) => matches(x.parties, mode));
  const from = Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1));
  const target = via ? via[0] : brand;
  const selected = order.includes(mode) && target !== 'A';
  const endUsers = via && (!mode || mode === 'assigned') && rows.some((x) => has(x.parties, 'end'));
  return (
    <div className="nw-main">
      <div className="heading">
        <div>
          <h1>Circuits de vente</h1>
          <p>Une ligne par affaire · Rôles confirmés dans le CRM</p>
        </div>
        <button className="secondary" onClick={retry}>
          Actualiser
        </button>
      </div>
      <div className="nw-filters">
        <Field q={q} set={change(Q)} hint="Affaire, organisation, apporteur…" />
        <Select v={mode} set={change(M)} items={filters} label="Rôle confirmé" />
        {options.length > 0 && (
          <Select
            cls="nw-via"
            v={via}
            set={change(setVia)}
            items={[['', 'Tous les partenaires'], ...options]}
            label="Partenaire de l’affaire"
          />
        )}
        <Select
          v={state}
          set={change(S)}
          items={[
            ['', 'Tous les statuts'],
            ['won', 'Gagnées'],
            ['open', 'Ouvertes'],
            ['lost', 'Perdues'],
          ]}
          label="Statut de l’affaire"
        />
        <Select
          v={year}
          set={change(Y)}
          items={[['', 'Toutes les années'], ...years.map((y) => [y, y])]}
          label="Année de création"
        />
      </div>
      {error ? (
        <Failure retry={retry} />
      ) : !index ? (
        <p role="status">Chargement des circuits…</p>
      ) : (
        <>
          <div className="nw-metrics panel">
            {order.map((k) => (
              <button
                key={k}
                data-kind={k}
                aria-pressed={mode === k}
                onClick={() => change(M)(mode === k ? '' : k)}
              >
                <span>
                  <i />
                  {titles[k]}
                </span>
                <b>{count(base.filter((x) => has(x.parties, k)).length)}</b>
              </button>
            ))}
          </div>
          <p className="nw-help">
            Chaque compteur indique le nombre d’affaires avec ce rôle. Un client direct achète sans
            distributeur ni revendeur et compte aussi comme client final. Un apporteur peut intervenir dans
            les deux cas.
          </p>
          <section className="nw-ledger panel">
            <div className="nw-bar">
              <strong>
                {count(rows.length)} {rows.length > 1 ? 'affaires' : 'affaire'}
              </strong>
              {(selected || endUsers) && !year && !state && !q && rows.length > 0 ? (
                <button
                  className="all"
                  onClick={() =>
                    showContacts(target, {
                      dealRole: endUsers ? 'end' : mode,
                      ...(via ? { viaParty: via } : {}),
                    })
                  }
                >
                  {endUsers ? 'Voir les clients finaux' : 'Voir les contacts de ce rôle'} <I n="right" />
                </button>
              ) : (
                <small>Ouvre une affaire pour attribuer ses rôles.</small>
              )}
            </div>
            {!rows.length && <div className="empty">Aucune affaire avec ces critères.</div>}
            {rows.slice(from * 20, from * 20 + 20).map(({ d, parties }) => (
              <button className="nw-entry" key={d.b + '-' + d.id} onClick={() => open(d)}>
                <span className="nw-ident">
                  <span>
                    <B b={d.b} />
                    <small>
                      #{d.id} · {d.a?.slice(0, 4)}
                    </small>
                    <Badge d={d} />
                  </span>
                  <b className="cut">{proper(d)}</b>
                  <small className="cut">{d.t}</small>
                </span>
                {parties.length ? (
                  <Badges parties={parties} />
                ) : (
                  <span className="nw-blank">＋ Attribuer les rôles</span>
                )}
                <I n="right" z={16} />
              </button>
            ))}
            <Pager n={from} set={P} total={rows.length} />
          </section>
        </>
      )}
    </div>
  );
}
