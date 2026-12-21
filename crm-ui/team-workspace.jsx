import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { ctx, CrmFrame, createViews, brands, stages, status, I, fr, norm } from './workspace';
import { available, companyData, collectPages, navigation } from './team-model.mjs';
import { previewTarget, previewCommand } from './team-preview.mjs';
import { TeamMarketing } from './team-marketing';
import { TeamDay } from './day';
import { mailboxReturn } from './mailbox.mjs';
import { Ideas } from './ideas';
import { Academy } from './academy';
import { Dashboard, TeamRecords, TeamSheet } from './team-views';
import './team-workspace.css';

const preview = document.body.dataset.crmView === 'preview';
const target = preview ? previewTarget(location.hash) : null;
const adminHref = '/admin/crm#permissions' + (target ? '/' + target.id : '');
const prefix = target ? '#' + target.id + ':' + target.revision + '/' : '#';

async function call(body, signal) {
  const command = preview ? previewCommand(target, body) : body;
  const request = new AbortController();
  const cancel = () => request.abort();
  const timer = setTimeout(cancel, 25000);
  signal?.addEventListener('abort', cancel);
  try {
    const response = await fetch(preview ? '/admin/crm/apercu/data' : '/account/crm/data', {
      method: 'POST',
      credentials: 'same-origin',
      mode: 'same-origin',
      redirect: 'error',
      cache: 'no-store',
      headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      signal: request.signal,
    });
    if (!response.ok) throw response.status;
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
function PreviewBanner({ email }) {
  return (
    <div className="tw-preview" role="region" aria-label="Aperçu administrateur">
      <I n="eye" z={21} />
      <span>
        <small>Aperçu · Lecture seule</small>
        <b className="cut" title={email}>
          {email}
        </b>
      </span>
      <a href={adminHref}>
        <I n="back" z={16} />
        Retour à l’administration
      </a>
    </div>
  );
}
function End({ denied }) {
  if (preview)
    return (
      <section className="tw-end panel">
        <h1>Aperçu indisponible</h1>
        <p role="alert">
          {denied
            ? 'La session, le profil ou les droits ont changé. Rouvre la fiche du collaborateur pour vérifier ses accès.'
            : 'La connexion au CRM a été interrompue.'}
        </p>
        <a href={adminHref} className="primary">
          Retour à l’administration
        </a>
      </section>
    );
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
    set({ denied: code === 401 || code === 403 || code === 409 });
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
          (!preview || me.revision === target?.revision) &&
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
  const [b, setBrand] = useState(() => mailboxReturn(options, preview)?.brand || options[0]);
  const [page, setPage] = useState('home');
  const dualSales = ['R', 'V'].every((key) => me[key].permissions.includes('sales'));
  const pages = navigation(available(me, b), dualSales);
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
    const next = navigation(available(me, company), dualSales).includes(k) ? k : 'home';
    if ((next !== page || company !== b) && !leave()) {
      history.replaceState(null, '', prefix + page);
      return;
    }
    reset();
    setBrand(company);
    setPage(next);
    history.replaceState(null, '', prefix + next);
  }
  useEffect(() => {
    const route = () => {
      if (preview) {
        const current = previewTarget(location.hash);
        if (current?.id !== target.id || current.revision !== target.revision) return lock(403);
      }
      go(location.hash.slice(prefix.length) || 'home');
    };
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
    if (location.hash && location.hash.slice(prefix.length) !== page) route();
    window.addEventListener('hashchange', route);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('hashchange', route);
      window.removeEventListener('keydown', key);
    };
  }, [b, page]);
  const account = {
    me,
    preview,
    previewBanner: preview && <PreviewBanner email={me.email} />,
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
      {account.previewBanner}
      <CrmFrame
        keepCompany
        {...{ menu, H, switcher, T, options }}
        accountLabel="Mon compte"
        accountHref={preview ? undefined : '/account'}
        infoLabel="Mes accès et actualisation"
        searchHint="Rechercher dans le CRM…"
        navigation={(nav) => (
          <>
            <h4>Commercial</h4>
            {pages.filter((k) => !['val', 'press', 'support', 'academy', 'ideas'].includes(k)).map(nav)}
            {pages.includes('val') && (
              <>
                <h4>Technique</h4>
                {['val', 'press', 'support'].map(nav)}
              </>
            )}
            <h4>Équipe</h4>
            {nav('academy')}
            {nav('ideas')}
            {chat && (
              <>
                <h4>Connexions</h4>
                {preview ? (
                  <button
                    disabled
                    className="navitem"
                    title="Connexion personnelle indisponible dans l’aperçu"
                  >
                    <I n="chat" /> ChatGPT <I n="lock" z={14} />
                  </button>
                ) : (
                  <a className="navitem team-chat" href="/account/crm/chatgpt">
                    <I n="chat" />
                    ChatGPT
                    <I n="up" z={14} />
                  </a>
                )}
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
        {page === 'academy' ? (
          <Academy key={b} brand={b} go={go} pages={pages} chat={chat} preview={preview}
            drafts={me[b].permissions.includes('drafts')} />
        ) : (
          <Company key={b + ':' + refresh} {...{ account, lock, stack, close, back }} />
        )}
      </CrmFrame>
    </ctx.Provider>
  );
}

function Company({ account, lock, stack, close, back }) {
  const { me, b, page, open, dirtyRef, pending } = account;
  const [source, setSource] = useState(null);
  const [year, Y] = useState(null);
  const [error, fail] = useState(false);
  const [syncError, warn] = useState(false);
  const controller = useRef(null);
  const areas = available(me, b);
  const requestIdeas = useCallback(async (payload, signal) => {
    if (!['ideas', 'suggest'].includes(payload.action)) throw 403;
    try {
      return await call({ ...payload, brand: b, revision: me.revision }, signal);
    } catch (code) {
      if (!signal?.aborted && [401, 403].includes(code)) lock(code);
      throw code;
    }
  }, [b, me.revision]);
  const requestDay = useCallback(
    async (payload, signal) => {
      if (payload.brand !== b || !['day', 'dayStatus', 'acquisition', 'acquisitionStatus'].includes(payload.action)) throw 403;
      try {
        return await call({ ...payload, revision: me.revision }, signal);
      } catch (code) {
        if (!signal.aborted && ([401, 403].includes(code) || (code === 409 && payload.action !== 'acquisitionStatus'))) lock(code);
        throw code;
      }
    },
    [b, me.revision]
  );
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
    const tasks = areas.map(async (module) => [module, await load(module, request.signal)]);
    if (areas.includes('sales')) {
      tasks.push(
        call({ action: 'overview', brand: b, revision: me.revision }, request.signal)
          .then((overview) => ['overview', overview])
          .catch((code) => {
            if ([401, 403, 409].includes(code)) throw code;
            return ['overview', null];
          })
      );
    }
    Promise.all(tasks)
      .then((entries) => {
        if (!request.signal.aborted) setSource(Object.fromEntries(entries));
      })
      .catch((code) => {
        if (request.signal.aborted) return;
        request.abort();
        if ([401, 403, 409].includes(code)) lock(code);
        else fail(true);
      });
    return () => request.abort();
  }, [me.revision, b]);
  const model = useMemo(() => {
    if (!source) return null;
    const data = companyData(b, source, { norm, fr, stages, status });
    const iso = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(
      source.overview ? new Date(source.overview.asOf) : new Date()
    );
    const current = Number(iso.slice(0, 4));
    const views = createViews({
      current,
      scopes: [b],
      orgs: data.orgs,
      shared: data.shared,
      orgCounts: source.overview?.orgCounts,
      orgFor: () => data.organizations,
      dataFor: () => data.ds,
      proper: (d) => d.t,
      restricted: true,
    });
    return { ...data, ...views, current, iso, areas };
  }, [source, b]);
  async function onDraft(cmd) {
    if (
      preview ||
      pending.current ||
      cmd.brand !== b ||
      cmd.action !== 'draft' ||
      !me[b].permissions.includes('drafts')
    )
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
      {page === 'ideas' ? (
        <Ideas brand={b} {...{ preview, dirtyRef }} request={requestIdeas} />
      ) : page === 'day' ? (
        <TeamDay
          brand={b}
          canProspect={areas.includes('contacts')}
          {...{ requestDay, preview }}
          openDeal={(id) => {
            const d = model.byId.get(id);
            if (d) open({ d });
            else account.update();
          }}
        />
      ) : (page === 'home' || page === 'shared') && source.overview === null ? (
        <section className="panel empty" role="alert">
          Les indicateurs ne sont pas disponibles pour le moment.
          <button className="secondary" onClick={account.update}>
            Réessayer
          </button>
        </section>
      ) : page === 'home' ? (
        <Dashboard model={model} year={year || String(model.current)} Y={Y} />
      ) : page === 'pipeline' ? (
        <Board />
      ) : page === 'org' || page === 'shared' ? (
        <OrgView key={page} common={page === 'shared'} />
      ) : page === 'marketing' ? (
        <>
          {syncError && (
            <button className="secondary" onClick={account.update}>
              Actualiser les publications
            </button>
          )}
          <TeamMarketing
            brand={b}
            readOnly={preview}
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
