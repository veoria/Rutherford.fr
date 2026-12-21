import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Icon, ViewSwitch } from '../components/reseller-print';
import { PersonalTasks } from './personal-tasks';
import { ownerRequest } from './owner-request';
import './day.css';

const brands = { R: 'Rutherford', V: 'VEORIA' };
const teamAgents = { all: 'Tous', sales: 'Sales Manager', network: 'Réseau' };
const statuses = { open: 'À faire', later: 'Demain', done: 'Terminées' };
const ranks = { 1: 'Priorité haute', 2: 'Priorité normale', 3: 'Priorité basse' };
const resolved = { done: 'Action terminée.', later: 'Action reportée à demain.', reopen: 'Action rouverte.' };
const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Paris',
});
const stamp = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});
const count = (n) => n.toLocaleString('fr-FR');
const itemKey = (item) => [item.brand, item.deal, item.id].join('/');
const denied = (error) => error === 401 || error === 403;

async function adminRequest(brand, controller, item, state) {
  const payload = item
    ? { brand, action: state, id: item.id, deal: item.deal }
    : { brand, action: 'list' };
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch('/admin/crm/day', {
      method: 'POST',
      headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      mode: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) throw response.status;
    const data = await response.json();
    if (data?.error || (payload.action === 'list' ? !Array.isArray(data?.items) : data?.ok !== true))
      throw 500;
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

function useDay(brand, version, request, preview) {
  const [results, setResults] = useState([]);
  const [tick, setTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(null);
  function refresh() {
    setLoading(true);
    setError('');
    setTick((v) => v + 1);
  }
  useEffect(() => {
    const controllers = [];
    const scopes = brand === 'A' ? ['R', 'V'] : [brand];
    let active = true;
    setLoading(true);
    Promise.all(
      scopes.map(async (b) => {
        const controller = new AbortController();
        controllers.push(controller);
        try {
          const data = await request(b, controller);
          return { brand: b, data };
        } catch (status) {
          return {
            brand: b,
            error: denied(status) ? 'Accès refusé ou session expirée.' : 'Liste indisponible.',
          };
        }
      }),
    ).then((next) => {
      if (!active) return;
      setResults(next);
      setLoading(false);
    });
    return () => {
      active = false;
      controllers.forEach((controller) => controller.abort());
    };
  }, [brand, version, tick, request]);
  useEffect(
    () => () => {
      lock.current?.abort();
      lock.current = null;
    },
    [],
  );
  async function update(item, action) {
    if (preview || loading || lock.current) return;
    const controller = new AbortController();
    lock.current = controller;
    setSaving(itemKey(item));
    setMessage('');
    setError('');
    try {
      await request(item.brand, controller, item, action);
      if (lock.current !== controller) return;
      setMessage(brands[item.brand] + ' · ' + resolved[action]);
      refresh();
    } catch (status) {
      if (lock.current !== controller) return;
      if (denied(status)) {
        setResults((prev) => prev.filter((r) => r.brand !== item.brand));
        setError('Accès refusé ou session expirée. Vérifie ton accès.');
      } else setError('Modification non confirmée. Actualise la liste pour vérifier le statut.');
    } finally {
      if (lock.current === controller) {
        lock.current = null;
        setSaving('');
      }
    }
  }
  return { results, loading, saving, update, refresh, error, message };
}

function Draft({ value, edit, prepare }) {
  const [linkedin, setLinkedin] = useState(false);
  const [notice, setNotice] = useState('');
  const field = linkedin ? 'linkedin' : 'body';
  async function copy(key) {
    setNotice('');
    try {
      await navigator.clipboard.writeText(value[key]);
      setNotice(key === 'subject' ? 'Objet copié.' : 'Texte copié.');
    } catch {
      setNotice('Copie indisponible. Sélectionne le texte pour le copier manuellement.');
    }
  }
  function change(key, text) {
    setNotice('');
    edit({ ...value, [key]: text });
  }
  return (
    <div className="day-draft">
      <div className="day-line">
        <h3>{prepare ? 'Brouillon privé' : 'Exemple interne'}</h3>
        <div className="day-channel" role="group" aria-label="Canal du brouillon">
          {['E-mail', 'LinkedIn'].map((name, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={linkedin === !!i}
              onClick={() => {
                setLinkedin(!!i);
                setNotice('');
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <p>Vérifie les derniers échanges et l’accord du contact pour ce canal avant de le solliciter.</p>
      {!linkedin && (
        <label className="day-field">
          Objet
          <input
            type="text"
            autoComplete="off"
            value={value.subject || ''}
            onChange={(event) => change('subject', event.target.value)}
          />
        </label>
      )}
      <label className="day-field">
        {linkedin ? 'Message LinkedIn' : 'Corps de l’e-mail'}
        <textarea
          rows={linkedin ? 4 : 6}
          autoComplete="off"
          value={value[field] || ''}
          onChange={(event) => change(field, event.target.value)}
        />
      </label>
      <div className="day-copy">
        {!linkedin && (
          <button
            type="button"
            className="day-btn"
            disabled={!value.subject?.trim()}
            onClick={() => copy('subject')}
          >
            Copier l’objet
          </button>
        )}
        <button
          type="button"
          className="day-btn"
          disabled={!value[field]?.trim()}
          onClick={() => copy(field)}
        >
          Copier le texte
        </button>
        <span role="status">{notice}</span>
      </div>
      <small>Modifications locales tant que cette page reste ouverte. Aucun envoi depuis cet écran.</small>
      {prepare && (
        <div className="day-prepare">
          <button type="button" className="day-btn day-dark" onClick={() => prepare(value)}>
            Préparer une campagne <Icon name="next" size={14} />
          </button>
          <small>Ouvre un brouillon de campagne sans l’enregistrer.</small>
        </div>
      )}
    </div>
  );
}

function Action({ item, expanded, toggle, agents, extras, openDeal, update, busy, saving }) {
  const detail = useId();
  const { agent, brand, deal, status } = item;
  const related = [...new Set(item.related || [])].filter((n) => n && n !== deal);
  return (
    <article className="day-item" data-agent={agent} data-priority={item.priority} data-expanded={expanded}>
      <div className="day-primary">
        <div className="day-content">
          <div className="day-meta">
            <span className="day-company" data-brand={brand}>
              {brands[brand]}
            </span>
            <span className="day-agent">{agents[agent]}</span>
            <span className="day-rank">{ranks[item.priority]}</span>
          </div>
          <h2>{item.title || 'Affaire #' + deal}</h2>
          {item.company && item.company !== item.title && (
            <div className="day-org">
              {item.company}
              {item.days != null && (
                <small>
                  {' '}
                  ·{' '}
                  {item.days === 0
                    ? 'aujourd’hui'
                    : item.days === 1
                      ? 'hier'
                      : 'il y a ' + item.days + ' jours'}
                </small>
              )}
            </div>
          )}
          {item.next && <p>{item.next}</p>}
          <div className="day-links">
            <button
              type="button"
              className="day-link"
              aria-expanded={expanded}
              aria-controls={expanded ? detail : undefined}
              onClick={toggle}
            >
              {expanded ? 'Masquer le détail' : extras?.label || 'Voir le détail'}{' '}
              <Icon name="down" size={14} />
            </button>
            {deal > 0 && openDeal && (
              <button type="button" className="day-link" onClick={() => openDeal(deal)}>
                Affaire #{deal} <Icon name="arrow" size={13} />
              </button>
            )}
            {extras?.link}
          </div>
        </div>
        <div className="day-actions" aria-busy={saving}>
          {status === 'open' && (
            <button className="day-btn" type="button" disabled={busy} onClick={() => update(item, 'later')}>
              <Icon name="calendar" size={15} />
              Demain
            </button>
          )}
          {status !== 'open' && (
            <button type="button" className="day-btn" disabled={busy} onClick={() => update(item, 'reopen')}>
              Rouvrir
            </button>
          )}
          {status !== 'done' && (
            <button
              className="day-btn day-done"
              type="button"
              disabled={busy}
              onClick={() => update(item, 'done')}
            >
              <Icon name="check" />
              Terminer
            </button>
          )}
        </div>
      </div>
      {expanded && (
        <div className="day-detail" id={detail}>
          <div className="day-why">
            <h3>Pourquoi cette action ?</h3>
            <p>{item.reason || 'Consulte la fiche de l’affaire pour vérifier les éléments disponibles.'}</p>
            {extras?.note}
            {related.length > 0 && openDeal && (
              <div className="day-links">
                <small>Affaires liées</small>
                {related.map((n) => (
                  <button key={n} type="button" className="day-link" onClick={() => openDeal(n)}>
                    #{n}
                    <Icon name="arrow" size={12} />
                  </button>
                ))}
              </div>
            )}
          </div>
          {extras?.editor}
        </div>
      )}
    </article>
  );
}

function DayView({ tasks, brand, preview, showCampaigns, canProspect = true, ...props }) {
  const [tab, select] = useState(0);
  return (
    <div className="day-root">
      <section className="day-cover" aria-label="Résumé du jour">
        <div className="day-inks" aria-hidden="true"><i /><i /><i /></div>
        <div className="day-intro">
          <div className="day-date">{dateFormat.format(new Date())}</div>
          <h1>Ma journée</h1>
          <p>{tab ? props.intro : 'Les étapes de campagne qui attendent ton intervention.'}</p>
          {!preview && (
            <a className="day-guide" href="#academy">
              Guide de prospection <Icon name="next" size={14} />
            </a>
          )}
        </div>
        <ViewSwitch labels={['Mes actions', 'Suggestions']} active={tab} onChange={select} />
      </section>
      {tab ? <Suggestions {...{ brand, preview, ...props }} /> : (
        <PersonalTasks {...{ brand, preview, showCampaigns, canProspect }} request={tasks} />
      )}
    </div>
  );
}

function Suggestions({ brand, version, openDeal, agents, request, preview, footer, extras }) {
  const [agent, setAgent] = useState('all');
  const [status, setStatus] = useState('open');
  const [expanded, setExpanded] = useState('');
  const [drafts, setDrafts] = useState({});
  const [limit, setLimit] = useState(5);
  const { results, loading, saving, update, refresh, error, message } = useDay(brand, version, request, preview);
  const busy = loading || !!saving;
  const items = results
    .flatMap(({ brand: b, data }) => (data?.items || []).map((item) => ({ ...item, brand: b })))
    .sort((a, b) => a.priority - b.priority);
  const subset = items.filter((item) => item.status === status);
  const filtered = agent === 'all' ? subset : subset.filter((item) => item.agent === agent);
  const available = results.some((r) => r.data);
  function filter(set, value) {
    set(value);
    setLimit(5);
    setExpanded('');
  }
  return (
    <div className="day-suggestions">
      <section aria-label="Suggestions de suivi">
        <div className="day-status" role="group" aria-label="Statut des actions">
          {Object.entries(statuses).map(([key, title]) => (
            <button
              type="button"
              key={key}
              aria-pressed={status === key}
              onClick={() => filter(setStatus, key)}
            >
              <b>{available ? count(items.filter((item) => item.status === key).length) : '—'}</b>
              <span>{title}</span>
            </button>
          ))}
        </div>
      </section>
      <div className="day-sources">
        {results.map(
          ({ brand: b, data }) =>
            data && (
              <small key={b} data-stale={!!data.stale}>
                <strong>{brands[b]}</strong> ·{' '}
                {Number.isFinite(Date.parse(data.asOf))
                  ? stamp.format(new Date(data.asOf))
                  : 'Date indisponible'}
                {data.stale && ' · Synchronisation en retard'}
              </small>
            ),
        )}
        <button type="button" className="day-link" disabled={busy} onClick={refresh}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 5v6h-6m6 0a9 9 0 1 0-2 7" />
          </svg>
          Actualiser
        </button>
      </div>
      {results.map(
        ({ brand: b, error, data }) =>
          (error || data?.stale) && (
            <div key={b} role="alert" className="day-alert">
              <strong>{brands[b]} · </strong>
              {error ||
                'Vérifie les derniers échanges avant d’agir. Les données Pipedrive peuvent avoir changé.'}
            </div>
          ),
      )}
      {error && (
        <div className="day-alert" role="alert">
          {error}
        </div>
      )}
      <div className="day-line day-nav">
        <div className="day-tabs" role="group" aria-label="Filtrer par équipe" data-team={agents === teamAgents}>
          {Object.entries(agents).map(([key, title]) => (
            <button
              type="button"
              key={key}
              data-agent={key}
              aria-pressed={agent === key}
              onClick={() => filter(setAgent, key)}
            >
              {title}
              <span>
                {available
                  ? count(key === 'all' ? subset.length : subset.filter((item) => item.agent === key).length)
                  : '—'}
              </span>
            </button>
          ))}
        </div>
        <small role="status">{loading ? 'Actualisation…' : saving ? 'Enregistrement…' : message}</small>
      </div>
      <section className="day-list" aria-busy={loading} aria-label={statuses[status] + ' · ' + agents[agent]}>
        {filtered.slice(0, limit).map((item) => {
          const key = itemKey(item);
          return (
            <Action
              key={key}
              item={item}
              expanded={expanded === key}
              toggle={() => setExpanded(expanded === key ? '' : key)}
              agents={agents}
              extras={extras?.(item, drafts[key], (draft) => setDrafts((prev) => ({ ...prev, [key]: draft })))}
              openDeal={openDeal}
              update={update}
              busy={busy || preview}
              saving={saving === key}
            />
          );
        })}
        {!filtered.length && (
          <div className="day-empty">
            {loading
              ? 'Chargement des actions…'
              : !available
                ? 'Aucune liste disponible.'
                : status === 'later'
                  ? 'Aucune action reportée à demain.'
                  : status === 'done'
                    ? 'Aucune action terminée dans cette sélection.'
                    : 'Aucune action à traiter dans cette sélection.'}
          </div>
        )}
        {filtered.length > limit && (
          <div className="day-pager">
            <small>
              {limit} sur {count(filtered.length)}
            </small>
            <button type="button" className="day-btn" onClick={() => setLimit((n) => n + 5)}>
              Voir plus <Icon name="down" size={14} />
            </button>
          </div>
        )}
      </section>
      <div className="day-foot">{footer}</div>
    </div>
  );
}

// These controller functions and admin-only elements are tree-shaken out of
// the team bundle. Both entries share the same list, controls and cards.
export function Day({ brand, version, openDeal, openContacts, openCampaign, showCampaigns }) {
  function extras(item, draft, edit) {
    const { brand, filters } = item;
    const hasFilters = filters && Object.values(filters).some(Boolean);
    return {
      label: item.draft && 'Détail et brouillon',
      link: hasFilters && openContacts && (
        <button type="button" className="day-link" onClick={() => openContacts(brand, filters)}>
          Contacts <Icon name="next" size={13} />
        </button>
      ),
      note: item.note && (
        <div className="day-note">
          <strong>Note à vérifier</strong>
          <p>{item.note}</p>
        </div>
      ),
      editor: item.draft && (
        <Draft
          value={draft || item.draft}
          edit={edit}
          prepare={hasFilters && openCampaign ? (value) => openCampaign(brand, filters, value) : null}
        />
      ),
    };
  }
  return (
    <DayView
      key={brand}
      {...{ brand, version, openDeal, extras }}
      request={adminRequest}
      tasks={ownerRequest}
      showCampaigns={showCampaigns}
      agents={{ ...teamAgents, campaigns: 'Campagnes' }}
      intro="Pistes commerciales, partenaires à vérifier et brouillons proposés par le CRM."
      footer={
        <>
          <small>Les statuts suivent tes actions dans le CRM. Aucune modification dans Pipedrive.</small>
          <a href="/admin/mcp">
            Connexion ChatGPT <Icon name="arrow" size={13} />
          </a>
        </>
      }
    />
  );
}

export function TeamDay({ brand, openDeal, requestDay, canProspect, preview = false }) {
  const request = useCallback(
    async (b, controller, item, state) => {
      if (b !== brand || (b !== 'R' && b !== 'V')) throw 403;
      if (item) {
        if (preview || !['sales', 'network'].includes(item.agent)) throw 403;
        const result = await requestDay(
          { action: 'dayStatus', brand, agent: item.agent, deal: item.deal, state },
          controller.signal,
        );
        if (result?.ok !== true) throw 500;
        return result;
      }
      const data = await requestDay({ action: 'day', brand }, controller.signal);
      if (!Array.isArray(data?.items) || data.items.some((i) => !['sales', 'network'].includes(i.agent))) throw 500;
      return data;
    },
    [brand, requestDay, preview],
  );
  return (
    <DayView
      key={brand + (preview ? '-preview' : '')}
      {...{ brand, request, openDeal, preview }}
      agents={teamAgents}
      tasks={requestDay}
      canProspect={canProspect}
      intro="Pistes de suivi proposées pour cette société. Le classement reste personnel."
      footer={
        <small>
          {preview
            ? 'Aperçu en lecture seule. Seul le collaborateur peut modifier ses statuts.'
            : 'Tes statuts sont personnels. Ils ne modifient ni les affaires ni le suivi de tes collègues.'}
        </small>
      }
    />
  );
}
