import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Icon, ViewSwitch } from '../components/reseller-print';
import { networkNames } from '../lib/crm/marketing-content';
import './styles.css';
import './team-workspace.css';

const brands = { R: 'Rutherford', V: 'VEORIA' };
const modules = {
  sales: ['Affaires', 'Rechercher une affaire, un client…', 'M4 20V4m0 16h16M8 16v-5m5 5V6m5 10V9'],
  contacts: [
    'Contacts',
    'Rechercher une personne, une organisation…',
    'M16 21v-2a6 6 0 0 0-12 0v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-8a4 4 0 0 1 0 8m2 3a6 6 0 0 1 3 6',
  ],
  technical: [
    'Validations et support',
    'Rechercher une presse, une entreprise…',
    'M5 8V3h14v5M5 17H2V9h20v8h-3M5 14h14v7H5zm12-3h1',
  ],
  orders: ['Commandes', 'Rechercher une commande…', 'm3 7 9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M8 5l9 5'],
  marketing: [
    'Marketing',
    'Rechercher une publication, un réseau…',
    'M3 9h5l11-5v16l-11-5H3zM8 9v6M5 15l2 6h4l-2-6M22 10v4',
  ],
};
const languages = {
  fr: 'Français',
  en: 'Anglais',
  de: 'Allemand',
  es: 'Espagnol',
  it: 'Italien',
  pt: 'Portugais',
  other: 'Autre',
};
const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const number = new Intl.NumberFormat('fr-FR');
const pageSize = 20;
const available = (me, b) =>
  Object.keys(modules).filter((key) => (key !== 'technical' || b === 'R') && me[b].permissions.includes(key));

async function call(body, signal) {
  const request = new AbortController();
  const cancel = () => request.abort();
  const timer = setTimeout(cancel, 12000);
  signal?.addEventListener('abort', cancel);
  try {
    const response = await fetch('/account/crm/data', {
      method: 'POST',
      credentials: 'same-origin',
      mode: 'same-origin',
      redirect: 'error',
      cache: 'no-store',
      headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: request.signal,
    });
    if (!response.ok) throw response.status;
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
function End({ denied }) {
  return (
    <section className="tw-end panel">
      <h1>Espace équipe</h1>
      <p role="alert">
        {denied
          ? 'Accès retiré ou session expirée. Vérifie ta connexion et tes droits.'
          : 'La connexion au CRM a été interrompue.'}
      </p>
      <a href="/account/crm" className="primary">
        Vérifier mon accès
      </a>
      <a href="/account">Retour à mon compte</a>
    </section>
  );
}
function Session() {
  const [session, set] = useState(null);
  const closed = useRef(false);
  function lock(code) {
    closed.current = true;
    set({ denied: code === 401 || code === 403 });
  }
  useEffect(() => {
    // Hide the previous screen before rechecking a tab or a page restored from the back-forward cache.
    let pending;
    const hide = () => {
      document.body.style.visibility = 'hidden';
      pending?.abort();
    };
    async function verify() {
      if (closed.current) {
        document.body.style.visibility = 'visible';
        return;
      }
      if (document.hidden) return;
      pending?.abort();
      const controller = (pending = new AbortController());
      try {
        const me = await call({ action: 'me' }, controller.signal);
        if (controller.signal.aborted || closed.current) return;
        const valid =
          me &&
          typeof me.email === 'string' &&
          Number.isInteger(me.revision) &&
          Object.keys(brands).every((k) => Array.isArray(me[k]?.permissions));
        if (!valid || !Object.keys(brands).some((k) => available(me, k).length)) return lock(403);
        const key = JSON.stringify([me.email, me.revision, me.R, me.V, me.mcpEnabled]);
        set({ key, me });
      } catch (code) {
        if (!controller.signal.aborted) lock(code);
      }
    }
    const change = () => (document.hidden ? hide() : verify());
    const restore = (e) => {
      if (e.persisted) verify();
    };
    change();
    document.addEventListener('visibilitychange', change);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', restore);
    const pulse = setInterval(verify, 45000);
    return () => {
      clearInterval(pulse);
      pending?.abort();
      document.removeEventListener('visibilitychange', change);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', restore);
    };
  }, []);
  useLayoutEffect(() => {
    if (!document.hidden && session) document.body.style.visibility = 'visible';
  }, [session]);
  if (!session)
    return (
      <p className="empty" role="status">
        Vérification de la session…
      </p>
    );
  return session.me ? (
    <Workspace key={session.key} me={session.me} lock={lock} />
  ) : (
    <End denied={session.denied} />
  );
}
function Workspace({ me, lock }) {
  const choices = Object.keys(brands).filter((b) => available(me, b).length);
  const [brand, selectBrand] = useState(choices[0]);
  const [area, selectArea] = useState(available(me, choices[0])[0]);
  const [draft, setDraft] = useState(false);
  const [revision, reload] = useState(0);
  const [notice, setNotice] = useState('');
  const dirty = useRef(false),
    pending = useRef(false);
  const accessible = available(me, brand);
  const canWrite = area === 'marketing' && me[brand].permissions.includes('drafts');
  const chat = me.mcpEnabled === true && choices.some((b) => me[b].chatgpt === true);
  function choose(b, next) {
    if (pending.current || (dirty.current && !window.confirm('Abandonner ce brouillon non enregistré ?'))) return;
    setDraft(false);
    setNotice('');
    selectBrand(b);
    selectArea(available(me, b).includes(next) ? next : available(me, b)[0]);
  }
  function submitted() {
    setDraft(false);
    reload((v) => v + 1);
    setNotice(
      'Brouillon enregistré pour ' + brands[brand] + '. L’administrateur pourra le valider avant diffusion.'
    );
  }
  return (
    <div className="tw" data-company={brand}>
      <div className="tw-top">
        <div className="tw-wrap">
          <a className="tw-logo" href="/account">
            <img src="/images/rutherford-logo-black.png" alt="Rutherford.fr" />
            <b>CRM</b>
          </a>
          <a className="tw-account" href="/account">
            <span>{me.email}</span>Mon compte
            <Icon name="arrow" size={14} />
          </a>
        </div>
      </div>
      <div className="tw-wrap tw-body">
        <div className="tw-title">
          <div>
            <small>ESPACE ÉQUIPE</small>
            <h1>{brands[brand]}</h1>
          </div>
          {choices.length > 1 && (
            <ViewSwitch
              labels={choices.map((b) => brands[b])}
              active={choices.indexOf(brand)}
              onChange={(i) => {
                if (choices[i] !== brand) choose(choices[i], area);
              }}
            />
          )}
        </div>
        <div className="tw-tabs" role="group" aria-label="Rubriques accessibles">
          {accessible.map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={area === k}
              onClick={() => {
                if (k !== area) choose(brand, k);
              }}
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={modules[k][2]} />
              </svg>
              {modules[k][0]}
            </button>
          ))}
        </div>
        {notice && (
          <p className="tw-notice" role="status">
            <Icon name="check" />
            {notice}
          </p>
        )}
        {canWrite && draft ? (
          <Draft {...{ brand, lock, dirty, pending, submitted }} close={() => choose(brand, area)} />
        ) : (
          <Records
            key={brand + area + revision}
            {...{ brand, area, lock }}
            compose={
              canWrite
                ? () => {
                    setNotice('');
                    setDraft(true);
                  }
                : null
            }
          />
        )}
        {chat && (
          <section className="tw-chat panel">
            <div>
              <h2>Mon accès ChatGPT</h2>
              <p>
                Accès autorisé pour{' '}
                {choices
                  .filter((b) => me[b].chatgpt === true)
                  .map((b) => brands[b])
                  .join(' et ')}
                . Utilise ton compte professionnel.
              </p>
            </div>
            <a className="secondary" href="/account/crm/chatgpt">
              Gérer ma connexion <Icon name="next" />
            </a>
          </section>
        )}
      </div>
    </div>
  );
}

function Records({ brand, area, lock, compose }) {
  const [query, search] = useState(''),
    [offset, page] = useState(0);
  const [result, set] = useState(null),
    [attempt, retry] = useState(0);
  const term = query.trim();
  const key = JSON.stringify([term, offset, attempt]);
  useEffect(() => {
    const request = new AbortController();
    const timeout = setTimeout(
      async () => {
        try {
          const data = await call({ action: 'search', brand, module: area, query: term, offset }, request.signal);
          if (request.signal.aborted) return;
          if (
            !Number.isSafeInteger(data.total) ||
            data.total < 0 ||
            !Array.isArray(data.rows) ||
            data.rows.length > pageSize ||
            data.rows.some(
              (row) =>
                !row || ['title', 'subtitle', 'detail', 'date', 'state'].some((k) => typeof row[k] !== 'string')
            )
          )
            throw Error();
          set({ key, data });
        } catch (e) {
          if (request.signal.aborted) return;
          if (e === 401 || e === 403) lock(e);
          else set({ key, error: true });
        }
      },
      term && !offset ? 280 : 0
    );
    return () => {
      clearTimeout(timeout);
      request.abort();
    };
  }, [key]);
  const ready = result?.key === key;
  const data = ready ? result.data : null;
  function change(text) {
    search(text);
    page(0);
  }
  return (
    <section className="panel tw-list" aria-label={modules[area][0]}>
      <div className="tw-tools">
        <div className="tw-find">
          <Icon name="search" size={18} />
          <input
            aria-label={'Rechercher dans ' + modules[area][0]}
            maxLength={80}
            type="search"
            autoComplete="off"
            placeholder={modules[area][1]}
            value={query}
            onChange={(e) => change(e.target.value)}
          />
        </div>
        <span role="status">
          {!ready
            ? 'Recherche…'
            : data
              ? number.format(data.total) + (data.total > 1 ? ' résultats' : ' résultat')
              : null}
        </span>
        {compose && (
          <button className="primary" type="button" onClick={compose}>
            <Icon name="plus" />
            Nouveau brouillon
          </button>
        )}
      </div>
      {!ready ? (
        <div className="tw-placeholder" aria-hidden="true" />
      ) : result.error ? (
        <div className="tw-message" role="alert">
          La recherche a échoué.
          <button type="button" className="secondary" onClick={() => retry((x) => x + 1)}>
            Réessayer
          </button>
        </div>
      ) : !data.rows.length ? (
        <div className="tw-message">
          <h3>{term ? 'Aucun résultat' : 'Aucune fiche disponible'}</h3>
          {(term || offset > 0) && (
            <button className="secondary" onClick={() => change('')}>
              Réinitialiser la recherche
            </button>
          )}
        </div>
      ) : (
        <ul>
          {data.rows.map(({ title, subtitle, detail, date, state }, i) => (
            <li key={i}>
              <div>
                <strong>{title || 'Sans intitulé'}</strong>
                {subtitle && <p>{subtitle}</p>}
              </div>
              {detail ? <p>{detail}</p> : <span className="tw-gap" />}
              {state ? <span className="tw-state">{state}</span> : <span className="tw-gap" />}
              {date && Number.isFinite(Date.parse(date)) ? (
                <time dateTime={date}>{day.format(new Date(date))}</time>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {data && data.total > pageSize && (
        <div className="tw-pager">
          <button
            className="secondary"
            type="button"
            disabled={!offset}
            aria-label="Page précédente"
            onClick={() => page(offset - pageSize)}
          >
            <Icon name="next" />
          </button>
          <span>
            Page {1 + offset / pageSize} sur {Math.ceil(data.total / pageSize)}
          </span>
          <button
            className="secondary"
            type="button"
            disabled={offset + pageSize >= data.total}
            aria-label="Page suivante"
            onClick={() => page(offset + pageSize)}
          >
            <Icon name="next" />
          </button>
        </div>
      )}
    </section>
  );
}

function Draft({ brand, lock, dirty, pending, submitted, close }) {
  const [id] = useState(() => crypto.randomUUID());
  const [form, set] = useState({ title: '', text: '', channel: 'linkedin', language: 'fr' });
  const [busy, work] = useState(false),
    [error, warn] = useState('');
  const current = useRef(true);
  useEffect(() => {
    function guard(e) {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', guard);
    return () => {
      current.current = false;
      dirty.current = false;
      pending.current = false;
      window.removeEventListener('beforeunload', guard);
    };
  }, []);
  function input(k) {
    return {
      value: form[k],
      onChange: (e) => {
        dirty.current = true;
        set({ ...form, [k]: e.target.value });
      },
    };
  }
  async function save(e) {
    e.preventDefault();
    if (pending.current || !form.title.trim() || !form.text.trim()) return;
    pending.current = true;
    work(true);
    warn('');
    try {
      const result = await call({
        action: 'draft',
        brand,
        id,
        ...form,
        title: form.title.trim(),
        text: form.text.trim(),
      });
      if (result.ok !== true) throw Error();
      if (current.current) submitted();
    } catch (code) {
      if (!current.current) return;
      if (code === 401 || code === 403) lock(code);
      else if (code === 409)
        warn('Ce brouillon existe déjà. Vérifie la liste Marketing avant d’en créer un autre.');
      else if (code === 400) warn('Vérifie le titre et le texte du brouillon.');
      else warn('Enregistrement non confirmé. Tu peux réessayer avec le même brouillon.');
    } finally {
      pending.current = false;
      if (current.current) work(false);
    }
  }
  return (
    <form className="tw-draft panel" onSubmit={save} autoComplete="off">
      <div>
        <h2>Nouveau brouillon · {brands[brand]}</h2>
        <p>Propose un texte à l’administrateur. Il choisira le média, la date et la diffusion.</p>
      </div>
      <fieldset disabled={busy}>
        <div className="tw-fields">
          <label>
            Réseau
            <select {...input('channel')}>
              {Object.entries(networkNames).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Langue
            <select {...input('language')}>
              {Object.entries(languages).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Titre
          <input required maxLength={100} {...input('title')} />
        </label>
        <label>
          Texte de la publication
          <textarea rows={7} maxLength={5000} required {...input('text')} />
        </label>
        <small>{number.format(form.text.length)} / 5 000 caractères</small>
        {error && (
          <p className="tw-error" role="alert">
            {error}
          </p>
        )}
        <div className="tw-controls">
          <button className="secondary" type="button" onClick={close}>
            Annuler
          </button>
          <button className="primary" type="submit" disabled={!form.title.trim() || !form.text.trim()}>
            {busy ? 'Enregistrement…' : 'Enregistrer le brouillon'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

createRoot(document.getElementById('root')).render(<Session />);
