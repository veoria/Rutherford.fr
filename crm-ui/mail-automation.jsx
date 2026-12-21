import { useId, useRef, useState, useEffect } from 'react';
import { Icon } from '../components/reseller-print';
import { automationRequest, canApprove } from './mail-automation.mjs';
import './mail-automation.css';

const count = (n, label) => n + ' ' + label + (n > 1 ? 's' : '');
const waitLabel = (days, index) => !index && !days ? 'Au prochain créneau' :
  count(days, 'jour') + (index ? ' après l’envoi précédent' : ' après le début du parcours');

export function MailReview({ row, sender, locked, change }) {
  const [checked, check] = useState(false);
  const [audience, approve] = useState(false);
  const [stop, warn] = useState(false);
  const { recipients, steps, warning, enabled } = row;
  const incident = recipients.find(p => p.person === row.incidentPerson);
  if (warning || enabled) return (
    <div className="auto-stop">
      {warning ? (
        <div className="auto-warning" role="alert">
          {row.incidentPerson ? <>
            <strong>Envoi incertain · Contact #{row.incidentPerson}{incident ? ' · ' + incident.email : ''}</strong>
            <p>Ne renvoie rien. Vérifie les éléments envoyés dans Outlook. Pour ce contact, choisis « Arrêter le suivi »
              si nécessaire, puis désactive les envois. Si la tâche est inaccessible, demande à l’administrateur
              de vérifier ce numéro dans Campagnes.</p>
          </> : <>
            <strong>Envois suspendus</strong>
            <p>La campagne ou ses autorisations ont changé. Vérifie les éléments envoyés dans Outlook,
              puis désactive les envois avant de reprendre le suivi.</p>
          </>}
        </div>
      ) : <p>Le suivi automatique est activé pour cette campagne. Vérifie les échanges avant tout contact manuel.</p>}
      {stop ? (
        <div className="auto-actions">
          <strong>Arrêter les prochains envois pour « {row.name} » ?</strong>
          <p>Un e-mail déjà en cours d’envoi peut encore partir.</p>
          <button type="button" className="day-btn" disabled={locked} onClick={() => warn(false)}>Annuler</button>
          <button type="button" className="day-btn" disabled={locked} onClick={() => change('disable', row)}>
            Confirmer l’arrêt
          </button>
        </div>
      ) : <button type="button" className="day-btn" disabled={locked} onClick={() => warn(true)}>Désactiver les envois</button>}
    </div>
  );
  if (!sender) return <p>Connecte ta boîte et autorise l’envoi avec Microsoft avant d’approuver la séquence.</p>;
  if (!canApprove(row, sender)) return (
    <p role="alert">La séquence ou les destinataires sont incomplets. Fais vérifier la campagne avant toute validation.</p>
  );
  const size = recipients.length;
  return (
    <div className="auto-review">
      <div className="auto-summary">
        <div><small>Expéditeur</small><strong>{sender}</strong></div>
        <div><small>Destinataires</small><strong>{size}</strong></div>
        <div><small>Envois maximum</small><strong>{steps.length * size}</strong></div>
      </div>
      <p>Le CRM envoie des e-mails individuels du lundi au vendredi, de 9 h à 17 h, heure de Paris.
        Il limite chaque boîte à 30 tentatives par jour et attend au moins un jour entre deux étapes.
        Une réponse reconnue arrête les relances du contact.
        Une suspension ou une anomalie bloque les envois concernés.</p>
      <h3>1 · Relis les modèles dans l’ordre</h3>
      <p>Seuls les modèles approuvés et leurs variables personnalisées seront envoyés.
        L’IA ne remplace jamais le texte validé.</p>
      <ol className="auto-steps">
        {steps.map((step, index) => (
          <li key={index}>
            <small>Étape {index + 1} · {waitLabel(step.delay, index)}</small>
            <strong dir="auto">{step.subject}</strong>
            <p dir="auto">{step.body}</p>
          </li>
        ))}
      </ol>
      <label className="auto-check">
        <input type="checkbox" checked={checked} disabled={locked} onChange={e => check(e.target.checked)} />
        Je valide les objets, les textes et les délais de toute la séquence.
      </label>
      <h3>2 · Vérifie les destinataires</h3>
      <p>Ouvre une adresse pour relire les e-mails personnalisés. Vérifie aussi les échanges récents et les préférences de contact.</p>
      <div className="auto-recipients">
        {recipients.map(person => (
          <details key={person.person}>
            <summary><span>{[person.name, person.orgName].filter(Boolean).join(' · ')}</span> <b>{person.email}</b></summary>
            {person.messages.map((message, index) => (
              <div key={index}>
                <small>Étape {index + 1}</small>
                <strong dir="auto">{message.subject}</strong>
                <p dir="auto">{message.body}</p>
              </div>
            ))}
          </details>
        ))}
      </div>
      <label className="auto-check">
        <input type="checkbox" checked={audience} disabled={locked} onChange={e => approve(e.target.checked)} />
        Je valide {size === 1 ? 'ce destinataire' : 'ces ' + size + ' destinataires'} et autorise les envois depuis {sender}.
      </label>
      <p>Une fois l’automatisation activée, les e-mails peuvent partir au prochain créneau sans nouvelle confirmation.</p>
      <button type="button" className="day-btn day-dark" disabled={locked || !checked || !audience}
        onClick={() => checked && audience && change('approve', row)}>
        Activer les envois pour {count(size, 'destinataire')}
      </button>
    </div>
  );
}

export function MailAutomation({ sender, allowed, locked, change }) {
  const [open, toggle] = useState(false);
  const [selection, select] = useState(null);
  const [result, set] = useState(null);
  const [status, summary] = useState(null);
  const [notice, notify] = useState('');
  const [error, fail] = useState('');
  const [busy, wait] = useState(false);
  const pending = useRef(null);
  const id = useId();
  useEffect(() => {
    load('list', null, true);
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, []);
  async function load(action = 'list', row, initial = false) {
    if (pending.current || (locked && !initial)) return;
    if (action === 'approve' && (!allowed || !result?.connected || !canApprove(row, sender))) return;
    const controller = new AbortController();
    pending.current = controller;
    wait(true);
    fail('');
    notify('');
    select(null);
    set(null);
    try {
      if (action !== 'list') {
        await change(action, row);
        if (pending.current !== controller) return;
        notify(action === 'approve' ? 'Envois automatiques activés pour « ' + row.name + ' ».' :
          'Envois automatiques désactivés pour « ' + row.name + ' ».');
      }
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        const response = await automationRequest('list', null, controller.signal);
        if (pending.current !== controller) return;
        const warning = response.campaigns.some(c => c.warning);
        const active = response.campaigns.filter(c => c.enabled).length;
        summary({ active, warning, connected: response.connected });
        if (initial && warning) toggle(true);
        if (!initial || warning) set(response);
      } finally {
        clearTimeout(timer);
      }
    } catch (status) {
      if (pending.current !== controller) return;
      if (initial && allowed) toggle(true);
      fail([401, 403].includes(status) ? 'Vérifie ta session et tes droits pour Rutherford.' :
        status === 409 && row?.incidentPerson ? 'Arrêt non confirmé. Vérifie les éléments envoyés dans Outlook et le suivi du contact #' +
          row.incidentPerson + ' avec l’administrateur. Ne renvoie rien.' :
        status === 409 ? 'Le parcours a changé. Actualise la liste et vérifie les informations.' :
          'État non confirmé. Consulte la liste et les éléments envoyés dans Outlook avant toute nouvelle action.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        wait(false);
      }
    }
  }
  function expand() {
    toggle(!open);
    if (!open) load();
    else {
      select(null);
      set(null);
    }
  }
  const blocked = locked || busy;
  const review = allowed && status?.connected;
  if (!review && !status?.warning && !status?.active && !notice && !(allowed && error)) return null;
  return (
    <section className="mb-panel auto-panel" aria-label="Envois automatiques de Rutherford" aria-busy={busy}>
      <div className="mb-summary">
        <span className="mb-ink"><Icon name="calendar" size={20} /></span>
        <div className="mb-state">
          <h2>Envois automatiques · Rutherford
            {status?.warning ? <span data-tone="warn">Vérification requise</span> :
              status?.active > 0 && <span data-tone="ok">{count(status.active, 'campagne')} en cours</span>}
          </h2>
          <p>{status?.warning ? 'Vérifie les éléments envoyés dans Outlook avant toute nouvelle action.' :
            review ? 'Valide tes séquences d’e-mails et leurs destinataires avant le premier envoi.' :
              'L’activation de nouvelles séquences est indisponible.'}</p>
        </div>
        <button type="button" className="day-btn" aria-expanded={open} aria-controls={id} disabled={blocked} onClick={expand}>
          {open ? 'Réduire' : 'Mes séquences'} <Icon name="down" size={14} />
        </button>
      </div>
      <div id={id} hidden={!open} className="mb-detail">
        {busy && <p role="status">Vérification en cours…</p>}
        {notice && <p className="acq-notice" role="status">{notice}</p>}
        {error && <p className="auto-warning" role="alert">{error}</p>}
        {result && <>
          {review && !sender && <p>Dans Microsoft 365, choisis « Autoriser l’envoi avec Microsoft » avec ton propre compte.</p>}
          {review && !result.campaigns.length && <p>Aucune séquence disponible. Utilise une campagne active comme « Relance par e-mail »,
            sans agents IA ni action déjà réalisée. Toutes les étapes doivent être des e-mails confiés à un seul responsable
            pour 30 destinataires au maximum.</p>}
          {result.campaigns.filter(row => review || row.warning || row.enabled).map(row => {
            const expanded = selection === row.campaign;
            return (
              <div className="auto-campaign" key={row.campaign}>
                {row.warning ? <h3 className="auto-name"><span>{row.name}</span><span data-state="warning">À vérifier</span></h3> :
                <button type="button" className="auto-name" disabled={blocked} aria-expanded={expanded}
                  onClick={() => select(expanded ? null : row.campaign)}>
                  <span>{row.name}</span>
                  <span data-state={row.enabled ? 'enabled' : 'off'}>
                    {row.enabled ? 'Activée' : 'À examiner'}
                  </span>
                  <Icon name="down" size={16} />
                </button>}
                {(expanded || row.warning) && <MailReview key={row.fingerprint} row={row} sender={review ? sender : ''}
                  locked={blocked} change={load} />}
              </div>
            );
          })}
        </>}
        {!busy && <button className="day-link" type="button" disabled={locked} onClick={() => load()}>Actualiser la liste</button>}
      </div>
    </section>
  );
}
