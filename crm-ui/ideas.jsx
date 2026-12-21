import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/reseller-print';
import './ideas.css';

const names = { R: 'Rutherford', V: 'VEORIA' };
const statuses = {
  review: 'À étudier',
  accepted: 'Retenue',
  progress: 'En cours',
  done: 'Réalisée',
  declined: 'Non retenue',
};
const filters = {
  all: 'Toutes les idées',
  mine: 'Mes idées',
  review: 'À étudier',
  accepted: 'Retenues',
  progress: 'En cours',
  done: 'Réalisées',
  declined: 'Non retenues',
};
const date = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium' });
const pageSize = 20;

function Status({ status }) {
  return <span className="ideas-status" data-status={status}>{statuses[status]}</span>;
}

function Picker({ options, ...props }) {
  return (
    <span className="ideas-picker">
      <select {...props}>
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
      <Icon name="down" size={15} />
    </span>
  );
}

function Idea({ item, decide, disabled }) {
  return (
    <article className="ideas-item">
      <div className="ideas-row">
        <Status status={item.status} />
        <small>
          {item.mine ? 'Moi' : item.author} · <time dateTime={item.created}>{date.format(new Date(item.created))}</time>
        </small>
      </div>
      <h2>{item.title}</h2>
      <p>{item.description}</p>
      {item.response && (
        <div className="ideas-response">
          <strong>Réponse de l’administrateur</strong>
          <small> · <time dateTime={item.updated}>{date.format(new Date(item.updated))}</time></small>
          <p>{item.response}</p>
        </div>
      )}
      {decide && (
        <button type="button" className="ideas-link" disabled={disabled} onClick={() => decide(item)}>
          {item.response || item.status !== 'review' ? 'Modifier le suivi' : 'Donner une suite'}
          <Icon name="next" size={14} />
        </button>
      )}
    </article>
  );
}

function Editor({ brand, initial, dirtyRef, request, close, saved, reload, latest }) {
  const creating = initial.action === 'suggest';
  const [form, set] = useState(initial);
  const [error, fail] = useState('');
  const [conflict, block] = useState(false);
  const [busy, saving] = useState(false);
  const pending = useRef(null);
  const panel = useRef(null);
  const changed = creating
    ? !!(form.title || form.description)
    : form.status !== initial.status || form.response !== initial.response;
  const valid = creating
    ? form.title.trim().length >= 3 && form.description.trim().length > 0
    : changed && (form.status !== 'declined' || !!form.response.trim());
  useEffect(() => {
    dirtyRef.current = changed;
  }, [dirtyRef, changed]);
  useEffect(() => {
    const guard = (e) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    panel.current.scrollIntoView({ block: 'nearest' });
    panel.current.querySelector('input, select')?.focus({ preventScroll: true });
    return () => {
      pending.current?.abort();
      dirtyRef.current = false;
      window.removeEventListener('beforeunload', guard);
    };
  }, [dirtyRef]);
  function field(key) {
    return {
      value: form[key],
      onChange: (event) => {
        set({ ...form, [key]: event.target.value });
        if (!conflict) fail('');
      },
    };
  }
  async function submit(event) {
    event.preventDefault();
    if (pending.current || !valid || conflict) return;
    const controller = new AbortController();
    pending.current = controller;
    saving(true);
    fail('');
    try {
      const { action, idea } = form;
      const payload = creating
        ? { action, idea, title: form.title.trim(), description: form.description.trim() }
        : { action, idea, version: form.version, status: form.status, response: form.response.trim() };
      const result = await request(payload, controller.signal);
      if (result?.ok !== true) throw Error();
      if (!controller.signal.aborted) saved(creating);
    } catch (code) {
      if (controller.signal.aborted) return;
      if (code === 409) {
        block(true);
        fail(creating
          ? 'Cette idée existe déjà. Vérifie tes idées avant de fermer ce brouillon.'
          : 'Le suivi a changé. Vérifie la dernière décision avant de reprendre ton brouillon.');
        reload(creating);
      } else if (code === 401 || code === 403) fail('Vérifie ta session et tes droits pour cette société.');
      else if (code === 400) fail('Vérifie les champs du formulaire.');
      else fail('Enregistrement non confirmé. Ton brouillon est conservé ici. Réessaie dans un instant.');
    } finally {
      if (!controller.signal.aborted) {
        pending.current = null;
        saving(false);
      }
    }
  }
  return (
    <form className="panel ideas-form" ref={panel} onSubmit={submit} autoComplete="off">
      <h2>{creating ? 'Nouvelle idée' : initial.title}</h2>
      {!creating && <p>{initial.description}</p>}
      <fieldset disabled={busy}>
        {creating ? (
          <>
            <label>
              Titre
              <input aria-label="Titre" required minLength={3} maxLength={100} placeholder="Ex. Filtrer les presses par format" {...field('title')} />
            </label>
            <label>
              Description
              <textarea aria-label="Description" required rows={4} maxLength={1500} placeholder="Que souhaites-tu améliorer ? Dans quelle situation ?" {...field('description')} />
            </label>
          </>
        ) : (
          <>
            <label>
              Statut
              <Picker aria-label="Statut" options={statuses} {...field('status')} />
            </label>
            <label>
              {form.status === 'declined' ? 'Motif de la décision (obligatoire)' : 'Réponse à l’équipe'}
              <textarea
                rows={4}
                maxLength={1000}
                required={form.status === 'declined'}
                placeholder="Explique ta décision ou indique la prochaine étape."
                {...field('response')}
              />
            </label>
          </>
        )}
        <div className="ideas-row ideas-info">
          <small>Visible par toute l’équipe {names[brand]}. Évite les données confidentielles.</small>
          <small>{creating ? form.description.length + ' / 1 500' : form.response.length + ' / 1 000'}</small>
        </div>
        {error && <p className="ideas-error" role="alert">{error}</p>}
        {conflict && !creating && (
          latest && latest.version !== form.version ? (
            <div className="ideas-response">
              <strong>Décision publiée · {statuses[latest.status]}</strong>
              <p>{latest.response || 'Aucune réponse publiée.'}</p>
              <button
                type="button"
                className="ideas-link"
                onClick={() => {
                  set({ ...form, version: latest.version });
                  block(false);
                  fail('');
                }}
              >
                Reprendre mon brouillon
              </button>
            </div>
          ) : <small>Retrouve cette idée dans la liste ci-dessous. Ton brouillon restera ouvert.</small>
        )}
        <div className="ideas-row ideas-submit">
          <button type="button" className="secondary" onClick={() => {
            if (!changed || window.confirm('Abandonner ce brouillon ?')) close();
          }}>
            Annuler
          </button>
          <button type="submit" className="primary" disabled={!valid || conflict}>
            {busy ? 'Enregistrement…' : creating ? 'Soumettre mon idée' : 'Publier la décision'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

function Board({ brand, admin, preview, request, dirtyRef }) {
  const [query, search] = useState({ filter: 'all', offset: 0 });
  const [page, show] = useState(null);
  const [error, fail] = useState('');
  const [draft, compose] = useState(null);
  const [notice, notify] = useState('');
  const localDirty = useRef(false);
  const current = useRef(request);
  const list = useRef(null);
  const { filter, offset } = query;
  const loading = !page && !error;
  useEffect(() => {
    current.current = request;
  }, [request]);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function read() {
      try {
        const result = await current.current({ action: 'ideas', ...query }, signal);
        if (signal.aborted) return;
        if (!Array.isArray(result?.items) || !Number.isInteger(result.total)) throw Error();
        if (offset > 0 && result.total <= offset) search({ filter, offset: 0 });
        else show(result);
      } catch (code) {
        if (!signal.aborted) fail(code === 401 || code === 403
          ? 'Vérifie ton accès aux idées de cette société.'
          : 'Impossible de charger les idées pour le moment.');
      }
    }
    read();
    return () => controller.abort();
  }, [query]);
  function load(value = filter, start = 0, message = '') {
    fail('');
    notify(message);
    show(null);
    search({ filter: value, offset: start });
  }
  function start(item) {
    if (preview || draft || (item && !admin)) return;
    notify('');
    compose(item
      ? { ...item, action: 'decide' }
      : { action: 'suggest', idea: crypto.randomUUID(), title: '', description: '' });
  }
  function changePage(next) {
    load(filter, next);
    list.current.scrollIntoView({ block: 'start' });
  }
  return (
    <div className="ideas-root">
      <div className="heading ideas-head">
        <div>
          <div className="ideas-row">
            <h1>Boîte à idées</h1>
            <span className="ideas-brand" data-brand={brand}>{names[brand]}</span>
          </div>
          <p>Propose une amélioration et suis les décisions de l’équipe.</p>
        </div>
        <button type="button" className="primary" disabled={preview || !!draft} onClick={() => start()}>
          <Icon name="plus" /> Proposer une idée
        </button>
      </div>
      {draft && !preview && (
        <Editor
          key={draft.idea}
          brand={brand}
          initial={draft}
          request={request}
          dirtyRef={dirtyRef || localDirty}
          close={() => compose(null)}
          latest={page?.items.find((item) => item.idea === draft.idea)}
          reload={(creating) => load(creating ? 'mine' : 'all')}
          saved={(creating) => {
            compose(null);
            load(creating ? 'mine' : filter, creating ? 0 : offset, creating
              ? 'Idée soumise. Elle est visible par l’équipe ' + names[brand] + '.'
              : 'Décision publiée pour l’équipe ' + names[brand] + '.');
          }}
        />
      )}
      {notice && <div role="status" className="ideas-row ideas-success"><Icon name="check" /> {notice}</div>}
      <section ref={list} className="panel ideas-list" aria-label="Idées de l’équipe" aria-busy={loading}>
        <div className="ideas-row ideas-toolbar">
          <Picker options={filters} aria-label="Filtrer les idées" value={filter} onChange={(e) => load(e.target.value)} />
          {page && <strong>{page.total.toLocaleString('fr-FR')} idée{page.total > 1 ? 's' : ''}</strong>}
          <button type="button" className="ideas-link" disabled={loading} onClick={() => load(filter, offset)}>
            Actualiser
          </button>
        </div>
        {error ? (
          <p className="ideas-error" role="alert">{error}</p>
        ) : loading ? (
          <p className="ideas-blank" role="status">Chargement des idées…</p>
        ) : !page.total ? (
          <div className="ideas-blank">
            <div className="ideas-bulb" aria-hidden="true">
              <svg width="38" height="38" viewBox="0 0 32 32" stroke="currentColor" strokeWidth="1.85" fill="none" strokeLinecap="round">
                <path d="M12 22c0-4-4.5-4-4.5-10a8.5 8.5 0 0 1 17 0C24.5 18 20 18 20 22z" fill="var(--ecg-Y)" />
                <path d="M13 25h6m-5 3h4m-2-6v-8l-3-3m3 3 3-3" />
              </svg>
            </div>
            <h2>{filter === 'all' ? 'La première idée reste à écrire' : 'Aucune idée dans cette sélection'}</h2>
            {filter === 'all'
              ? <p>Une tâche répétitive, une information difficile à trouver ? Décris ce qui te ferait gagner du temps.</p>
              : <button className="ideas-link" type="button" onClick={() => load('all')}>Voir toutes les idées</button>}
          </div>
        ) : (
          page.items.map((item) => (
            <Idea key={item.idea} item={item} disabled={!!draft} decide={admin && !preview ? start : null} />
          ))
        )}
        {page && page.total > pageSize && (
          <div className="ideas-row ideas-pages">
            <button type="button" className="secondary" disabled={!offset} onClick={() => changePage(offset - pageSize)}>
              Précédent
            </button>
            <small>{offset + 1}–{Math.min(offset + pageSize, page.total)} sur {page.total}</small>
            <button type="button" className="secondary" disabled={offset + pageSize >= page.total} onClick={() => changePage(offset + pageSize)}>
              Suivant
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

// Scope the list, pending requests and drafts to the displayed company and role.
export function Ideas({ brand, admin = false, preview = false, request, dirtyRef }) {
  return <Board key={[brand, admin, preview].join('/')} {...{ brand, admin, preview, request, dirtyRef }} />;
}
