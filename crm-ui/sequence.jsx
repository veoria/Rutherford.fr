import { useRef, useState } from 'react';
import { Icon } from '../components/reseller-print';
import { personalize } from '../lib/crm/personalize';
import './sequence.css';

export { personalize };

const channels = {
  email: ['E-mail', 'E-mail', 'M3 5h18v14H3z M3 6l9 7 9-7'],
  invite: [
    'Invitation LinkedIn',
    'Invitation',
    'M15 20v-1a6 6 0 0 0-12 0v1M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM16 10h6m-3-3v6',
  ],
  linkedin: [
    'Message LinkedIn',
    'LinkedIn',
    'M20 14a4 4 0 0 1-4 4H9l-5 3V7a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4zM8 9h8m-8 4h5',
  ],
  call: [
    'Appel téléphonique',
    'Appel',
    'M4 3h4l2 5-3 2a15 15 0 0 0 7 7l2-3 5 2v4a2 2 0 0 1-2 2A20 20 0 0 1 2 5a2 2 0 0 1 2-2Z',
  ],
};
const variables = {
  prenom: 'Prénom',
  nom: 'Nom complet',
  organisation: 'Organisation',
  pays: 'Pays',
  revendeur: 'Revendeur',
  distributeur: 'Distributeur',
  societe: 'Société',
};
const brands = { R: 'Rutherford', V: 'VEORIA' };
const example = {
  name: 'Camille Martin',
  firstName: 'Camille',
  orgName: 'Imprimerie des Pins',
  country: 'France',
  reseller: 'Atelier Couleur',
  distributor: 'Prisme Distribution',
};
const maxSteps = 8;
const subjectLimit = 160;
const bodyLimit = (channel) => (channel === 'invite' ? 200 : 3000);
const days = (value) => Math.min(90, Math.max(0, Math.trunc(Number(value) || 0)));
const dayLabel = (value) => value + (value > 1 ? ' jours' : ' jour');
export const linkedInStep = (step) => ['invite', 'linkedin'].includes(step.channel);
export const sharedField = (step) =>
  linkedInStep(step) ? 'le profil LinkedIn' : step.channel === 'email' ? 'l’adresse e-mail' : 'le numéro de téléphone';

function SymbolIcon({ name }) {
  const path = name === 'remove' ? 'M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7' : channels[name][2];
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

function Highlight({ text }) {
  return text.split(/(\{\{[^{}]*\}\})/g).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

function Preview({ step, sample, brand }) {
  const person = sample ?? example;
  const email = step.channel === 'email';
  const subject = email ? personalize(step.subject, person, brand) : '';
  const body = personalize(step.body, person, brand);
  const missing = [...new Set((subject + '\n' + body).match(/\{\{[^{}]*\}\}/g) || [])];
  const limit = bodyLimit(step.channel);
  const warnings = [];
  if (missing.length) warnings.push('À compléter · ' + missing.join(' · '));
  if (subject.length > subjectLimit)
    warnings.push('L’objet personnalisé dépasse ' + subjectLimit + ' caractères.');
  if (body.length > limit) warnings.push('Le texte personnalisé dépasse ' + limit + ' caractères.');
  return (
    <div className="sq-preview">
      <div className="sq-row">
        <strong>Aperçu</strong>
        <span className="sq-tag">{sample ? 'Contact Pipedrive' : 'Exemple fictif'}</span>
      </div>
      <div className="sq-proof">
        <div className="sq-recipient">
          <span className="sq-badge">
            <SymbolIcon name={step.channel} />
          </span>
          <div>
            <strong>{person.name || person.firstName || 'Contact sans nom'}</strong>
            <small>{[person.orgName, person.country].filter(Boolean).join(' · ')}</small>
          </div>
        </div>
        {email && (
          <div className="sq-subject">
            {subject.trim() ? <Highlight text={subject} /> : <small>Objet à compléter</small>}
          </div>
        )}
        <div className="sq-message">
          {body.trim() ? (
            <Highlight text={body} />
          ) : (
            <small>
              {step.channel === 'call' ? 'Le script apparaîtra ici.' : 'Le message apparaîtra ici.'}
            </small>
          )}
        </div>
      </div>
      <div role="status" className="sq-status">
        {warnings.map((text) => (
          <div key={text}>{text}</div>
        ))}
      </div>
      <div className="sq-signature">
        <span>
          {channels[step.channel][0]} · {brands[brand]}
        </span>
        <span>
          {body.length} / {limit}
        </span>
      </div>
    </div>
  );
}

function Owner({ step, team, update, readOnly, applyLinkedIn }) {
  const { assignee } = step;
  const unavailable = assignee && !team.canAssign(assignee);
  return (
    <div className="sq-owner">
      {readOnly ? (
        <strong>Responsable · {team.label(assignee)}</strong>
      ) : (
        <>
          <label className="sq-field">
            <span>Responsable</span>
            <select
              aria-label="Responsable"
              value={assignee || ''}
              onChange={(e) => update({ assignee: e.target.value || undefined })}
            >
              <option value="">Moi (admin)</option>
              {unavailable && <option disabled value={assignee}>{team.label(assignee)}</option>}
              {team.members.map(({ id, email }) => (
                <option key={id} value={id}>{email}</option>
              ))}
            </select>
          </label>
          <small>
            {team.loading
              ? 'Vérification des droits…'
              : team.failed
                ? 'Liste des responsables indisponible.'
                : unavailable
                  ? 'Les droits ont changé. Choisis un autre responsable pour cette étape.'
                  : assignee
                    ? 'À l’échéance, le responsable verra le texte et ' + sharedField(step) + ' dans « Ma journée ».'
                    : 'À l’échéance, cette action apparaîtra dans ta journée.'}
            {!team.loading && !team.failed && !team.members.length && (
              <> Pour déléguer, active « Suivi commercial » et « Contacts » pour cette société sur un compte avec double authentification.</>
            )}
            {!team.loading && (team.failed || unavailable || !team.members.length) && (
              <button type="button" onClick={team.reload}>Actualiser les droits</button>
            )}
          </small>
          {applyLinkedIn && !unavailable && (
            <div className="sq-prompt">
              Garde le même compte pour l’invitation et les messages LinkedIn.
              <button type="button" onClick={applyLinkedIn}>Appliquer aux étapes LinkedIn</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Editor({ step, index, update, readOnly, team, applyLinkedIn }) {
  const subject = useRef(null);
  const body = useRef(null);
  const last = useRef('body');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(null);
  const email = step.channel === 'email';
  function edit(changes) {
    setNotice('');
    setPending(null);
    update(changes);
  }
  function changeChannel(channel) {
    setPending(null);
    setNotice('');
    if (step.body.length > bodyLimit(channel)) {
      setNotice('Réduis le texte à 200 caractères pour en faire une invitation LinkedIn.');
    } else if ((email && step.subject.trim()) || step.assignee) {
      setPending(channel);
    } else edit({ channel, subject: '' });
  }
  function insert(key) {
    const field = last.current === 'subject' && email ? 'subject' : 'body';
    const input = field === 'subject' ? subject.current : body.current;
    const token = '{{' + key + '}}';
    const { value, selectionStart: start, selectionEnd: end } = input;
    const next = value.slice(0, start) + token + value.slice(end);
    if (next.length > input.maxLength) {
      setNotice('Il manque de la place pour insérer cette variable.');
      return;
    }
    edit({ [field]: next });
    const position = start + token.length;
    requestAnimationFrame(() => {
      if (!input.isConnected) return;
      input.focus({ preventScroll: true });
      input.setSelectionRange(position, position);
    });
  }
  const inputProps = (field) => ({
    value: step[field],
    readOnly,
    ref: field === 'subject' ? subject : body,
    maxLength: field === 'subject' ? subjectLimit : bodyLimit(step.channel),
    onFocus: () => {
      last.current = field;
    },
    onChange: (event) => edit({ [field]: event.target.value }),
  });
  return (
    <div className="sq-editor">
      <div className="sq-row">
        <div className="sq-picker">
          <SymbolIcon name={step.channel} />
          {channels[step.channel][0]}
          {!readOnly && (
            <>
              <Icon name="down" />
              <select
                aria-label="Canal de l’étape"
                value={step.channel}
                onChange={(event) => changeChannel(event.target.value)}
              >
                {Object.entries(channels).map(([key, [name]]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        {index === 0 ? (
          <small>Jour 0 · Départ</small>
        ) : readOnly ? (
          <small>Après {dayLabel(step.delay)}</small>
        ) : (
          <label className="sq-delay">
            Après
            <input
              type="number"
              min={0}
              max={90}
              step={1}
              value={step.delay}
              aria-label="Délai en jours depuis l’étape précédente"
              onFocus={(event) => event.target.select()}
              onChange={(event) => edit({ delay: days(event.target.value) })}
            />
            {step.delay > 1 ? 'jours' : 'jour'}
          </label>
        )}
      </div>
      {pending && (
        <div className="sq-prompt">
          Passer au canal « {channels[pending][0]} » ?
          {email && step.subject.trim() && ' L’objet de l’e-mail sera supprimé.'}
          {step.assignee && ' Tu redeviendras responsable de cette étape.'}
          <button type="button" onClick={() => edit({ channel: pending, subject: '', assignee: undefined })}>
            Changer de canal
          </button>
          <button type="button" onClick={() => setPending(null)}>
            Annuler
          </button>
        </div>
      )}
      <Owner {...{ step, team, readOnly, applyLinkedIn }} update={edit} />
      {email && (
        <label className="sq-field">
          <span>
            Objet{' '}
            <small>
              {step.subject.length} / {subjectLimit}
            </small>
          </span>
          <input {...inputProps('subject')} placeholder="Objet de l’e-mail" autoComplete="off" />
        </label>
      )}
      <label className="sq-field">
        <span>
          {step.channel === 'call' ? 'Script d’appel' : 'Message'}{' '}
          <small>
            {step.body.length} / {bodyLimit(step.channel)}
          </small>
        </span>
        <textarea
          {...inputProps('body')}
          rows={email ? 6 : 9}
          placeholder={step.channel === 'call' ? 'Prépare les points à aborder…' : 'Écris ton message…'}
        />
      </label>
      {!readOnly && (
        <div className="sq-variables" role="group" aria-label="Insérer une variable">
          <small>Personnaliser</small>
          {Object.entries(variables).map(([key, label]) => (
            <button
              type="button"
              key={key}
              title={'{{' + key + '}}'}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => insert(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div role="status" className="sq-status">
        {notice}
      </div>
    </div>
  );
}

export function Sequence({ steps, onChange, sample, brand, team, readOnly = false }) {
  const [selected, setSelected] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const index = Math.min(selected, Math.max(steps.length - 1, 0));
  const step = steps[index];
  let total = 0;
  const schedule = steps.map((item, i) => (total += i === 0 ? 0 : days(item.delay)));
  function select(i) {
    setSelected(i);
    setDeleting(false);
  }
  function commit(next, i) {
    if (readOnly || !next.length || next.length > maxSteps) return;
    select(i);
    onChange(next.map(({ assignee, ...item }, j) => ({
      ...item,
      delay: j ? days(item.delay) : 0,
      ...(assignee ? { assignee } : {}),
    })));
  }
  function add() {
    commit([...steps, { channel: 'email', delay: 0, subject: '', body: '' }], steps.length);
  }
  function move(direction) {
    const target = index + direction;
    // Keep the gaps between steps in place, even when moving the first message.
    const next = steps.map((item, i) => ({
      ...(i === index ? steps[target] : i === target ? step : item),
      delay: item.delay,
    }));
    commit(next, target);
  }
  function update(changes) {
    commit(
      steps.map((item, i) => (i === index ? { ...item, ...changes } : item)),
      index,
    );
  }
  function applyLinkedIn() {
    commit(steps.map((s) => linkedInStep(s) ? { ...s, assignee: step.assignee } : s), index);
  }
  function remove() {
    if (!deleting && (step.subject.trim() || step.body.trim())) {
      setDeleting(true);
      return;
    }
    commit(
      steps.filter((_, i) => i !== index),
      Math.min(index, steps.length - 2),
    );
  }
  return (
    <div className="sq-root">
      <div className="sq-row">
        <strong>
          {steps.length} {steps.length > 1 ? 'étapes' : 'étape'}{' '}
          <small>· {total ? dayLabel(total) : 'Le même jour'}</small>
        </strong>
        {!readOnly && (
          <button className="sq-add" type="button" disabled={steps.length >= maxSteps} onClick={add}>
            <Icon name="plus" /> {steps.length >= maxSteps ? '8 étapes maximum' : 'Ajouter une étape'}
          </button>
        )}
      </div>
      <div className="sq-rail" role="group" aria-label="Étapes de la séquence">
        {steps.map(({ channel, assignee }, i) => (
          <button
            type="button"
            key={i}
            data-channel={channel}
            aria-pressed={i === index}
            aria-label={'Étape ' + (i + 1) + ' · ' + channels[channel][0] + ' · Jour ' + schedule[i]}
            onClick={() => select(i)}
          >
            <span className="sq-badge">
              <SymbolIcon name={channel} />
            </span>
            <span>
              <small>
                {i + 1} · J{schedule[i] || 0}
              </small>
              {channels[channel][1]}
              {assignee && <small className="sq-responsible">{team.label(assignee).split('@')[0]}</small>}
            </span>
          </button>
        ))}
      </div>
      {step && (
        <div className="sq-card" data-channel={step.channel}>
          <div className="sq-heading">
            <strong>
              Étape {index + 1} <small>· Jour {schedule[index]}</small>
            </strong>
            {!readOnly && (
              <div className="sq-tools">
                <button
                  type="button"
                  title="Avancer cette étape"
                  aria-label="Avancer cette étape"
                  onClick={() => move(-1)}
                  disabled={index === 0}
                >
                  <Icon name="next" />
                </button>
                <button
                  type="button"
                  title="Reculer cette étape"
                  aria-label="Reculer cette étape"
                  onClick={() => move(1)}
                  disabled={index === steps.length - 1}
                >
                  <Icon name="next" />
                </button>
                <button
                  type="button"
                  title="Supprimer cette étape"
                  aria-label="Supprimer cette étape"
                  onClick={remove}
                  disabled={steps.length <= 1 || deleting}
                >
                  <SymbolIcon name="remove" />
                </button>
              </div>
            )}
          </div>
          {!readOnly && deleting && (
            <div className="sq-prompt">
              Supprimer cette étape et son contenu ?
              <button type="button" onClick={remove}>
                Supprimer
              </button>
              <button type="button" onClick={() => setDeleting(false)}>
                Annuler
              </button>
            </div>
          )}
          <div className="sq-columns">
            <Editor
              key={[index, steps.length, step.channel, readOnly].join('-')}
              step={step}
              update={update}
              index={index}
              readOnly={readOnly}
              team={team}
              applyLinkedIn={team.mixedLinkedIn && linkedInStep(step) ? applyLinkedIn : null}
            />
            <Preview step={step} sample={sample} brand={brand} />
          </div>
        </div>
      )}
    </div>
  );
}
