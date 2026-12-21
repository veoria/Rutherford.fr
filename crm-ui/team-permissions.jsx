import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon, ViewSwitch } from '../components/reseller-print';
import { teamPlugin } from '../lib/crm/chatgpt-link';
import { I } from './workspace';
import './team-permissions.css';

const companies = { R: 'Rutherford', V: 'VEORIA' };
const brands = Object.keys(companies);
const features = {
  sales: ['Suivi commercial', 'Ma journée, vue d’ensemble, pipeline et fiches des affaires et organisations, sans montants.'],
  contacts: ['Contacts', 'Noms et organisations. Avec le suivi commercial, une étape attribuée donne accès à la coordonnée du canal concerné à son échéance.'],
  technical: ['Technique', 'Console Validations, parc machines et support Rutherford.'],
  orders: ['Commandes', 'Références de commandes, sans montants.'],
  marketing: ['Calendrier marketing', 'Titres, dates et état des publications.'],
  drafts: ['Créer des brouillons', 'Nécessite le calendrier. Création seule, sans validation ni envoi.'],
};
const permissions = Object.keys(features);
const presets = {
  none: ['Aucun accès', []],
  sales: ['Commercial', ['sales', 'contacts', 'orders']],
  technical: ['Technique', ['technical']],
  orders: ['Gestion', ['orders']],
  marketing: ['Marketing', ['marketing']],
};
const activities = {
  save: 'Droits enregistrés',
  revoke: 'Droits révoqués',
  disconnect: 'Connexions ChatGPT révoquées',
  issue: 'Autorisation ChatGPT',
  refresh: 'Connexion ChatGPT renouvelée',
  code: 'Connexion ChatGPT',
  replay_blocked: 'Connexion ChatGPT bloquée',
  web: 'Consultation du CRM',
  preview: 'Aperçu par l’administrateur',
  dayStatus: 'Classement d’une action personnelle',
  acquisition: 'Consultation des étapes attribuées',
  acquisitionStatus: 'Suivi d’une étape de campagne',
  ideas: 'Consultation de la boîte à idées',
  suggest: 'Proposition déposée',
  decide: 'Décision sur une proposition',
  mcp: 'Consultation depuis ChatGPT',
  list: 'Consultation des accès',
  draft: 'Création d’un brouillon',
};
const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Paris',
});
const enabled = (member, key) =>
  member && brands.some((b) => (key ? member[b][key] : member[b].permissions.length));
const active = (member) => member.eligible && member.mfa && !!enabled(member);
function validGrant(grant, b) {
  return (
    typeof grant?.chatgpt === 'boolean' &&
    Array.isArray(grant.permissions) &&
    grant.permissions.every((key) => permissions.includes(key) && (key !== 'technical' || b === 'R')) &&
    (!grant.permissions.includes('drafts') || grant.permissions.includes('marketing')) &&
    (!grant.chatgpt || grant.permissions.length > 0)
  );
}
function directory(data) {
  if (
    typeof data?.admin?.email !== 'string' ||
    typeof data.mcpEnabled !== 'boolean' ||
    !Array.isArray(data.events) ||
    !Array.isArray(data.members) ||
    !data.members.every(
      (m) =>
        typeof m?.id === 'string' &&
        typeof m.email === 'string' &&
        Number.isInteger(m.revision) &&
        Number.isInteger(m.connections) &&
        ['eligible', 'mfa', 'confirmed'].every((k) => typeof m[k] === 'boolean') &&
        brands.every((b) => validGrant(m[b], b))
    )
  )
    throw new Error('Données indisponibles');
  return data;
}

async function request(command) {
  const response = await fetch('/admin/crm/team', {
    method: 'POST',
    credentials: 'same-origin',
    mode: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(24000),
    body: JSON.stringify(command),
  });
  if (!response.ok) throw Object.assign(new Error('Accès indisponible'), { status: response.status });
  return response.json();
}

function normalized({ permissions: list, chatgpt }) {
  return { permissions: permissions.filter((k) => list.includes(k)), chatgpt };
}
function current(member) {
  return { R: normalized(member.R), V: normalized(member.V) };
}
function profile(grant) {
  return (
    Object.keys(presets).find(
      (key) =>
        presets[key][1].length === grant.permissions.length &&
        presets[key][1].every((p) => grant.permissions.includes(p))
    ) || 'custom'
  );
}
function describe(grant) {
  const rights = grant.permissions.map((k) => features[k][0]);
  return rights.length
    ? rights.join(', ') + (grant.chatgpt ? ' · ChatGPT autorisé' : ' · CRM seul')
    : 'Aucun accès';
}
function changed(a, b) {
  return JSON.stringify(a) !== JSON.stringify(b);
}
function changeGrant(grant, key, value) {
  if (key === 'chatgpt') return { ...grant, chatgpt: value };
  const next = new Set(grant.permissions);
  if (value) next.add(key);
  else {
    next.delete(key);
    if (key === 'marketing') next.delete('drafts');
  }
  return normalized({ permissions: [...next], chatgpt: grant.chatgpt && next.size > 0 });
}
function Brand({ b }) {
  return (
    <span className="tp-brand" data-company={b}>
      <b aria-hidden="true">{b}</b>
      {companies[b]}
    </span>
  );
}

function Summary({ data }) {
  const { members, admin } = data;
  return (
    <section className="panel tp-summary" aria-label="Accès des deux sociétés">
      <div className="tp-info">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d="M12 2c-2 2-6 3.2-9 4v5c0 5 4 9 9 11 5-2 9-6 9-11V6c-3-.8-7-2-9-4Z M8.5 12l2.4 2.4 4.9-5" />
        </svg>
        <span>
          <small>Administrateur unique</small>
          <strong>{admin.email}</strong>
        </span>
      </div>
      <div className="tp-count">
        <b>{members.length}</b>
        <small>Collaborateurs</small>
      </div>
      <div className="tp-count">
        <b>{members.filter(active).length}</b>
        <small>Accès CRM actifs</small>
      </div>
      <div className="tp-count">
        <b>{members.filter((m) => enabled(m, 'chatgpt')).length}</b>
        <small>ChatGPT autorisé</small>
      </div>
    </section>
  );
}

function Flags({ member }) {
  const { mfa, eligible, confirmed } = member;
  return (
    <span className="tp-flags">
      {brands.map(
        (b) =>
          member[b].permissions.length > 0 && (
            <span key={b} className="tp-tag" data-company={b}>
              {companies[b]}
            </span>
          )
      )}
      {!enabled(member) && <span className="tp-tag">Sans accès</span>}
      {enabled(member, 'chatgpt') && (
        <span className="tp-tag" data-tone="purple">
          ChatGPT
        </span>
      )}
      {!eligible ? (
        <span className="tp-tag" data-tone="amber">
          {confirmed ? 'Compte inactif' : 'E-mail à confirmer'}
        </span>
      ) : (
        !mfa && (
          <span className="tp-tag" data-tone="amber">
            2FA à activer
          </span>
        )
      )}
    </span>
  );
}

function Members({ members, selected, open, busy, guide }) {
  const [query, search] = useState(''),
    [filter, choose] = useState('');
  const list = members.filter(
    (m) =>
      m.email.toLowerCase().includes(query.trim().toLowerCase()) &&
      (!filter ||
        (filter === 'crm'
          ? active(m)
          : filter === 'none'
            ? !enabled(m)
            : filter === 'chatgpt'
              ? enabled(m, 'chatgpt')
              : filter === 'pending'
                ? !m.mfa
                : m[filter].permissions.length > 0))
  );
  return (
    <section className="panel tp-directory" aria-label="Comptes internes">
      <div className="tp-listhead">
        <div className="tp-row">
          <h2>
            Équipe{' '}
            <small>
              {list.length} / {members.length}
            </small>
          </h2>
        </div>
        <label className="tp-find">
          <Icon name="search" />
          <input
            type="search"
            autoComplete="off"
            spellCheck={false}
            aria-label="Rechercher un compte"
            placeholder="Rechercher un e-mail"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select aria-label="Filtrer les collaborateurs" value={filter} onChange={(e) => choose(e.target.value)}>
          <option value="">Tous les comptes</option>
          <option value="crm">Accès CRM actifs</option>
          <option value="chatgpt">ChatGPT autorisé</option>
          <option value="R">Droits Rutherford</option>
          <option value="V">Droits VEORIA</option>
          <option value="pending">2FA à activer</option>
          <option value="none">Sans accès</option>
        </select>
      </div>
      {list.length > 0 ? (
        <div className="tp-members">
          {list.map((m) => (
            <button
              key={m.id}
              type="button"
              className="tp-person"
              disabled={busy}
              aria-pressed={selected === m.id}
              onClick={(e) => open(m, e.currentTarget)}
            >
              <span>
                <strong>{m.email}</strong>
                <Flags member={m} />
              </span>
              <Icon name="next" />
            </button>
          ))}
        </div>
      ) : (
        <div className="tp-empty">
          <p>{members.length ? 'Aucun compte pour cette recherche.' : 'Aucun autre compte interne.'}</p>
          {!!members.length && (
            <button
              type="button"
              className="tp-plain"
              onClick={() => {
                search('');
                choose('');
              }}
            >
              Effacer les filtres
            </button>
          )}
        </div>
      )}
      <div className="tp-quiet">
        Les comptes de l’équipe apparaissent après inscription.{' '}
        <button className="tp-plain" type="button" onClick={guide}>
          Ajouter un collaborateur
        </button>
      </div>
    </section>
  );
}
function Permission({ brand: b, name, feature, grant, disabled, change }) {
  const chat = feature === 'chatgpt';
  if (feature === 'technical' && b === 'V')
    return (
      <span className="tp-no" aria-label="Indisponible pour VEORIA">
        —
      </span>
    );
  const checked = chat ? grant.chatgpt : grant.permissions.includes(feature);
  const locked =
    disabled ||
    (chat && !grant.permissions.length) ||
    (feature === 'drafts' && !grant.permissions.includes('marketing'));
  return (
    <label className="tp-toggle" data-company={b} data-disabled={locked}>
      <span>{companies[b]}</span>
      <input
        type="checkbox"
        role="switch"
        aria-label={name + ' · ' + companies[b]}
        checked={checked}
        disabled={locked}
        onChange={(event) => change(changeGrant(grant, feature, event.target.checked))}
      />
      <i aria-hidden="true" />
    </label>
  );
}
function GrantEditor({ grants, modify, readOnly }) {
  return (
    <div className="tp-matrix">
      <div className="tp-grid tp-profiles">
        <div>
          <strong>Profil de départ</strong>
          <small>Applique un profil ou choisis les droits un par un.</small>
        </div>
        {brands.map((b) => (
          <label key={b}>
            <Brand b={b} />
            <select
              aria-label={'Profil · ' + companies[b]}
              disabled={readOnly}
              value={profile(grants[b])}
              onChange={(e) => {
                const list = presets[e.target.value][1];
                modify(b, { permissions: list, chatgpt: list.length > 0 && grants[b].chatgpt });
              }}
            >
              <option value="custom" disabled>
                Personnalisé
              </option>
              {Object.entries(presets)
                .filter(([k]) => b === 'R' || k !== 'technical')
                .map(([key, [name]]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
      {[...permissions, 'chatgpt'].map((key) => {
        const chat = key === 'chatgpt';
        const [name, help] = chat
          ? ['Accès depuis ChatGPT', 'Reprend les droits choisis pour chaque société, y compris les brouillons.']
          : features[key];
        return (
          <div key={key} className={'tp-grid' + (chat ? ' tp-chat' : '')}>
            <div>
              <strong>{name}</strong>
              <small>{help}</small>
            </div>
            {brands.map((b) => (
              <Permission
                key={b}
                name={name}
                feature={key}
                brand={b}
                grant={grants[b]}
                disabled={readOnly}
                change={(next) => modify(b, next)}
              />
            ))}
          </div>
        );
      })}
      {brands.some((b) => grants[b].chatgpt && grants[b].permissions.includes('drafts')) && (
        <div className="tp-caution">
          ChatGPT pourra créer des brouillons pour{' '}
          {brands
            .filter((b) => grants[b].chatgpt && grants[b].permissions.includes('drafts'))
            .map((b) => companies[b])
            .join(' et ')}
          . Tu gardes la main sur la validation et la diffusion.
        </div>
      )}
    </div>
  );
}

function MemberEditor({ member, grants, dirty, busy, stale, onSubmit, reset, update, close }) {
  const { mfa, eligible, confirmed, connections } = member;
  const readOnly = busy || stale || !eligible;
  const undo = () => reset(current(member));
  return (
    <section className="panel tp-editor" aria-label="Permissions du compte">
      <div className="tp-subtitle">
        <button className="tp-back tp-plain" type="button" disabled={busy} onClick={close}>
          <Icon name="next" />
          Retour à l’équipe
        </button>
        <h2>{member.email}</h2>
        <div className="tp-row">
          <span className="tp-tag" data-tone={mfa ? 'green' : 'amber'}>
            {mfa ? '2FA activée' : '2FA à activer'}
          </span>
          {active(member) && member.revision > 0 && (
            <button
              type="button"
              className="secondary tp-preview"
              disabled={readOnly || dirty}
              title={dirty ? 'Enregistre ou annule les modifications pour ouvrir l’aperçu.' : 'Afficher le CRM de ' + member.email + ' en lecture seule'}
              onClick={() => {
                history.replaceState(null, '', '#permissions/' + member.id);
                location.assign('/admin/crm/apercu#' + member.id + ':' + member.revision);
              }}
            >
              <I n="eye" />
              Voir en tant que
            </button>
          )}
        </div>
      </div>
      {!eligible ? (
        <p className="tp-caution">
          {!confirmed
            ? 'L’adresse doit être confirmée pour attribuer des droits.'
            : 'Le compte ou l’adresse enregistrée a changé. Vérifie le profil avant de réattribuer des droits.'}
        </p>
      ) : (
        !mfa && (
          <p className="tp-caution">
            Tu peux préparer ces droits. Ils resteront inactifs jusqu’à la connexion avec double authentification.
          </p>
        )
      )}
      <GrantEditor grants={grants} modify={update} readOnly={readOnly} />
      <div className="tp-bottom">
        <div className="tp-info">
          <small>
            {dirty
              ? 'Modifications en attente. Enregistrer fermera les connexions ChatGPT de ce compte.'
              : 'Les accès sont individuels et indépendants pour chaque société.'}
          </small>
        </div>
        <div className="tp-row">
          {dirty && (
            <button type="button" className="secondary" disabled={busy} onClick={undo}>
              Annuler
            </button>
          )}
          <button type="button" className="primary" disabled={readOnly || !dirty} onClick={() => onSubmit('save')}>
            <Icon name="check" />
            Enregistrer les droits
          </button>
        </div>
      </div>
      {(connections > 0 || enabled(member)) && (
        <div className="tp-admin">
          <div>
            <strong>
              {connections === 0
                ? 'Aucune connexion ChatGPT'
                : connections === 1
                  ? '1 connexion ChatGPT active'
                  : connections + ' connexions ChatGPT actives'}
            </strong>
            <small>Déconnecter ferme les sessions. Pour empêcher une reconnexion, retire le droit ChatGPT.</small>
          </div>
          <div className="tp-row">
            {connections > 0 && (
              <button
                className="secondary"
                type="button"
                disabled={busy || dirty || stale}
                onClick={() => onSubmit('disconnect')}
              >
                Déconnecter ChatGPT
              </button>
            )}
            {enabled(member) && (
              <button
                className="tp-revoke"
                type="button"
                disabled={busy || dirty || stale}
                onClick={() => onSubmit('revoke')}
              >
                Révoquer tous les droits
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function ActivityLog({ events }) {
  return (
    <section className="panel tp-history">
      <div className="tp-subtitle">
        <h2>Activité récente</h2>
        <small>Heure de Paris</small>
      </div>
      {!events.length && (
        <div className="tp-empty">
          <p>Aucune activité enregistrée.</p>
        </div>
      )}
      {events.map(({ at, email, action, subject, brand }, index) => {
        const key = String(action).replace(/^crm\.team\./, '');
        return (
          <div className="tp-event" key={index}>
            <time dateTime={at}>{Number.isFinite(Date.parse(at)) ? dateFormat.format(new Date(at)) : '—'}</time>
            <div>
              <strong>{Object.hasOwn(activities, key) ? activities[key] : 'Activité de l’équipe'}</strong>
              <small>
                {email || 'Compte interne'}
                {subject && subject !== email ? ' → ' + subject : ''}
              </small>
            </div>
            {brands.includes(brand) && <Brand b={brand} />}
          </div>
        );
      })}
    </section>
  );
}

function Address({ url, title }) {
  const [message, set] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      set('Lien copié');
    } catch {
      set('Sélectionne le lien pour le copier manuellement.');
    }
  }
  return (
    <div className="tp-link">
      <code>{url}</code>
      <button className="tp-plain" type="button" aria-label={'Copier ' + title} onClick={copy}>
        Copier
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
function Guide({ mcpEnabled }) {
  return (
    <section className="panel tp-guide">
      <div className="tp-subtitle">
        <h2>Accès de l’équipe</h2>
        <span className="tp-tag" data-tone={mcpEnabled ? 'green' : 'amber'}>
          {mcpEnabled ? 'Connecteur activé' : 'Connecteur désactivé'}
        </span>
      </div>
      <ol>
        <li>
          <div>
            <h3>Créer un compte individuel</h3>
            <p>
              Chaque collaborateur s’inscrit avec son adresse interne, la confirme et active la double
              authentification. Transmets-lui ce lien si nécessaire. Aucune invitation automatique ne part du CRM.
            </p>
            <Address title="le lien d’inscription" url="https://rutherford.fr/account/sign-in?mode=signup" />
          </div>
        </li>
        <li>
          <div>
            <h3>Attribuer les droits</h3>
            <p>
              Dans Équipe, sélectionne le compte et choisis les permissions pour chaque société. L’accès depuis
              ChatGPT est facultatif. Enregistre les droits avant de transmettre le lien du CRM.
            </p>
            <Address title="le lien du CRM" url="https://rutherford.fr/account/crm" />
          </div>
        </li>
        <li>
          <div>
            <h3>Ouvrir le plugin de l’équipe</h3>
            <p>
              Transmets ce lien aux personnes autorisées à utiliser ChatGPT.
              Le plugin Rutherford CRM · Équipe est disponible dans l’espace VEORIA - Rutherford.
            </p>
            <Address title="le lien du plugin ChatGPT" url={teamPlugin} />
          </div>
        </li>
        <li>
          <div>
            <h3>Connecter chaque collaborateur</h3>
            <p>
              Chacun sélectionne l’application dans son espace ChatGPT professionnel et autorise son propre compte
              Rutherford. Une connexion dure au maximum huit heures. Les changements de droits ferment les
              connexions en cours du compte concerné.
            </p>
          </div>
        </li>
      </ol>
    </section>
  );
}
const messages = {
  save: 'Droits enregistrés',
  revoke: 'Accès CRM et ChatGPT révoqués',
  disconnect: 'Connexions ChatGPT fermées',
};
function confirmation(action, member, grants) {
  const { email } = member;
  if (action === 'revoke')
    return (
      'Retirer tous les droits CRM et ChatGPT de ' +
      email +
      ' pour Rutherford et VEORIA et fermer ses connexions ChatGPT ?'
    );
  if (action === 'disconnect')
    return (
      'Fermer toutes les connexions ChatGPT de ' +
      email +
      ' ? Le compte conservera ses droits et pourra se reconnecter.'
    );
  return [
    'Enregistrer ces droits pour ' + email + ' ?',
    ...brands.map((b) => companies[b] + ' · ' + describe(grants[b])),
    'Les connexions ChatGPT en cours de ce compte seront fermées.',
  ].join('\n\n');
}
function failure(e, command) {
  if (e.status === 401 || e.status === 403)
    return 'Session expirée ou accès refusé. Rouvre le CRM avec le compte administrateur.';
  if (e.status === 409)
    return 'Ce profil a changé. Actualise les données pour consulter les derniers droits avant de les modifier.';
  if (command) return 'Résultat non confirmé. Actualise les données avant toute nouvelle action.';
  return 'Impossible de charger les comptes. Vérifie ta connexion et réessaie.';
}

export function TeamPermissions({ dirtyRef, initialMember }) {
  const [data, setData] = useState(null),
    [busy, setBusy] = useState(true);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [tab, setTab] = useState(0),
    [selected, select] = useState(initialMember);
  const [draft, setDraft] = useState(null),
    [expanded, expand] = useState(!!initialMember);
  const token = useRef(null),
    previous = useRef(null),
    detail = useRef(null),
    banner = useRef(null);
  const member = data?.members.find((m) => m.id === selected);
  const saved = member && current(member);
  const dirty = !!(saved && draft && changed(saved, draft));
  const grants = dirty ? draft : saved;
  useLayoutEffect(() => {
    dirtyRef.current = dirty;
    return () => {
      dirtyRef.current = false;
    };
  }, [dirty, dirtyRef]);
  useEffect(() => {
    function guard(event) {
      if (dirtyRef.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', guard);
    load();
    return () => {
      token.current = null;
      window.removeEventListener('beforeunload', guard);
    };
  }, []);
  useEffect(() => {
    if (notice || error) banner.current?.scrollIntoView({ block: 'nearest' });
  }, [notice, error]);

  async function load(command) {
    if (token.current) return;
    const run = Symbol();
    token.current = run;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (command) {
        const receipt = await request(command);
        if (token.current !== run) return;
        if (receipt?.ok !== true) throw new Error('Résultat inconnu');
      }
      const result = directory(await request({ action: 'list' }));
      if (token.current !== run) return;
      const next = result.members.find((m) => m.id === selected);
      setData(result);
      setDraft(null);
      select(next?.id ?? (selected ? null : result.members[0]?.id ?? null));
      if (!next) expand(false);
      if (selected && !next) setNotice('Ce compte ne figure plus dans l’équipe. Sélectionne un autre collaborateur.');
      else if (command) setNotice(messages[command.action] + ' · ' + member.email);
    } catch (e) {
      if (token.current !== run) return;
      if (e.status === 401 || e.status === 403) {
        setData(null);
        setDraft(null);
        select(null);
      }
      setError(failure(e, command));
    } finally {
      if (token.current === run) {
        token.current = null;
        setBusy(false);
      }
    }
  }
  function discard() {
    return !busy && (!dirty || window.confirm('Abandonner les modifications de droits de ' + member.email + ' ?'));
  }
  function open(m, button) {
    if (m.id !== selected && !discard()) return;
    if (m.id !== selected) setDraft(null);
    select(m.id);
    setNotice('');
    expand(true);
    previous.current = button;
    requestAnimationFrame(() => {
      if (detail.current?.querySelector('.tp-back')?.offsetWidth) {
        detail.current.focus({ preventScroll: true });
        detail.current.scrollIntoView({ block: 'start' });
      }
    });
  }
  function close() {
    if (!discard()) return;
    setDraft(null);
    expand(false);
    requestAnimationFrame(() => previous.current?.focus());
  }
  function submit(action) {
    if (busy || error || !member || !window.confirm(confirmation(action, member, grants))) return;
    const { id, revision, email } = member;
    load({ action, id, revision, ...(action === 'save' ? { email, ...grants } : {}) });
  }

  return (
    <section className="tp-root" aria-busy={busy}>
      <div className="tp-title">
        <div>
          <h1>Utilisateurs et permissions</h1>
          <p>Rutherford et VEORIA · Accès individuel avec double authentification</p>
        </div>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => {
            if (discard()) load();
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 5v5h-5m5 0A8 8 0 1 0 20 15" />
          </svg>
          Actualiser
        </button>
      </div>
      <div ref={banner} className="tp-banner">
        {error ? (
          <div className="tp-message" role="alert">
            {error}
            <button
              type="button"
              className="tp-plain"
              onClick={() => {
                if (discard()) load();
              }}
            >
              Recharger
            </button>
          </div>
        ) : (
          (busy || notice) && (
            <div className="tp-message" role="status">
              {busy ? 'Mise à jour des accès…' : notice}
            </div>
          )
        )}
      </div>
      {data && (
        <>
          <Summary data={data} />
          <div className="tp-tools">
            <div className="tp-tabs">
              <ViewSwitch labels={['Équipe', 'Journal', 'Connexion']} active={tab} onChange={setTab} />
            </div>
            {dirty && tab !== 0 ? (
              <button type="button" className="tp-plain" onClick={() => setTab(0)}>
                Reprendre les modifications
              </button>
            ) : (
              <small>
                {data.mcpEnabled
                  ? 'Connecteur ChatGPT activé'
                  : 'Connecteur ChatGPT désactivé · Droits applicables à la connexion'}
              </small>
            )}
          </div>
          <div className="tp-split" data-expanded={expanded} hidden={tab !== 0}>
            <Members {...{ selected, open, busy }} members={data.members} guide={() => setTab(2)} />
            {member ? (
              <div ref={detail} className="tp-detail" tabIndex={-1}>
                <MemberEditor
                  {...{ member, grants, dirty, busy, close }}
                  stale={!!error}
                  update={(b, value) => setDraft({ ...grants, [b]: value })}
                  reset={setDraft}
                  onSubmit={submit}
                />
              </div>
            ) : (
              <Guide mcpEnabled={data.mcpEnabled} />
            )}
          </div>
          {tab === 1 && <ActivityLog events={data.events} />}
          {tab === 2 && <Guide mcpEnabled={data.mcpEnabled} />}
        </>
      )}
    </section>
  );
}
