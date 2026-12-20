import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../components/reseller-print';
import './deal-parties.css';

const roles = {
  distributor: 'Distributeur',
  reseller: 'Revendeur',
  referrer: 'Apporteur d’affaires',
  direct: 'Client direct',
  end: 'Client final',
};
const limit = 30;
const keyOf = ({ role, entity, id }) => [role, entity, id].join('/');
const identity = ({ role, entity, id }) => ({ role, entity, id });
const saveErrors = ['conflict', 'invalid', 'incompatible'];
const reviewStatus = { pending: 'À vérifier', approved: 'Validée', dismissed: 'Écartée' };
const normalizeName = (name) => (name || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr');
function validName(name) {
  return (
    typeof name === 'string' &&
    name.trim().length > 0 &&
    name.length <= 125 &&
    !/[@<>\u0000-\u001f\u007f\ud800-\udfff]|https?:\/\/|www\.|(?:\d[ .()+-]*){8}/iu.test(name)
  );
}
const routed = (role) => role === 'distributor' || role === 'reseller';
const incompatible = (draft, role) =>
  draft.some((p) => (role === 'direct' ? routed(p.role) : routed(role) && p.role === 'direct'));
function existingRole(draft, actor) {
  const final = (role) => role === 'direct' || role === 'end';
  return draft.find(
    (p) =>
      ((p.entity === actor.entity && String(p.id) === String(actor.id)) ||
        ((p.entity === 'label' || actor.entity === 'label') &&
          p.entity !== 'person' &&
          actor.entity !== 'person' &&
          normalizeName(p.name) &&
          normalizeName(p.name) === normalizeName(actor.name))) &&
      (p.role === actor.role || (final(p.role) && final(actor.role))),
  )?.role;
}
const accessDenied = (error) => error === 401 || error === 403;

function validReview(result, deal) {
  const proposal = result?.proposal;
  const validId = (id) => Number.isSafeInteger(id) && id > 0;
  const names = (items) =>
    Array.isArray(items) &&
    items.every((p) => p && Object.hasOwn(roles, p.role) && typeof p.name === 'string' && !!p.name.trim());
  return (
    result?.deal === deal &&
    validId(result.version) &&
    Object.hasOwn(reviewStatus, result.status) &&
    result.parties.every((p) => ['org', 'person'].includes(p.entity) && validId(p.id)) &&
    names(result.labels) &&
    names(proposal?.suggestions) &&
    proposal.suggestions.every((p) => (p.id == null || validId(p.id)) && typeof p.source === 'string') &&
    [proposal.warnings, proposal.sources, proposal.references].every(
      (values) => Array.isArray(values) && values.every((text) => typeof text === 'string'),
    )
  );
}

async function request(brand, deal, action, params, controller, review = false) {
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(review ? '/admin/crm/reviews' : '/admin/crm/parties', {
      method: 'POST',
      headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      mode: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      body: JSON.stringify({ brand, deal, action, ...params }),
      signal: controller.signal,
    });
    if (accessDenied(response.status)) throw response.status;
    const result = await response.json().catch(() => null);
    if (saveErrors.includes(result?.error)) throw result.error;
    if (response.status === 409) throw 'conflict';
    if (!response.ok || result?.error) throw response.status;
    if (review && action === 'get' && result?.item === null) return null;
    if (action === 'search') {
      if (!Array.isArray(result?.results)) throw 'invalid';
    } else if (
      !Number.isInteger(result?.revision) ||
      !Array.isArray(result.parties) ||
      result.parties.some((p) => !Object.hasOwn(roles, p.role))
    )
      throw action === 'decide' ? 'unconfirmed' : 'invalid';
    if (review && (!validReview(result, deal) || (action === 'decide' && result.status !== params.status)))
      throw 'unconfirmed';
    return result;
  } finally {
    clearTimeout(timeout);
  }
}

function Actor({ actor, current = false, hint }) {
  const person = actor.entity === 'person';
  const fallback = person ? 'Personne' : 'Organisation';
  return (
    <>
      <span className="dp-icon" aria-hidden="true">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d={
              person
                ? 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0'
                : 'M5 21V3h14v18M3 21h18M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-6h4v6'
            }
          />
        </svg>
      </span>
      <span className="dp-who">
        <strong>{actor.name || fallback + ' #' + actor.id}</strong>
        {actor.entity === 'label' ? (
          <small>Nom seul · hors annuaire</small>
        ) : actor.missing ? (
          <small className="dp-missing">Fiche indisponible</small>
        ) : current ? (
          <small>Organisation de l’affaire</small>
        ) : (
          person && <small>{actor.orgName || 'Personne sans organisation renseignée'}</small>
        )}
        {hint && <small className="dp-missing">{hint}</small>}
      </span>
    </>
  );
}

function Picker({ deal, organization, draft, add, saving, onDenied, review = false, replacing }) {
  const [role, setRole] = useState(replacing?.role || draft[0]?.role || 'distributor');
  const [text, setText] = useState(replacing?.name || '');
  const [match, setMatch] = useState(null);
  const [attempt, retry] = useState(0);
  const q = text.trim().slice(0, 120);
  const label = { role, entity: 'label', name: text.trim() };
  const input = useRef(null);
  useEffect(() => {
    if (replacing) input.current?.focus();
  }, [replacing]);
  const current = organization?.id
    ? { entity: 'org', id: organization.id, name: organization.name, linked: true }
    : null;
  const full = draft.length >= limit;
  const blocked = incompatible(draft, role);
  useEffect(() => {
    if (q.length < 2 || saving || full || blocked) return;
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { results } = await request(deal.b, deal.id, 'search', { q }, controller);
        if (active) setMatch({ q, results });
      } catch (error) {
        if (!active) return;
        if (accessDenied(error)) onDenied(error);
        else setMatch({ q, error: true });
      }
    }, 260);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [deal.b, deal.id, q, saving, full, blocked, attempt, onDenied]);
  function choice(actor, isCurrent = false) {
    const party = { ...actor, role };
    const key = keyOf(party);
    const existing = existingRole(draft, party);
    const exists = !!existing;
    const hint =
      existing && existing !== role
        ? existing === 'direct'
          ? 'Déjà client direct, donc inclus dans les clients finaux.'
          : 'Retire d’abord le rôle de client final pour le remplacer par client direct.'
        : '';
    return (
      <button
        type="button"
        className={'dp-choice' + (isCurrent ? ' dp-current' : '')}
        key={key}
        disabled={exists || saving || full}
        aria-label={
          (hint || (exists ? 'Déjà ajouté' : 'Ajouter')) +
          ' · ' +
          (actor.name || actor.id) +
          ' · ' +
          roles[role]
        }
        onClick={() => {
          add(party);
          if (review) setText('');
        }}
      >
        <Actor actor={actor} current={isCurrent} hint={hint} />
        <span className="dp-add">
          {hint ? null : exists ? 'Ajouté' : isCurrent ? 'Ajouter' : null}
          <Icon name={exists ? 'check' : 'plus'} />
        </span>
      </button>
    );
  }
  const matches = match?.q === q ? match : null;
  return (
    <div className="dp-picker">
      <div className="dp-roles" role="group" aria-label="Rôle à attribuer">
        {Object.entries(roles).map(([id, label]) => (
          <button
            type="button"
            key={id}
            disabled={saving}
            data-role={id}
            aria-pressed={id === role}
            onClick={() => setRole(id)}
          >
            <span className="dp-dot" />
            {label}
          </button>
        ))}
      </div>
      <small className="dp-definition">
        Un client direct est aussi un client final. Il achète sans distributeur ni revendeur.
      </small>
      {blocked ? (
        <div role="status" className="dp-note">
          {role === 'direct'
            ? 'Retire les distributeurs et les revendeurs de cette affaire avant d’ajouter un client direct.'
            : 'Retire le rôle de client direct avant d’ajouter un distributeur ou un revendeur.'}
        </div>
      ) : full ? (
        <div role="status" className="dp-note">
          Les 30 affectations sont utilisées. Retire un acteur avant d’en ajouter un autre.
        </div>
      ) : (
        <>
          {current && choice(current, true)}
          <div className="dp-search">
            <Icon name="search" size={17} />
            <input
              ref={input}
              type="search"
              aria-label="Rechercher une personne ou une organisation"
              placeholder="Personne ou organisation…"
              autoComplete="off"
              maxLength={review ? 125 : 100}
              spellCheck={false}
              disabled={saving}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                if (event.target.value.trim() !== q) setMatch(null);
              }}
            />
          </div>
          {q.length === 1 && <small role="status">Saisis au moins deux caractères.</small>}
          {q.length >= 2 && (
            <div className="dp-results">
              {!matches ? (
                <small role="status">Recherche en cours…</small>
              ) : matches.error ? (
                <div className="dp-notice" role="alert">
                  Recherche indisponible.
                  <button
                    type="button"
                    className="dp-link"
                    disabled={saving}
                    onClick={() => {
                      setMatch(null);
                      retry((n) => n + 1);
                    }}
                  >
                    Réessayer
                  </button>
                </div>
              ) : matches.results.length ? (
                matches.results.map((actor) => choice(actor))
              ) : (
                <small role="status">Aucune fiche trouvée.</small>
              )}
            </div>
          )}
          {review && !replacing && (
            <div className="dp-manual">
              <small>
                Société absente de l’annuaire ? Saisis son nom ci-dessus. Aucune fiche ne sera créée.
              </small>
              {!!text.trim() &&
                (validName(label.name) ? (
                  <button
                    type="button"
                    className="dp-link"
                    disabled={saving || !!existingRole(draft, label)}
                    onClick={() => {
                      add(label);
                      setText('');
                    }}
                  >
                    <Icon name="plus" /> Ajouter le nom sans fiche
                  </button>
                ) : (
                  <small role="alert">Indique uniquement le nom de la société, sans coordonnées.</small>
                ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Groups({ parties, deal, showContacts, openOrg, editing, remove, saving }) {
  return Object.entries(roles).map(([role, label]) => {
    const group = parties.filter((p) => p.role === role);
    if (!group.length) return null;
    return (
      <div className="dp-group" key={role} data-role={role}>
        <div className="dp-row">
          <strong className="dp-label">
            <span className="dp-dot" />
            {label}
            {group.length > 1 && <small>· {group.length}</small>}
          </strong>
          {!editing && showContacts && group.some((p) => p.entity !== 'label') && (
            <button
              className="dp-link"
              type="button"
              aria-label={'Contacts · ' + label}
              onClick={() => showContacts(deal.b, { dealRole: role, linkedDeal: String(deal.id) })}
            >
              Contacts <Icon name="next" size={13} />
            </button>
          )}
        </div>
        {group.map((actor) => {
          const linked = !editing && actor.entity === 'org' && actor.linked && !actor.missing && openOrg;
          return (
            <div className="dp-assigned" key={keyOf(actor)}>
              {linked ? (
                <button className="dp-open" type="button" onClick={() => openOrg(actor.id)}>
                  <Actor actor={actor} />
                  <Icon name="next" size={15} />
                </button>
              ) : (
                <Actor actor={actor} />
              )}
              {editing && (
                <button
                  type="button"
                  className="dp-remove"
                  disabled={saving}
                  aria-label={'Retirer ' + (actor.name || actor.id) + ' · ' + label}
                  onClick={() => remove(actor)}
                >
                  <Icon name="close" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  });
}

function Proposal({ review, suggestions, draft, add, disabled }) {
  const { warnings, sources, references, year, shared } = review.proposal;
  const pending = review.status === 'pending';
  return (
    <details className="dp-proposal" open={pending || undefined}>
      <summary>
        <span>
          {pending ? 'Proposition à vérifier' : 'Proposition initiale'}
          {year ? ' · ' + year : ''}
        </span>
        <Icon name="down" />
      </summary>
      <div className="dp-evidence">
        {!!references.length && (
          <div className="dp-references" aria-label="Références">
            {references.map((ref, i) => (
              <span key={i}>{ref}</span>
            ))}
          </div>
        )}
        {shared && (
          <div className="dp-note">
            Commande partagée entre plusieurs affaires. Vérifie les rôles pour cette affaire uniquement.
          </div>
        )}
        {warnings.map((warning, i) => (
          <div key={i} className="dp-note">
            {warning}
          </div>
        ))}
        {!suggestions.length && (
          <small>Aucun rôle suggéré. Vérifie les sources avant de compléter les rôles.</small>
        )}
        {suggestions.map((p, index) => {
          const included = draft && existingRole(draft, p);
          return (
            <div className="dp-suggestion" key={index} data-role={p.role}>
              <span className="dp-label">
                <span className="dp-dot" />
                {roles[p.role]}
              </span>
              <span className="dp-who">
                <strong>{p.name}</strong>
                <small>
                  {p.entity === 'label' ? 'Hors annuaire' : 'Organisation #' + p.id}
                  {p.source && ' · ' + p.source}
                </small>
              </span>
              {draft && !included && (
                <button
                  type="button"
                  className="dp-link"
                  disabled={disabled || draft.length >= limit}
                  aria-label={'Reprendre la suggestion · ' + p.name + ' · ' + roles[p.role]}
                  onClick={() => add(p)}
                >
                  <Icon name="plus" /> Reprendre
                </button>
              )}
            </div>
          );
        })}
        {!!sources.length && <small className="dp-origins">Sources · {sources.join(' · ')}</small>}
      </div>
    </details>
  );
}

function ReviewPanel({
  review,
  deal,
  organization,
  showContacts,
  openOrg,
  busy,
  error,
  onDenied,
  decide,
  reload,
  clear,
}) {
  const [draft, setDraft] = useState(null);
  const [linking, setLinking] = useState(null);
  const [adding, setAdding] = useState(false);
  const next = useRef(0);
  const current = [
    ...review.parties,
    ...review.labels.map(({ role, name }, i) => ({ role, name, entity: 'label', id: 'existing-' + i })),
  ];
  const pending = review.status === 'pending';
  const suggestions = review.proposal.suggestions.map(({ role, name, id, source }, i) => ({
    role,
    name,
    source,
    entity: id ? 'org' : 'label',
    id: id || 'suggested-' + i,
  }));
  const stale = error === 'conflict' || error === 'unknown';
  const disabled = busy || stale;
  const replacing = draft?.find((p) => p.row === linking);
  const conflict = draft?.some(
    (actor, i) => incompatible(draft, actor.role) || existingRole(draft.slice(0, i), actor),
  );
  const badName = draft?.some((p) => p.entity === 'label' && !validName(p.name));
  const blocked = !draft?.length || draft.length > limit || conflict || badName || !!replacing;
  function edit() {
    clear();
    const rows = current.map((p) => ({ ...p, row: ++next.current, recorded: true }));
    // Après décision, toujours repartir de la sélection enregistrée, y compris après réouverture.
    if (pending && review.version === 1) {
      for (const p of suggestions) {
        if (!existingRole(rows, p)) rows.push({ ...p, row: ++next.current });
      }
    }
    setDraft(rows);
    setAdding(!rows.length);
  }
  function change(rows) {
    clear();
    setDraft(rows);
  }
  function add(party) {
    if (disabled || !draft) return;
    const row = ++next.current;
    const actor = { ...party, row, id: party.id ?? 'manual-' + row };
    if (draft.length >= limit || existingRole(draft, actor)) return;
    change([...draft, actor]);
  }
  function replace(actor, updated) {
    setLinking(null);
    change(draft.map((p) => (p === actor ? { ...updated, row: actor.row } : p)));
  }
  function approve() {
    if (blocked || disabled) return;
    decide(
      'approved',
      draft.filter((p) => p.entity !== 'label').map(identity),
      draft.filter((p) => p.entity === 'label').map((p) => ({ role: p.role, name: p.name.trim() })),
    );
  }
  const problem = stale
    ? error === 'conflict'
      ? 'Cette affaire ou sa proposition a changé. Recharge les données avant de refaire ta sélection.'
      : 'Décision non confirmée. Recharge les données pour vérifier son enregistrement.'
    : conflict || error === 'incompatible'
      ? 'Vérifie les doublons. Un client direct est déjà client final et exclut tout distributeur ou revendeur.'
      : badName
        ? 'Chaque nom doit désigner une société, sans coordonnées, URL ni identifiant long.'
        : draft?.length > limit
          ? 'Retire des rôles pour respecter la limite de 30 par affaire.'
          : error
            ? 'Décision refusée. Vérifie les rôles et les noms sélectionnés.'
            : '';
  return (
    <section className="dp-root dp-review" aria-label="Rôles de l’affaire" aria-busy={busy}>
      <div className="dp-row">
        <h2>Rôles de l’affaire</h2>
        <span role="status" className="dp-status" data-status={review.status}>
          {review.status === 'approved' && <Icon name="check" size={14} />}
          {reviewStatus[review.status]}
        </span>
      </div>
      {!draft && (
        <>
          <small className="dp-source">
            {current.length ? 'Rôles enregistrés pour cette affaire.' : 'Aucun rôle enregistré.'} Pipedrive
            reste inchangé.
          </small>
          <Groups parties={current} deal={deal} showContacts={showContacts} openOrg={openOrg} />
        </>
      )}
      <Proposal review={review} suggestions={suggestions} draft={draft} add={add} disabled={disabled} />
      {draft && (
        <>
          <div className="dp-row dp-subhead">
            <h3>Sélection à valider</h3>
            <small>
              {draft.length} / {limit}
            </small>
          </div>
          <small className="dp-source">
            Les rôles existants sont conservés sauf si tu les modifies ou les retires.
          </small>
          {draft.map((actor) => {
            const nameOnly = actor.entity === 'label';
            const title = actor.name || (nameOnly ? 'Société' : '#' + actor.id);
            return (
              <div className="dp-edit" key={actor.row} data-role={actor.role}>
                <div className="dp-editline">
                  <div className="dp-rolebox">
                    <span className="dp-dot" />
                    <select
                      aria-label={'Rôle de ' + title}
                      value={actor.role}
                      disabled={disabled}
                      onChange={(e) => replace(actor, { ...actor, role: e.target.value })}
                    >
                      {Object.entries(roles).map(([v, text]) => (
                        <option value={v} key={v}>
                          {text}
                        </option>
                      ))}
                    </select>
                  </div>
                  <small>{actor.recorded ? 'Enregistré' : actor.source ? 'Suggestion' : 'Ajout'}</small>
                  <button
                    type="button"
                    className="dp-remove"
                    disabled={disabled}
                    aria-label={'Retirer ' + title + ' · ' + roles[actor.role]}
                    onClick={() => {
                      if (actor === replacing) setLinking(null);
                      change(draft.filter((p) => p !== actor));
                    }}
                  >
                    <Icon name="close" />
                  </button>
                </div>
                {nameOnly ? (
                  <>
                    <input
                      type="text"
                      className="dp-name"
                      maxLength={125}
                      autoComplete="off"
                      spellCheck={false}
                      aria-label={'Nom hors annuaire · ' + roles[actor.role]}
                      placeholder="Nom de la société"
                      value={actor.name}
                      aria-invalid={!validName(actor.name)}
                      disabled={disabled}
                      onChange={(e) => replace(actor, { ...actor, name: e.target.value })}
                    />
                    <div className="dp-row dp-labeltools">
                      <small>Nom seul · aucune fiche créée</small>
                      <button
                        type="button"
                        className="dp-link"
                        disabled={disabled}
                        aria-expanded={replacing === actor}
                        onClick={() => {
                          setAdding(false);
                          setLinking(replacing === actor ? null : actor.row);
                        }}
                      >
                        <Icon name="search" size={14} />
                        {replacing === actor ? 'Garder le nom' : 'Lier une fiche'}
                      </button>
                    </div>
                    {replacing === actor && !stale && (
                      <Picker
                        deal={deal}
                        organization={organization}
                        review
                        replacing={actor}
                        draft={draft.filter((p) => p !== actor)}
                        add={(p) => replace(actor, p)}
                        saving={busy}
                        onDenied={onDenied}
                      />
                    )}
                  </>
                ) : (
                  <div className="dp-assigned">
                    <Actor actor={actor} />
                  </div>
                )}
              </div>
            );
          })}
          {!stale && (
            <>
              <button
                type="button"
                className="dp-link dp-toggle"
                disabled={busy || draft.length >= limit}
                aria-expanded={adding}
                onClick={() => {
                  setLinking(null);
                  setAdding(!adding);
                }}
              >
                <Icon name={adding ? 'close' : 'plus'} />
                {adding ? 'Fermer la recherche' : 'Ajouter un rôle'}
              </button>
              {adding && (
                <Picker
                  deal={deal}
                  organization={organization}
                  draft={draft}
                  review
                  add={add}
                  saving={busy}
                  onDenied={onDenied}
                />
              )}
            </>
          )}
        </>
      )}
      <div className={'dp-actions' + (draft ? '' : ' dp-decisions')}>
        {problem && (
          <div className="dp-notice" role="alert">
            {problem}
          </div>
        )}
        {stale ? (
          <button type="button" className="dp-cancel" disabled={busy} onClick={reload}>
            Recharger l’affaire
          </button>
        ) : draft ? (
          <>
            <small>
              {!draft.length
                ? 'Ajoute au moins un rôle.'
                : replacing
                  ? 'Choisis une fiche ou garde le nom.'
                  : 'La validation enregistre uniquement cette sélection.'}
            </small>
            <button
              type="button"
              className="dp-cancel"
              disabled={busy}
              onClick={() => {
                clear();
                setDraft(null);
                setLinking(null);
              }}
            >
              Annuler
            </button>
            <button type="button" className="dp-save" disabled={busy || blocked} onClick={approve}>
              {busy ? 'Enregistrement…' : 'Valider les rôles'}
            </button>
          </>
        ) : pending ? (
          <>
            <button type="button" className="dp-cancel" disabled={busy} onClick={() => decide('dismissed')}>
              Écarter
            </button>
            <button type="button" className="dp-save" disabled={busy} onClick={edit}>
              Vérifier et corriger
            </button>
          </>
        ) : (
          <>
            <button type="button" className="dp-cancel" disabled={busy} onClick={() => decide('pending')}>
              Rouvrir
            </button>
            {review.status === 'approved' && (
              <button type="button" className="dp-save" disabled={busy} onClick={edit}>
                Corriger les rôles
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function RolesPanel({ deal, organization, showContacts, openOrg, onSaved }) {
  const [snapshot, setSnapshot] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const active = useRef(null);
  const onDenied = useCallback((status) => {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setSnapshot(null);
    setDraft(null);
    setSaved(false);
    setError(status);
  }, []);
  const sync = useCallback(
    async (action, params) => {
      if (active.current) return;
      const controller = new AbortController();
      active.current = controller;
      setBusy(true);
      setSaved(false);
      setError(null);
      try {
        const [parties, review] = await Promise.all([
          action !== 'decide' && request(deal.b, deal.id, action, params, controller),
          deal.b === 'R' && action !== 'save' && request('R', deal.id, action, params, controller, true),
        ]);
        if (active.current !== controller) return;
        if (review && parties && review.revision !== parties.revision) throw 'conflict';
        setSnapshot(review || parties);
        setDraft(null);
        setSaved(action === 'save');
        return true;
      } catch (cause) {
        if (active.current !== controller) return;
        controller.abort();
        if (accessDenied(cause)) onDenied(cause);
        else setError(action === 'get' ? 'load' : saveErrors.includes(cause) ? cause : 'unknown');
      } finally {
        if (active.current === controller) {
          active.current = null;
          setBusy(false);
        }
      }
    },
    [deal.b, deal.id, onDenied],
  );
  useEffect(() => {
    sync('get');
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [sync]);
  if (snapshot?.proposal) {
    return (
      <ReviewPanel
        key={snapshot.version + '-' + snapshot.status + '-' + snapshot.revision}
        review={snapshot}
        deal={deal}
        organization={organization}
        showContacts={showContacts}
        openOrg={openOrg}
        busy={busy}
        error={error}
        onDenied={onDenied}
        clear={() => setError(null)}
        reload={() => {
          setSnapshot(null);
          sync('get');
        }}
        decide={async (status, parties = [], labels = []) => {
          const { version, revision } = snapshot;
          if (await sync('decide', { status, version, revision, parties, labels })) onSaved?.();
        }}
      />
    );
  }
  const editing = draft !== null;
  const parties = draft ?? snapshot?.parties ?? [];
  const dirty =
    editing &&
    (snapshot.parties.length !== draft.length ||
      draft.some((actor) => !snapshot.parties.some((p) => keyOf(p) === keyOf(actor))));
  const reload = error === 'conflict' || error === 'unknown' || error === 'load';
  const invalidRoles =
    editing &&
    draft.some((actor, i) => incompatible(draft, actor.role) || existingRole(draft.slice(0, i), actor));
  function add(actor) {
    setDraft((previous) =>
      !previous ||
      previous.length >= limit ||
      incompatible(previous, actor.role) ||
      existingRole(previous, actor)
        ? previous
        : [...previous, actor],
    );
    if (error === 'invalid' || error === 'incompatible') setError(null);
  }
  function remove(actor) {
    setDraft((previous) => previous?.filter((p) => keyOf(p) !== keyOf(actor)) ?? null);
    if (error === 'invalid' || error === 'incompatible') setError(null);
  }
  async function save() {
    if (!dirty || busy || reload || invalidRoles) return;
    if (await sync('save', { revision: snapshot.revision, parties: draft.map(identity) })) onSaved?.();
  }
  function cancel() {
    setDraft(null);
    setError(null);
    if (reload) {
      setSnapshot(null);
      sync('get');
    }
  }
  return (
    <section className="dp-root" aria-label="Rôles de l’affaire">
      <div className="dp-row">
        <h2>Rôles de l’affaire</h2>
        {snapshot &&
          (editing ? (
            <small role="status">
              {parties.length} / {limit}
            </small>
          ) : (
            <button
              type="button"
              className="dp-link"
              disabled={busy}
              onClick={() => {
                setSaved(false);
                setDraft(snapshot.parties);
              }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4" />
              </svg>
              Gérer les rôles
            </button>
          ))}
      </div>
      {!snapshot && busy && <small role="status">Chargement des rôles…</small>}
      {snapshot && (
        <>
          <small className="dp-source">
            {!editing && !parties.length && 'Aucun rôle attribué. '}
            {editing && !reload ? 'Choisis un rôle, puis ajoute une ou plusieurs fiches. ' : ''}
            Ces rôles sont propres à cette affaire. Pipedrive reste inchangé.
          </small>
          {editing && !reload && (
            <Picker
              deal={deal}
              organization={organization}
              draft={draft}
              add={add}
              saving={busy}
              onDenied={onDenied}
            />
          )}
          <Groups
            parties={parties}
            deal={deal}
            showContacts={showContacts}
            openOrg={openOrg}
            editing={editing}
            remove={remove}
            saving={busy || reload}
          />
          {saved && (
            <small role="status" className="dp-saved">
              <Icon name="check" />
              Rôles enregistrés.
            </small>
          )}
        </>
      )}
      <div className={editing ? 'dp-actions' : undefined}>
        {(error || invalidRoles) && (
          <div className="dp-notice" role="alert">
            {accessDenied(error)
              ? 'Accès refusé ou session expirée.'
              : error === 'load'
                ? 'Impossible de charger les rôles.'
                : error === 'conflict'
                  ? 'Les rôles ont changé depuis l’ouverture de cette affaire. Tes modifications n’ont pas été enregistrées.'
                  : error === 'incompatible' || invalidRoles
                    ? 'Retire les rôles incompatibles. Un client direct exclut les distributeurs et les revendeurs sur cette affaire. Une même fiche ne doit pas cumuler client direct et client final.'
                    : error === 'invalid'
                      ? 'Enregistrement refusé. Vérifie les fiches et les rôles sélectionnés.'
                      : 'Impossible de confirmer l’enregistrement. Recharge les rôles pour vérifier.'}
            {!editing && (
              <button type="button" className="dp-link" onClick={() => sync('get')}>
                Réessayer
              </button>
            )}
          </div>
        )}
        {editing && (
          <>
            <small>
              {dirty
                ? 'Fermer la fiche effacera les modifications non enregistrées.'
                : 'Seules les modifications enregistrées seront conservées.'}
            </small>
            <button type="button" className="dp-cancel" disabled={busy} onClick={cancel}>
              {reload ? 'Annuler et recharger' : 'Annuler'}
            </button>
            {!reload && (
              <button
                type="button"
                className="dp-save"
                disabled={busy || !dirty || invalidRoles}
                onClick={save}
              >
                {busy ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export function DealParties(props) {
  return <RolesPanel key={props.deal.b + '-' + props.deal.id} {...props} />;
}
