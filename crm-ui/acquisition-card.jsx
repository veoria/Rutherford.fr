import { useId, useState } from 'react';
import { Icon } from '../components/reseller-print';
import { Proposal, suggestionFor, useWorkingCopy } from './prospect-copy';
import './acquisition-card.css';

const brands = { R: 'Rutherford', V: 'VEORIA' };
const channels = {
  invite: ['Invitation LinkedIn', 'Préparer l’invitation'],
  linkedin: ['Message LinkedIn', 'Préparer le message'],
  email: ['E-mail', 'Préparer l’e-mail'],
  call: ['Appel téléphonique', 'Préparer l’appel'],
};
const stamp = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});
const profile = /^https:\/\/www\.linkedin\.com\/in\/[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,98}[a-zA-Z0-9])?$/;
const incomplete = (value) => !value.trim() || /[{}]{2}/.test(value);

export function Review({ item, locked, onAction, preview }) {
  const draft = useWorkingCopy(item, preview);
  const { text, edit } = draft;
  const [connected, setConnected] = useState(false);
  const invite = item.channel === 'invite';
  const limit = invite ? 200 : 3000;
  const invalid = incomplete(text) || text.length > limit;
  const hint = useId();
  return (
    <>
      <Proposal copy={draft} locked={locked} />
      <label className="day-field">
        {invite ? 'Note d’invitation' : 'Message LinkedIn'}
        <textarea
          rows={invite ? 4 : 6}
          value={text}
          disabled={locked}
          aria-invalid={invalid}
          aria-describedby={hint}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      <small id={hint} className={invalid ? 'acq-warning' : undefined}>
        {text.length} / {limit}
        {incomplete(text) ? ' · Complète le texte et les variables.' : text.length > limit && ' · Raccourcis le texte.'}
      </small>
      {!invite && (
        <label className="acq-connection">
          <input
            type="checkbox"
            checked={connected}
            disabled={locked}
            onChange={(e) => setConnected(e.target.checked)}
          />
          Je confirme que nous sommes en relation sur LinkedIn.
        </label>
      )}
      <div className="day-copy">
        <button
          type="button"
          className="day-btn day-dark"
          disabled={locked || invalid || (!invite && !connected)}
          onClick={() => onAction(item, 'approve', { text: text.trim(), connected })}
        >
          {invite ? 'Valider l’invitation' : 'Valider le message'}
        </button>
        <small>La validation enregistre le texte. L’envoi se fait dans LinkedIn.</small>
      </div>
    </>
  );
}

export function ManualStep({ item, locked, onAction, sender, outlook, preview }) {
  const [notice, setNotice] = useState('');
  const draft = useWorkingCopy(item, preview);
  const email = item.channel === 'email';
  const useOutlook = email && item.brand === 'R' && outlook && !locked;
  const call = item.channel === 'call';
  const text = email || call ? draft.text : item.approved;
  const editable = (email || call) && !!draft.suggestion;
  const invalid = incomplete(text) || (email && incomplete(item.subject)) || (editable && text.length > 3000);
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice('Copié.');
    } catch {
      setNotice('Sélectionne le texte pour le copier manuellement.');
    }
  }
  return (
    <>
      <h3>{email ? item.subject : call ? 'Trame de l’appel' : 'Texte validé'}</h3>
      {editable ? (
        <>
          <Proposal copy={draft} locked={locked} />
          <label className="day-field">
            {email ? 'Texte de l’e-mail' : 'Notes pour ton appel'}
            <textarea rows={6} value={text} dir="auto" disabled={locked} aria-invalid={invalid}
              onChange={(e) => { draft.edit(e.target.value); setNotice(''); }} />
          </label>
          <small>{text.length} / 3000 · Modifications locales à copier avant de fermer la fiche.</small>
        </>
      ) : <p className="acq-text" dir="auto">{text}</p>}
      {invalid ? (
        <small className="acq-warning">
          {editable && text.length > 3000 ? 'Raccourcis le texte avant de poursuivre.' :
            'Texte incomplet. Fais vérifier le modèle avant de poursuivre.'}
        </small>
      ) : (
        <>
          <div className="day-copy">
            {(email || call) && (
              <button type="button" className="day-btn" disabled={locked} onClick={() => copy(item.destination)}>
                {email ? 'Copier l’adresse' : 'Copier le numéro'}
              </button>
            )}
            {email && (
              <button type="button" className="day-btn" disabled={locked} onClick={() => copy(item.subject)}>
                Copier l’objet
              </button>
            )}
            <button type="button" className="day-btn" disabled={locked} onClick={() => copy(text)}>
              Copier le texte
            </button>
            {useOutlook && (
              <a className="day-link" href="https://outlook.office.com/mail/" target="_blank"
                rel="noopener noreferrer" referrerPolicy="no-referrer">
                Ouvrir Outlook <Icon name="arrow" size={13} />
              </a>
            )}
            <span role="status">{notice}</span>
          </div>
          <div className="acq-finish">
            <small>
              {call
                ? 'Confirme une fois l’appel passé.'
                : email
                  ? useOutlook && sender
                    ? <>Envoie depuis <strong>{sender}</strong> à ce seul destinataire, garde l’objet exact et confirme ici dans les deux heures pour suivre les réponses.</>
                    : 'Vérifie le compte et le destinataire, envoie dans ta messagerie puis confirme ici. Signale les réponses dans le CRM.'
                  : 'Envoie le texte sur LinkedIn puis confirme ici.'}
            </small>
            <button
              type="button"
              className="day-btn day-done"
              disabled={locked}
              onClick={() => onAction(item, 'done')}
            >
              <Icon name="check" />
              {call ? 'Confirmer l’appel effectué' : 'Confirmer l’envoi effectué'}
            </button>
          </div>
        </>
      )}
    </>
  );
}

export function AcquisitionCard({ item, preview, busy, onAction, sender, outlook }) {
  // Keep the draft and connection check when the user collapses the card.
  const [expanded, toggle] = useState(null);
  const detail = useId();
  const heading = useId();
  const linked = item.channel === 'invite' || item.channel === 'linkedin';
  const automated = item.automated === true;
  const valid = item.valid && item.destination.trim() && (!linked || profile.test(item.destination));
  const locked = preview || busy;
  const review = linked && !item.approved;
  const [label, prepare] = channels[item.channel];
  const name = item.name || 'Contact sans nom';
  function finish(state) {
    const question = state === 'replied'
      ? 'Enregistrer la réponse de ' + name + ' et arrêter ses relances dans cette campagne ?'
      : 'Arrêter le suivi de ' + name + ' dans cette campagne ?';
    if (window.confirm(question)) onAction(item, state);
  }
  return (
    <article
      className="day-item acq-card"
      data-channel={item.channel}
      data-expanded={valid && expanded}
      aria-labelledby={heading}
    >
      <div className="day-primary">
        <div className="day-content">
          <div className="day-meta">
            <span className="day-company" data-brand={item.brand}>{brands[item.brand]}</span>
            <span className="day-agent">{label}</span>
            {automated && <span className="acq-ready">Suivi automatique</span>}
            {valid && !automated && suggestionFor(item, preview) && <span className="prospect-flag">Proposition IA</span>}
            <time dateTime={item.due}>{stamp.format(new Date(item.due))}</time>
          </div>
          <h2 id={heading}>{name}</h2>
          {item.orgName && <div className="day-org">{item.orgName}</div>}
          <p>{item.title} · Étape {item.step + 1} sur {item.length}{automated && !preview && ' · Contact #' + item.person}</p>
          {!valid ? (
            <p className="acq-warning">Action bloquée. Vérifie la fiche du contact et la dernière synchronisation.
              {automated && ' Demande à l’administrateur d’arrêter le suivi si nécessaire.'}</p>
          ) : automated ? (
            <p>Ne double pas cet envoi. Vérifie Outlook avant d’intervenir.</p>
          ) : linked ? (
            <div className="day-links">
              {locked ? (
                <button type="button" className="day-link" disabled>Ouvrir le profil LinkedIn ↗</button>
              ) : (
                <a className="day-link" href={item.destination} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                  Ouvrir le profil LinkedIn <Icon name="arrow" size={13} />
                </a>
              )}
              {item.approved && <span className="acq-ready"><Icon name="check" size={13} /> Texte validé</span>}
            </div>
          ) : (
            <strong className="acq-address">{item.destination}</strong>
          )}
        </div>
        {valid && (
          <div className="day-actions">
            {!automated && <button type="button" className="day-btn" disabled={locked} onClick={() => onAction(item, 'later')}>
              <Icon name="calendar" size={15} /> Demain
            </button>}
            <button
              type="button"
              className="day-btn day-dark"
              aria-expanded={!!expanded}
              aria-controls={expanded ? detail : undefined}
              onClick={() => toggle(!expanded)}
            >
              {expanded ? 'Réduire' : automated ? 'Gérer le suivi' : linked && !review ? 'Voir le texte validé' : prepare}
              <Icon name="down" size={14} />
            </button>
          </div>
        )}
      </div>
      {valid && expanded !== null && (
        <section className="day-detail" hidden={!expanded} id={detail} aria-label={label + ' · ' + name}>
          <div className="day-why">
            <h3>Avant de poursuivre</h3>
            <p>
              {item.channel === 'invite'
                ? 'Vérifie le profil et les invitations déjà envoyées.'
                : item.channel === 'linkedin'
                  ? 'Si l’invitation est toujours en attente, reporte cette étape.'
                  : 'Vérifie les derniers échanges et l’accord du contact pour ce canal.'}
            </p>
            <div className="day-links">
              <button type="button" className="day-link" disabled={locked} onClick={() => finish('replied')}>
                Réponse reçue
              </button>
              <button type="button" className="day-link acq-stop" disabled={locked} onClick={() => finish('stop')}>
                Arrêter le suivi
              </button>
            </div>
          </div>
          <div className="day-draft">
            {automated ? (
              <>
                <h3>Envois gérés par le CRM</h3>
                <p>Une réponse sur un autre canal ? Signale-la dans « Réponse reçue ». Pour interrompre le parcours de ce contact, choisis « Arrêter le suivi ».</p>
              </>
            ) : review
              ? <Review key={item.body} {...{ item, locked, onAction, preview }} />
              : <ManualStep key={item.body} {...{ item, locked, onAction, sender, outlook, preview }} />}
          </div>
        </section>
      )}
    </article>
  );
}
