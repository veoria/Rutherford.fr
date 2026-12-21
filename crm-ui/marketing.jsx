import { useState, useEffect, useRef } from 'react';
import { Icon, ViewSwitch } from '../components/reseller-print';
import { networkNames, parisTime, scheduleTime } from '../lib/crm/marketing-content';
import { Channel, Status, Media, ideas, names, states, contentFor, refFor, formatTime } from './marketing-common';
import { MarketingCalendar } from './marketing-calendar';
import { MarketingResults } from './marketing-results';
import { StudioEditor } from './marketing-editor';
import './marketing.css';

async function request(brand, body) {
  const response = await fetch('/admin/crm/marketing', {
    method: 'POST',
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    headers: { 'X-CRM-Request': '1', 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(body.action === 'schedule' ? 70000 : 24000),
    body: JSON.stringify({ ...body, brand }),
  });
  if (!response.ok) {
    const msg = response.status === 502 ? (await response.json()).message : null;
    const hint = {
      401: 'Session expirée. Rouvre le CRM pour continuer.',
      403: 'Accès réservé à l’administrateur des deux sociétés.',
      400: 'Vérifie le texte, le réseau, le média et les liens.',
      409: 'La fiche a changé, ce lien existe déjà ou la date ne convient pas. Recharge les données avant de recommencer.',
      412: 'Buffer n’est pas configuré pour cette société.',
    };
    throw new Error(
      msg || hint[response.status] || 'Service indisponible. Recharge les données pour vérifier le dernier état.'
    );
  }
  return response.json();
}

function BufferCheck({ brand }) {
  const [inventory, set] = useState(null);
  const [error, fail] = useState('');
  const [busy, wait] = useState(false);
  async function check() {
    wait(true);
    fail('');
    set(null);
    try { set((await request(brand, { action: 'inspectBuffer' })).inventory); }
    catch (e) { fail(e.message); }
    finally { wait(false); }
  }
  return (
    <div>
      <button className="secondary" disabled={busy} onClick={check}>
        {busy ? 'Vérification…' : 'Vérifier les comptes Buffer'}
      </button>
      {error && <p role="alert">{error}</p>}
      {inventory && <div role="status">
        <p>{inventory.length ? 'Comptes accessibles avec cette clé, toutes sociétés confondues. Vérifie chaque compte avant de le rattacher.' : 'La clé fonctionne. Aucun compte social accessible.'}</p>
        {inventory.map(c => <p key={c.id}>
          <b>{c.organization} · {Object.hasOwn(networkNames, c.channel) ? networkNames[c.channel] : c.channel} · {c.name}</b>
          {' · '}{c.type} · {c.active ? 'Actif' : 'À vérifier'} · <code>{c.id}</code>
        </p>)}
      </div>}
    </div>
  );
}

function Inspiration({ brand, onPick }) {
  return (
    <section className="mk-ideas">
      <h2>Idées pour {names[brand]}</h2>
      <div>
        {ideas[brand].map((p) => (
          <button type="button" className="panel" key={p.title} onClick={() => onPick(p)}>
            <Media url={p.mediaUrl} thumb />
            <span>
              <Channel channel={p.channel} />
              <b>{p.title}</b>
            </span>
            <Icon name="next" />
          </button>
        ))}
      </div>
    </section>
  );
}
const empty = { posts: [], channels: [] };
export function Marketing({ brand, chooseBrand, dirtyRef }) {
  if (brand === 'A')
    return (
      <section className="mk-root">
        <h1>Marketing</h1>
        <p>Choisis la société dont tu veux gérer les publications.</p>
        <div className="mk-row">
          {Object.entries(names).map(([k, v]) => (
            <button key={k} className="secondary" onClick={() => chooseBrand(k)}>
              {v}
            </button>
          ))}
        </div>
      </section>
    );
  return <Workspace key={brand} brand={brand} dirtyRef={dirtyRef} />;
}
function Workspace({ brand, dirtyRef }) {
  const [data, set] = useState(null),
    [busy, work] = useState(true),
    [error, fail] = useState(''),
    [notice, notify] = useState('');
  const [tab, go] = useState(0),
    [editor, edit] = useState(null),
    [channel, filter] = useState(''),
    [status, pick] = useState('');
  const [query, search] = useState('');
  const active = useRef(false),
    locked = useRef(false),
    scroll = useRef(0);
  const { posts, channels } = data || empty;
  async function load() {
    const next = await request(brand, { action: 'list' });
    if (next.brand !== brand || !Array.isArray(next.posts)) throw Error('Vérification de la société impossible.');
    if (active.current) set(next);
    return next.posts;
  }
  function showError(e) {
    fail(
      e instanceof TypeError || e.name === 'TimeoutError'
        ? 'Connexion interrompue. Vérifie l’état avant de répéter l’action.'
        : e.message
    );
  }
  async function reload() {
    if (locked.current) return;
    work(true);
    fail('');
    notify('');
    try {
      await load();
    } catch (e) {
      if (active.current) showError(e);
    } finally {
      if (active.current) work(false);
    }
  }
  useEffect(() => {
    active.current = true;
    reload();
    function guard(e) {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', guard);
    return () => {
      active.current = false;
      dirtyRef.current = false;
      window.removeEventListener('beforeunload', guard);
    };
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(''), 4500);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  function start(next) {
    if (busy) return;
    if (!editor) scroll.current = window.scrollY;
    notify('');
    fail('');
    edit(next);
    window.scrollTo(0, 0);
  }
  const open = (post) => start({ post });
  const create = (day, idea) => start({ day, idea, id: crypto.randomUUID() });
  const duplicate = (post) => start({ copy: post, id: crypto.randomUUID() });
  function close(force = false) {
    if (!force && (busy || (dirtyRef.current && !window.confirm('Quitter sans enregistrer les modifications ?'))))
      return;
    edit(null);
    fail('');
    dirtyRef.current = false;
    requestAnimationFrame(() => window.scrollTo(0, scroll.current));
  }
  async function update(command, message) {
    if (locked.current || busy) return;
    locked.current = true;
    work(true);
    fail('');
    notify('');
    try {
      await request(brand, command);
      const rows = await load();
      if (!active.current) return;
      if (editor) {
        const saved = rows.find((p) => p.id === command.id);
        if (!saved) throw Error('Publication introuvable. Actualise le calendrier.');
        if (command.action === 'cancel') close(true);
        else edit({ post: saved });
      }
      notify(message);
    } catch (e) {
      if (!active.current) return;
      if (['schedule', 'refresh'].includes(command.action)) {
        try {
          const rows = await load(),
            latest = rows.find((p) => p.id === command.id);
          if (latest && editor && active.current) edit({ post: latest });
        } catch {
          /* retain original error */
        }
      }
      showError(e);
      window.scrollTo(0, 0);
    } finally {
      locked.current = false;
      if (active.current) work(false);
    }
  }
  function move(post, date) {
    const scheduledAt = scheduleTime(
      date + 'T' + (post.scheduledAt ? parisTime(post.scheduledAt).slice(11) : '09:00')
    );
    if (!scheduledAt) {
      fail('Heure ambiguë ou inexistante à Paris. Ouvre la publication pour choisir une autre heure.');
      return;
    }
    update(
      { action: 'save', ...refFor(post), content: { ...contentFor(post), scheduledAt } },
      'Brouillon déplacé.'
    );
  }
  const refresh = (post) => update({ action: 'refresh', ...refFor(post) }, 'État vérifié auprès de Buffer.');
  const filtered = posts.filter(
    (p) => (!channel || p.channel === channel) && (status ? p.status === status : p.status !== 'cancelled')
  );
  const listed = filtered.filter((p) =>
    (p.title + ' ' + p.text).toLowerCase().includes(query.trim().toLowerCase())
  );
  const saved = editor?.post;
  const messages = (
    <>
      {busy && (
        <div className="mk-busy" role="status">
          {data ? 'Mise à jour…' : 'Ouverture du calendrier…'}
        </div>
      )}
      {error && (
        <div className="mk-alert" role="alert">
          {error}
          <button
            type="button"
            className="all"
            disabled={busy}
            onClick={() => {
              if (!editor || !dirtyRef.current || window.confirm('Abandonner les modifications et recharger ?')) {
                close(true);
                reload();
              }
            }}
          >
            Recharger
          </button>
        </div>
      )}
      {notice && (
        <div role="status" className="mk-notice">
          <Icon name="check" />
          {notice}
        </div>
      )}
    </>
  );
  return (
    <div className="mk-root">
      <div className="mk-head">
        <div className="mk-row">
          <h1>{editor ? 'Studio' : 'Marketing'}</h1>
          <span className="mk-brand" data-brand={brand}>
            {names[brand]}
          </span>
        </div>
        {editor ? (
          <button className="secondary" type="button" onClick={() => close()} disabled={busy}>
            <Icon name="close" /> Fermer
          </button>
        ) : (
          <button type="button" className="primary" disabled={!data || busy} onClick={() => create()}>
            <Icon name="plus" />
            Nouvelle publication
          </button>
        )}
      </div>
      {messages}
      {editor && (
        <StudioEditor
          key={saved ? saved.id + ':' + saved.revision : editor.id}
          {...{ editor, brand, dirtyRef, channels, update, busy, refresh, duplicate }}
        />
      )}
      {data && (
        <div hidden={!!editor}>
          <div className="mk-bar">
            <ViewSwitch labels={['Calendrier', 'Studio', 'Performances']} active={tab} onChange={go} />
            {tab !== 2 && (
              <div className="mk-filters">
                <select aria-label="Réseau" value={channel} onChange={(e) => filter(e.target.value)}>
                  <option value="">Tous les réseaux</option>
                  {Object.entries(networkNames).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <select aria-label="Statut" value={status} onChange={(e) => pick(e.target.value)}>
                  <option value="">Hors archives</option>
                  {Object.entries(states).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {tab === 0 && (
            <MarketingCalendar posts={filtered} onEdit={open} onCreate={create} onMove={move} busy={busy} />
          )}
          {tab === 1 && (
            <section className="panel mk-list">
              <div className="mk-section">
                <h2>
                  Publications <small>· {listed.length}</small>
                </h2>
                <input
                  type="search"
                  aria-label="Chercher une publication"
                  placeholder="Rechercher dans les textes…"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
              {listed.map((p) => (
                <button className="mk-line" type="button" key={p.id} disabled={busy} onClick={() => open(p)}>
                  <Channel channel={p.channel} />
                  <b>{p.title}</b>
                  <small>{p.scheduledAt ? formatTime.format(new Date(p.scheduledAt)) : 'Sans date'}</small>
                  <Status status={p.status} />
                  <Icon name="next" />
                </button>
              ))}
              {!listed.length && (
                <div className="mk-blank">
                  <h3>{posts.length ? 'Aucun résultat' : 'Ta première publication'}</h3>
                  <p>
                    {posts.length
                      ? 'Modifie les filtres pour retrouver un contenu.'
                      : 'Choisis une idée ci-dessous ou ouvre un brouillon vierge. Tu peux aussi saisir une publication déjà diffusée.'}
                  </p>
                  <button type="button" disabled={busy} className="secondary" onClick={() => create()}>
                    Ouvrir un brouillon
                  </button>
                </div>
              )}
            </section>
          )}
          {tab === 2 && (
            <MarketingResults
              brand={brand}
              posts={posts}
              onEdit={open}
              onCreate={() => create()}
              onRefresh={refresh}
              busy={busy}
            />
          )}
          {tab !== 2 && (tab === 1 || posts.length === 0) && (
            <Inspiration brand={brand} onPick={(idea) => create(null, idea)} />
          )}
          <details className="mk-buffer panel">
            <summary>
              <i data-ready={!!channels.length} />
              {channels.length
                ? 'Buffer configuré · ' + channels.map((c) => networkNames[c]).join(', ')
                : 'Buffer non connecté'}
              <span>{channels.length ? 'Fonctionnement' : 'Préparer la connexion'}</span>
            </summary>
            {!channels.length && (
              <>
                <p>
                  Les brouillons et les validations restent ici. Pour démarrer, relie tes comptes sociaux à Buffer.
                  Vérifie le nom de la page ou du compte associé à chaque réseau.
                </p>
                <p>
                  Dans Buffer, ouvre Settings → API. La clé privée et les identifiants des comptes par société se
                  configurent sur le serveur Vercel. Ne colle aucune clé dans le Studio ni dans le chat.
                </p>
              </>
            )}
            <p>
              Seule l’action « Programmer sur Buffer » transmet une version validée. Les agents ne peuvent pas la
              déclencher. Pour éviter les doublons, vérifie le planning Loomly avant de programmer le même contenu.
            </p>
            <BufferCheck key={brand} brand={brand} />
            <a target="_blank" rel="noopener noreferrer" href="https://publish.buffer.com/">
              Ouvrir Buffer ↗
            </a>
          </details>
        </div>
      )}
    </div>
  );
}
