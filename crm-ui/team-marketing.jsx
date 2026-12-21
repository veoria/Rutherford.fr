import { useEffect, useRef, useState } from 'react';
import { Icon, ViewSwitch } from '../components/reseller-print';
import { networkNames } from '../lib/crm/marketing-content';
import { Channel, Status, languages, names, states } from './marketing-common';
import { MarketingCalendar } from './marketing-calendar';
import './marketing.css';

const dateLabel = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', dateStyle: 'medium' });
const empty = { channel: 'linkedin', language: 'fr', title: '', text: '' };

export function TeamMarketing({ brand, rows, canDraft, dirtyRef, onDraft, open, readOnly = false }) {
  const [tab, go] = useState(0);
  const [channel, filter] = useState('');
  const [status, pick] = useState('');
  const [query, search] = useState('');
  const [draft, edit] = useState(null);
  const [notice, notify] = useState(false);
  const scroll = useRef(0);
  const pending = useRef(false);
  const composing = canDraft && draft?.brand === brand;
  // Use local indexes for the calendar. No post IDs or editable records leave the server.
  const visible = rows
    .map((row, id) => ({ ...row, id }))
    .filter((p) => (!channel || channel === p.channel) && (!status || status === p.status));
  const listed = visible.filter((p) => p.title.toLowerCase().includes(query.trim().toLowerCase()));
  const inspect = (post) => open({ post: rows[post.id] });
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(false), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  function start() {
    if (!canDraft || readOnly) return;
    scroll.current = window.scrollY;
    notify(false);
    edit({ id: crypto.randomUUID(), brand });
    window.scrollTo(0, 0);
  }
  function close() {
    if (pending.current || (dirtyRef.current && !window.confirm('Abandonner ce brouillon non enregistré ?')))
      return;
    edit(null);
    requestAnimationFrame(() => window.scrollTo(0, scroll.current));
  }
  function saved() {
    dirtyRef.current = false;
    edit(null);
    notify(true);
    filter('');
    pick('draft');
    search('');
    go(1);
    window.scrollTo(0, 0);
  }

  return (
    <div className="mk-root">
      <div className="heading mk-head">
        <div className="mk-row">
          <h1>{composing ? 'Studio' : 'Marketing'}</h1>
          <span className="mk-brand" data-brand={brand}>
            {names[brand]}
          </span>
        </div>
        {composing ? (
          <button type="button" className="secondary" onClick={close}>
            <Icon name="close" /> Fermer
          </button>
        ) : (
          canDraft && (
            <button type="button" className="primary" disabled={readOnly} onClick={start}>
              <Icon name="plus" /> Nouveau brouillon
            </button>
          )
        )}
      </div>
      {notice && (
        <div role="status" className="mk-notice">
          <Icon name="check" />
          Brouillon enregistré pour {names[brand]}. L’administrateur pourra le valider.
        </div>
      )}
      {composing && <Draft key={draft.id} {...{ draft, dirtyRef, pending, onDraft, saved }} />}
      <div hidden={composing}>
        <div className="mk-bar">
          <ViewSwitch labels={['Calendrier', 'Studio']} active={tab} onChange={go} />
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
              <option value="">Tous les statuts</option>
              {Object.entries(states).map(
                ([k, v]) =>
                  k !== 'cancelled' && (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  )
              )}
            </select>
          </div>
        </div>
        {tab === 0 ? (
          <MarketingCalendar posts={visible} onEdit={inspect} />
        ) : (
          <section className="panel mk-list">
            <div className="mk-section">
              <h2>
                Publications <small>· {listed.length}</small>
              </h2>
              <input
                type="search"
                aria-label="Chercher une publication"
                placeholder="Rechercher dans les titres…"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            {listed.map((p) => (
              <button className="mk-line" type="button" key={p.id} onClick={() => inspect(p)}>
                <Channel channel={p.channel} />
                <b>{p.title || 'Sans titre'}</b>
                <small>{p.date ? dateLabel.format(new Date(p.date)) : 'Sans date'}</small>
                <Status status={p.status} />
                <Icon name="next" />
              </button>
            ))}
            {!listed.length && (
              <div className="mk-blank">
                <h3>{rows.length ? 'Aucun résultat' : 'Aucune publication pour ' + names[brand]}</h3>
                {rows.length > 0 && (
                  <p>Modifie la recherche ou les filtres pour retrouver une publication.</p>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function Draft({ draft, dirtyRef, pending, onDraft, saved }) {
  const [form, set] = useState(empty);
  const [busy, work] = useState(false);
  const [error, warn] = useState('');
  const current = useRef(false);
  const { brand, id } = draft;
  const { language, channel } = form;
  const title = form.title.trim();
  const text = form.text.trim();
  useEffect(() => {
    current.current = true;
    function guard(e) {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', guard);
    return () => {
      current.current = false;
      dirtyRef.current = false;
      pending.current = false;
      window.removeEventListener('beforeunload', guard);
    };
  }, [dirtyRef, pending]);
  function change(key, value) {
    const next = { ...form, [key]: value };
    dirtyRef.current = Object.keys(empty).some((k) => next[k] !== empty[k]);
    warn('');
    set(next);
  }
  const input = (k) => ({ value: form[k], onChange: (e) => change(k, e.target.value) });
  async function save(e) {
    e.preventDefault();
    if (pending.current || !title || !text) return;
    pending.current = true;
    work(true);
    warn('');
    try {
      const result = await onDraft({ action: 'draft', brand, id, channel, language, title, text });
      if (result?.ok !== true) throw Error();
      if (current.current) saved();
    } catch (code) {
      if (!current.current) return;
      if (code === 401 || code === 403) warn('Vérifie ta connexion et tes droits pour cette société.');
      else if (code === 409) warn('Ce brouillon existe déjà. Vérifie la liste avant d’en créer un autre.');
      else if (code === 400) warn('Vérifie le titre et le texte du brouillon.');
      else warn('Enregistrement non confirmé. Tu peux réessayer avec le même brouillon.');
    } finally {
      if (current.current) {
        pending.current = false;
        work(false);
      }
    }
  }
  return (
    <form className="mk-editor" onSubmit={save} autoComplete="off">
      <section className="panel mk-compose">
        <div className="mk-section">
          <h2>Nouvelle publication</h2>
          <Status status="draft" />
        </div>
        <fieldset disabled={busy}>
          <div className="mk-networks" role="group" aria-label="Réseau de diffusion">
            {Object.keys(networkNames).map((k) => (
              <button key={k} type="button" aria-pressed={channel === k} onClick={() => change('channel', k)}>
                <Channel channel={k} />
              </button>
            ))}
          </div>
          <div className="mk-fields">
            <label>
              Titre
              <input required maxLength={100} placeholder="Ex. Réglage des encriers" {...input('title')} />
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
            Texte de la publication
            <textarea
              required
              rows={7}
              maxLength={5000}
              placeholder="Que veux-tu montrer aux imprimeurs ?"
              {...input('text')}
            />
          </label>
          <small>{form.text.length.toLocaleString('fr-FR')} / 5 000 caractères</small>
        </fieldset>
      </section>
      <div className="mk-side">
        <section className="panel mk-preview">
          <div className="mk-section">
            <h2>Aperçu</h2>
            <Channel channel={channel} />
          </div>
          <div className="mk-proof">
            <div className="mk-row">
              <b data-brand={brand}>{brand}</b>
              <div>
                <strong>{names[brand]}</strong>
                <small>Sans date · {languages[language]}</small>
              </div>
            </div>
            {title && (channel === 'youtube' || channel === 'tiktok') && <h3>{title}</h3>}
            {text ? <p>{text}</p> : <small>Ton texte apparaîtra ici.</small>}
          </div>
        </section>
        <section className="panel mk-actions">
          {error && (
            <div role="alert" className="mk-alert">
              {error}
            </div>
          )}
          <button type="submit" className="primary" disabled={busy || !title || !text}>
            {busy ? 'Enregistrement…' : 'Enregistrer le brouillon'}
          </button>
          <small>L’administrateur pourra ajouter un média, choisir la date et valider la diffusion.</small>
        </section>
      </div>
    </form>
  );
}
