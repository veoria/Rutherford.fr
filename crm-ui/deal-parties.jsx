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
const routed = (role) => role === 'distributor' || role === 'reseller';
const incompatible = (draft, role) =>
  draft.some((p) => (role === 'direct' ? routed(p.role) : routed(role) && p.role === 'direct'));
function existingRole(draft, actor) {
  const final = (role) => role === 'direct' || role === 'end';
  return draft.find(
    (p) =>
      p.entity === actor.entity &&
      String(p.id) === String(actor.id) &&
      (p.role === actor.role || (final(p.role) && final(actor.role))),
  )?.role;
}
const accessDenied = (error) => error === 401 || error === 403;

async function request(brand, deal, action, params, controller) {
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch('/admin/crm/parties', {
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
    if (action === 'search') {
      if (!Array.isArray(result?.results)) throw 'invalid';
    } else if (
      !Number.isInteger(result?.revision) ||
      !Array.isArray(result.parties) ||
      result.parties.some((p) => !Object.hasOwn(roles, p.role))
    )
      throw 'invalid';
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
        {actor.missing ? (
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

function Picker({ deal, organization, draft, add, saving, onDenied }) {
  const [role, setRole] = useState(draft[0]?.role || 'distributor');
  const [text, setText] = useState('');
  const [match, setMatch] = useState(null);
  const [attempt, retry] = useState(0);
  const q = text.trim();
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
        onClick={() => add(party)}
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
              type="search"
              aria-label="Rechercher une personne ou une organisation"
              placeholder="Personne ou organisation…"
              autoComplete="off"
              maxLength={100}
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
          {!editing && showContacts && (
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

function RolesPanel({ deal, organization, showContacts, openOrg, onSaved }) {
  const [snapshot, setSnapshot] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const active = useRef(null);
  const onDenied = useCallback((status) => {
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
        const data = await request(deal.b, deal.id, action, params, controller);
        if (active.current !== controller) return;
        setSnapshot(data);
        setDraft(null);
        setSaved(action === 'save');
        return true;
      } catch (cause) {
        if (active.current !== controller) return;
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
