import { useLayoutEffect, useState } from 'react';
import { Icon } from '../components/reseller-print';
import {
  copyFor,
  socialLink,
  mediaAllowed,
  networkNames,
  parisTime,
  scheduleTime,
  permalinkAllowed,
} from '../lib/crm/marketing-content';
import { Channel, Status, Media, ideas, names, fields, languages, formatTime, refFor } from './marketing-common';

function Copy({ label, value }) {
  const [result, display] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      display('Copié');
    } catch {
      display('Copie indisponible');
    }
    setTimeout(() => display(''), 2400);
  }
  return (
    <button className="all" type="button" disabled={!value} onClick={copy}>
      {result || label}
    </button>
  );
}
function Composer({ brand, idea, apply, disabled }) {
  const [language, set] = useState('en');
  return (
    <details className="mk-models" open={!!idea || undefined}>
      <summary>Modèles et médias de {names[brand]}</summary>
      <div className="mk-row">
        Langue du modèle
        {['en', 'fr'].map((k) => (
          <button type="button" disabled={disabled} key={k} aria-pressed={language === k} onClick={() => set(k)}>
            {languages[k]}
          </button>
        ))}
      </div>
      <div className="mk-media-tray">
        {ideas[brand].map((p) => (
          <div key={p.title}>
            <Media url={p.mediaUrl} thumb />
            <b>{p.title}</b>
            <button type="button" disabled={disabled} onClick={() => apply(p, language)}>
              Utiliser ce modèle
            </button>
            <button type="button" disabled={disabled} onClick={() => apply(p)}>
              Média seul
            </button>
          </div>
        ))}
      </div>
    </details>
  );
}
function initial(editor) {
  const { post, day, idea, copy } = editor;
  const from = post || copy;
  const time = post?.scheduledAt ? parisTime(post.scheduledAt) : '';
  return {
    title: from?.title || idea?.title || '',
    text: from?.text || idea?.en || '',
    channel: from?.channel || idea?.channel || 'linkedin',
    mediaUrl: from?.mediaUrl || idea?.mediaUrl || '',
    track: from?.track ?? idea?.channel === 'linkedin',
    language: from?.language || 'en',
    day: time.slice(0, 10) || day || '',
    clock: time.slice(11) || '09:00',
  };
}
function statValues(post) {
  return Object.fromEntries(Object.keys(fields).map((k) => [k, String(post?.metrics?.[k] ?? '')]));
}
export function StudioEditor({ brand, editor, dirtyRef, channels, update, busy, refresh, duplicate }) {
  const { post, idea } = editor;
  const id = post?.id || editor.id;
  const [form, set] = useState(() => initial(editor)),
    [approved, accept] = useState(false);
  const [problem, warn] = useState(''),
    [permalink, link] = useState(post?.permalink || '');
  const [stats, count] = useState(() => statValues(post));
  const title = form.title.trim(),
    text = form.text.trim(),
    mediaUrl = form.mediaUrl.trim();
  const { language, track, day, clock, channel } = form;
  const status = post?.status || 'draft';
  const editable = status === 'draft' || status === 'approved';
  const scheduledAt = day ? scheduleTime(day + 'T' + clock) : null;
  const content = { title, text, channel, mediaUrl, language, track, scheduledAt };
  const mediaOk = mediaAllowed(mediaUrl);
  const caption = copyFor(brand, id, content);
  const changed = JSON.stringify(form) !== JSON.stringify(initial(editor));
  const numbersChanged =
    post && (permalink !== post.permalink || JSON.stringify(stats) !== JSON.stringify(statValues(post)));
  const locked = busy || !editable;
  const canApprove = post && !changed && status === 'draft';
  const canSchedule = post && !changed && status === 'approved';
  const canRecord =
    post &&
    !changed &&
    !!scheduledAt &&
    Date.parse(scheduledAt) <= Date.now() &&
    (editable || post.source === 'manual');
  const external = post?.source === 'buffer';
  const dirty = !!(changed || numbersChanged || (!post && (idea || editor.copy)));
  useLayoutEffect(() => {
    dirtyRef.current = dirty;
    return () => {
      dirtyRef.current = false;
    };
  }, [dirty]);
  function modify(delta) {
    warn('');
    accept(false);
    set({ ...form, ...delta });
  }
  function apply(p, lang) {
    if (!lang) {
      modify({ mediaUrl: p.mediaUrl });
      return;
    }
    if ((text || title) && !window.confirm('Remplacer le titre, le texte, le réseau et le média par ce modèle ?'))
      return;
    modify({
      title: p.title,
      text: p[lang],
      channel: p.channel,
      mediaUrl: p.mediaUrl,
      language: lang,
      track: p.channel === 'linkedin',
    });
  }
  function run(action, extra, message) {
    warn('');
    update({ ...refFor(post), action, ...extra }, message);
  }
  function save() {
    if (!title || !text) return warn('Ajoute un titre et le texte de la publication.');
    if (day && !scheduledAt) return warn('Indique une heure valide et sans ambiguïté à Paris.');
    if (!mediaOk) return warn('Choisis un média du site ou une URL publique autorisée, sans paramètres.');
    if (numbersChanged)
      return warn('Enregistre ou annule la saisie des statistiques avant de modifier ce brouillon.');
    if (post) run('save', { content }, 'Modifications enregistrées en brouillon.');
    else update({ action: 'create', id, content }, 'Brouillon enregistré.');
  }
  function record() {
    if (!permalinkAllowed(channel, permalink.trim()))
      return warn('Vérifie le lien public ' + networkNames[channel] + ', sans paramètres de suivi.');
    const metrics = {};
    for (const [k, v] of Object.entries(stats))
      if (v !== '') {
        if (!/^\d+$/.test(v) || +v > 1e12) return warn('Indique un nombre entier positif ou laisse la case vide.');
        metrics[k] = Number(v);
      }
    if (
      !post.source &&
      !window.confirm(
        'Confirmer que la publication est déjà en ligne sur ' +
          networkNames[channel] +
          ' ? Elle sera verrouillée et ne sera pas envoyée à Buffer.'
      )
    )
      return;
    run('record', { confirm: true, permalink: permalink.trim(), channel, metrics }, 'Résultats enregistrés.');
  }
  function schedule() {
    if (!scheduledAt || Date.parse(scheduledAt) <= Date.now() + 120000)
      return warn('Choisis un horaire à plus de deux minutes dans le futur.');
    if (
      !window.confirm(
        'Programmer la version validée de « ' +
          title +
          ' » sur ' +
          networkNames[channel] +
          ' pour ' +
          names[brand] +
          ' le ' +
          formatTime.format(new Date(scheduledAt)) +
          ' (Paris) ? Vérifie les publications déjà prévues dans Loomly.'
      )
    )
      return;
    run('schedule', { confirm: true }, 'Programmation confirmée par Buffer.');
  }
  const input = (key) => ({ value: form[key], onChange: (e) => modify({ [key]: e.target.value }) });
  const publicTitle = channel === 'youtube' || (channel === 'tiktok' && !/\.mp4$/i.test(mediaUrl));
  const assisted =
    'Pour ' +
    names[brand] +
    ', prépare une publication ' +
    networkNames[channel] +
    ' (' +
    languages[language] +
    ') sur « ' +
    title +
    ' ». ' +
    'Rédige une accroche concrète et une légende courte pour des professionnels de l’imprimerie. ' +
    'Aucun nom de client, chiffre, promesse ou témoignage inventé. Renvoie uniquement le texte sans URL, pour validation.' +
    (text ? '\n\nTexte de départ\n' + text : '');
  return (
    <div className="mk-editor">
      <section className="panel mk-compose">
        <div className="mk-section">
          <h2>{post ? 'Publication' : editor.copy ? 'Nouvelle variante' : 'Nouvelle publication'}</h2>
          <Status status={status} />
        </div>
        <fieldset disabled={locked || numbersChanged}>
          <div className="mk-networks" role="group" aria-label="Réseau de diffusion">
            {Object.keys(networkNames).map((k) => (
              <button key={k} type="button" aria-pressed={channel === k} onClick={() => modify({ channel: k })}>
                <Channel channel={k} />
              </button>
            ))}
          </div>
          {editable && <Composer brand={brand} idea={idea} apply={apply} disabled={busy} />}
          <div className="mk-fields">
            <label>
              {publicTitle ? 'Titre public' : 'Titre interne'}
              <input maxLength={100} placeholder="Ex. Réglage des encriers" {...input('title')} />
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
              maxLength={5000}
              rows={7}
              placeholder="Que veux-tu montrer aux imprimeurs ?"
              {...input('text')}
            />
          </label>
          <div className="mk-caption-tools">
            <small>
              {caption.length} caractères{track ? ' avec le lien' : ''}
            </small>
            {editable && <Copy label="Copier la consigne pour ChatGPT" value={title ? assisted : ''} />}
          </div>
          <label className="mk-check">
            <input type="checkbox" checked={track} onChange={(e) => modify({ track: e.target.checked })} />
            Ajouter le lien suivi vers {brand === 'R' ? 'Console Validation' : 'DeltaOne'}
          </label>
          {track && ['instagram', 'tiktok'].includes(channel) && (
            <small>
              Les liens en légende ne sont pas toujours cliquables. Tu peux aussi copier ce lien pour la bio.
            </small>
          )}
          <label>
            Média public{' '}
            <input
              type="url"
              maxLength={800}
              placeholder="https://rutherford.fr/images/…"
              {...input('mediaUrl')}
            />
          </label>
          {editable && (
            <small>
              JPG, PNG ou MP4 du site Rutherford, de VEORIA ou de Cloudinary. Vérifie les droits et masque les
              numéros de série.
            </small>
          )}
          <div className="mk-fields">
            <label>
              Date de publication
              <input type="date" min="2000-01-01" max="2099-12-31" {...input('day')} />
            </label>
            <label>
              Heure de Paris
              <input type="time" disabled={!day} {...input('clock')} />
            </label>
          </div>
          {editable && (
            <small>
              Le calendrier accepte les brouillons sans date. Pour une publication existante, indique sa date
              passée puis enregistre le brouillon.
            </small>
          )}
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
                <small>
                  {scheduledAt ? formatTime.format(new Date(scheduledAt)) + ' · Paris' : 'Sans date'} ·{' '}
                  {languages[language]}
                </small>
              </div>
            </div>
            {publicTitle && title && <h3>{title}</h3>}
            {text ? <p>{text}</p> : <small>Ton texte apparaîtra ici.</small>}
            {track && <span className="mk-url">{socialLink(brand, id, channel)}</span>}
            {!!mediaUrl && mediaOk && <Media url={mediaUrl} />}
            {!mediaOk && <p role="alert">Lien de média non autorisé.</p>}
          </div>
          <div className="mk-row">
            <Copy label="Copier le texte" value={text ? caption : ''} />
            {track && <Copy label="Copier le lien" value={socialLink(brand, id, channel)} />}
            {post?.permalink && (
              <a className="all" target="_blank" rel="noopener noreferrer" href={post.permalink}>
                Voir en ligne ↗
              </a>
            )}
          </div>
        </section>
        <section className="panel mk-actions">
          {problem && (
            <div role="alert" className="mk-alert">
              {problem}
            </div>
          )}
          {editable && (!post || changed) && (
            <>
              <button type="button" className="primary" disabled={busy} onClick={save}>
                Enregistrer le brouillon
              </button>
              <small>
                {status === 'approved'
                  ? 'Une modification annule la validation.'
                  : 'Tu pourras relire et valider après enregistrement.'}
              </small>
            </>
          )}
          {canApprove && (
            <>
              <label className="mk-check">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={approved}
                  onChange={(e) => accept(e.target.checked)}
                />
                J’ai vérifié le compte, le texte, les droits et la confidentialité des médias.
              </label>
              <button
                type="button"
                className="primary"
                disabled={!approved || busy || numbersChanged}
                onClick={() => run('approve', { confirm: true }, 'Version validée, sans envoi.')}
              >
                Valider cette version
              </button>
              <small>
                La validation ne déclenche aucun envoi. Pour suivre un post diffusé par tes soins, valide sa date
                et son lien avant de le publier.
              </small>
            </>
          )}
          {canSchedule && (
            <>
              <b>Validée le {formatTime.format(new Date(post.approvedAt))}</b>
              {channels.includes(channel) ? (
                <>
                  <small>
                    Publication automatique sur {networkNames[channel]}. Les rappels mobiles ne sont pas pris en
                    charge.
                  </small>
                  <button
                    type="button"
                    className="primary"
                    disabled={busy || !scheduledAt || numbersChanged}
                    onClick={schedule}
                  >
                    Programmer sur Buffer
                  </button>
                </>
              ) : (
                <p>
                  Buffer n’est pas connecté à ce réseau. Cette version est conservée dans le CRM. Après diffusion,
                  indique le lien public et les chiffres ici.
                </p>
              )}
              {!scheduledAt && <small>Indique une date pour programmer la publication.</small>}
            </>
          )}
          {status === 'sending' && (
            <p>Vérifie la file dans Buffer avant toute autre action. Aucun nouvel envoi automatique.</p>
          )}
          {external && ['scheduled', 'published'].includes(status) && (
            <button className="secondary" disabled={busy} onClick={() => refresh(post)}>
              Actualiser depuis Buffer
            </button>
          )}
          {status === 'scheduled' && (
            <small>
              Pour modifier ou annuler une publication déjà programmée, ouvre Buffer et vérifie sa file.
            </small>
          )}
          {(canSchedule || (['failed', 'cancelled'].includes(status) && !external)) && (
            <button
              className="secondary"
              disabled={busy || numbersChanged}
              onClick={() => run('reopen', {}, 'Brouillon réouvert.')}
            >
              Repasser en brouillon
            </button>
          )}
          {post && !dirty && status !== 'sending' && (
            <div className="mk-row">
              <button className="all" disabled={busy} onClick={() => duplicate(post)}>
                Créer une variante
              </button>
              {editable && (
                <button
                  className="all"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Archiver cette publication ?')) run('cancel', {}, 'Publication archivée.');
                  }}
                >
                  Archiver
                </button>
              )}
            </div>
          )}
        </section>
        {canRecord && (
          <details className="panel mk-record" open={!!post.source || undefined}>
            <summary>
              {post.source ? 'Résultats saisis manuellement' : 'Déjà diffusée avec Loomly ou ailleurs ?'}
            </summary>
            <label>
              Lien public {networkNames[channel]}
              <input
                value={permalink}
                disabled={busy}
                onChange={(e) => link(e.target.value)}
                type="url"
                placeholder="https://…"
                maxLength={500}
              />
            </label>
            <div className="mk-fields">
              {Object.entries(fields).map(([k, v]) => (
                <label key={k}>
                  {v}
                  <input
                    inputMode="numeric"
                    disabled={busy}
                    placeholder="—"
                    value={stats[k]}
                    onChange={(e) => count({ ...stats, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <small>Indique les totaux cumulés. Laisse les valeurs inconnues vides.</small>
            {track && !post.source && (
              <small>
                Vérifie que la publication contient bien le lien suivi de cet aperçu. Sinon, décoche le lien et
                enregistre le brouillon avant de saisir les résultats.
              </small>
            )}
            <button className="secondary" disabled={busy || !numbersChanged} onClick={record}>
              {post.source ? 'Mettre à jour' : 'Confirmer la diffusion'}
            </button>
            {numbersChanged && (
              <button
                className="all"
                onClick={() => {
                  link(post.permalink);
                  count(statValues(post));
                  warn('');
                }}
              >
                Annuler la saisie
              </button>
            )}
          </details>
        )}
      </div>
    </div>
  );
}
