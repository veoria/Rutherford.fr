import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { ctx, CrmFrame, createViews, brands, stages, status, I, fr, norm } from './workspace';
import { available, companyData, collectPages, navigation } from './team-model.mjs';
import { TeamMarketing } from './team-marketing';
import { Dashboard, TeamRecords, TeamSheet } from './team-views';
import './team-workspace.css';

async function call(body, signal) {
  const request = new AbortController();
  const cancel = () => request.abort();
  const timer = setTimeout(cancel, 25000);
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
      document.body.setAttribute('data-crm-locked', '');
      pending?.abort();
    };
    async function verify() {
      if (closed.current) {
        document.body.removeAttribute('data-crm-locked');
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
          ['R', 'V'].every((k) => Array.isArray(me[k]?.permissions));
        if (!valid || !['R', 'V'].some((k) => available(me, k).length)) return lock(403);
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
    if (!document.hidden && session) document.body.removeAttribute('data-crm-locked');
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
  const options = ['R', 'V'].filter((k) => available(me, k).length);
  const [b, setBrand] = useState(options[0]);
  const [page, setPage] = useState('home');
  const pages = navigation(available(me, b));
  const [menu, H] = useState(false),
    [switcher, T] = useState(false),
    [stack, S] = useState([]);
  const dirtyRef = useRef(false),
    pending = useRef(false);
  const chat = me.mcpEnabled && me[b].chatgpt;
  const [refresh, reload] = useState(0);
  const close = () => S([]);
  const back = () => S((s) => s.slice(0, -1));
  function reset() {
    H(false);
    T(false);
    close();
    window.scrollTo(0, 0);
  }
  function open(item) {
    H(false);
    T(false);
    S((s) => [...s, item]);
  }
  function leave() {
    return (
      !pending.current && (!dirtyRef.current || window.confirm('Quitter sans enregistrer le brouillon ?'))
    );
  }
  function go(k, company = b) {
    if (!options.includes(company)) return;
    const next = navigation(available(me, company)).includes(k) ? k : 'home';
    if ((next !== page || company !== b) && !leave()) {
      history.replaceState(null, '', '#' + page);
      return;
    }
    reset();
    setBrand(company);
    setPage(next);
    history.replaceState(null, '', '#' + next);
  }
  useEffect(() => {
    const route = () => go(location.hash.slice(1));
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (document.querySelector('dialog[open]')) return;
        H(false);
        T(false);
        S([{ search: true }]);
      }
      if (e.key === 'Escape') {
        H(false);
        T(false);
      }
    };
    if (location.hash && location.hash.slice(1) !== page) route();
    window.addEventListener('hashchange', route);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('hashchange', route);
      window.removeEventListener('keydown', key);
    };
  }, [b, page]);
  const account = {
    me,
    b,
    page,
    go,
    brand: (k) => go(page, k),
    open,
    chat,
    pages,
    dirtyRef,
    pending,
    update: () => {
      if (leave()) {
        reset();
        reload((i) => i + 1);
      }
    },
  };
  return (
    <ctx.Provider value={account}>
      <CrmFrame
        keepCompany
        {...{ menu, H, switcher, T, options }}
        accountLabel="Mon compte"
        accountHref="/account"
        infoLabel="Mes accès et actualisation"
        searchHint="Rechercher dans le CRM…"
        navigation={(nav) => (
          <>
            <h4>Commercial</h4>
            {pages.filter((k) => !['val', 'press', 'support'].includes(k)).map(nav)}
            {pages.includes('val') && (
              <>
                <h4>Technique</h4>
                {['val', 'press', 'support'].map(nav)}
              </>
            )}
            {chat && (
              <>
                <h4>Connexions</h4>
                <a className="navitem team-chat" href="/account/crm/chatgpt">
                  <I n="chat" />
                  ChatGPT
                  <I n="up" z={14} />
                </a>
              </>
            )}
          </>
        )}
        sideFooter={
          <button onClick={() => open({ infoPage: true })}>
            <I n="lock" />
            <span>
              <b>Mes accès</b>
              <small className="cut">{me.email}</small>
            </span>
            <I n="info" z={15} />
          </button>
        }
      >
        <Company key={b + ':' + refresh} {...{ account, lock, stack, close, back }} />
      </CrmFrame>
    </ctx.Provider>
  );
}

function Company({ account, lock, stack, close, back }) {
  const { me, b, page, open, dirtyRef, pending } = account;
  const [source, setSource] = useState(null);
  const [error, fail] = useState(false);
  const [syncError, warn] = useState(false);
  const controller = useRef(null);
  const areas = available(me, b);
  const load = (module, signal) =>
    collectPages(
      (offset) =>
        call(
          {
            action: 'workspace',
            brand: b,
            module,
            revision: me.revision,
            offset,
          },
          signal
        ),
      signal
    );

  useEffect(() => {
    const request = new AbortController();
    controller.current = request;
    Promise.all(areas.map(async (module) => [module, await load(module, request.signal)]))
      .then((entries) => {
        if (!request.signal.aborted) setSource(Object.fromEntries(entries));
      })
      .catch((code) => {
        if (request.signal.aborted) return;
        request.abort();
        if ([401, 403].includes(code)) lock(code);
        else fail(true);
      });
    return () => request.abort();
  }, [me.revision, b]);
  const model = useMemo(() => {
    if (!source) return null;
    const data = companyData(b, source, { norm, fr, stages, status });
    const current = Number(
      new Intl.DateTimeFormat('fr-FR', { year: 'numeric', timeZone: 'Europe/Paris' }).format(new Date())
    );
    const views = createViews({
      current,
      scopes: [b],
      orgs: data.orgs,
      orgFor: () => data.organizations,
      dataFor: () => data.ds,
      proper: (d) => d.t,
      restricted: true,
    });
    return { ...data, ...views, current, areas };
  }, [source, b]);
  async function onDraft(cmd) {
    if (pending.current || cmd.brand !== b || cmd.action !== 'draft' || !me[b].permissions.includes('drafts'))
      throw 403;
    const signal = controller.current.signal;
    pending.current = true;
    try {
      const result = await call(cmd, signal);
      // A failure refreshing the list after a successful insert isn't a failed save.
      try {
        const marketing = await load('marketing', signal);
        if (!signal.aborted) {
          setSource((s) => ({ ...s, marketing }));
          warn(false);
        }
      } catch (code) {
        if (!signal.aborted) [401, 403].includes(code) ? lock(code) : warn(true);
      }
      return result;
    } catch (code) {
      if (!signal.aborted && [401, 403].includes(code)) lock(code);
      throw code;
    } finally {
      pending.current = false;
    }
  }
  if (error)
    return (
      <section className="panel empty" role="alert">
        Impossible de charger les dossiers de {brands[b]}.
        <button className="secondary" onClick={account.update}>
          Réessayer
        </button>
      </section>
    );
  if (!model)
    return (
      <div role="status" className="empty">
        Ouverture du CRM…
      </div>
    );
  const { Board, OrgView } = model;
  return (
    <>
      {page === 'home' ? (
        <Dashboard model={model} />
      ) : page === 'pipeline' ? (
        <Board />
      ) : page === 'org' ? (
        <OrgView />
      ) : page === 'marketing' ? (
        <>
          {syncError && (
            <button className="secondary" onClick={account.update}>
              Actualiser les publications
            </button>
          )}
          <TeamMarketing
            brand={b}
            rows={model.marketing}
            canDraft={me[b].permissions.includes('drafts')}
            {...{ dirtyRef, onDraft, open }}
          />
        </>
      ) : (
        <TeamRecords key={page} model={model} />
      )}
      <footer>
        Rutherford CRM <span>·</span> {brands[b]}
        <button onClick={() => open({ infoPage: true })}>
          Mes accès <I n="info" z={14} />
        </button>
      </footer>
      {stack.length > 0 && <TeamSheet {...{ stack, close, back, model }} />}
    </>
  );
}

createRoot(document.getElementById('root')).render(<Session />);
