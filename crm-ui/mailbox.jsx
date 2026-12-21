import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../components/reseller-print';
import { mailboxRequest, mailboxReturn } from './mailbox.mjs';
import './mailbox.css';

const company = 'Rutherford';
const stamp = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris',
});
const returnErrors = {
  denied: 'Connexion annulée. Tu peux reprendre la configuration à tout moment.',
  failed: 'Microsoft 365 n’a pas pu être connecté. Réessaie depuis cette page.',
  mismatch: 'Ce compte Microsoft ne correspond pas à ton adresse CRM. Choisis le compte associé à cette adresse.',
};

export function useMailbox(brand) {
  const [data, set] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, fail] = useState('');
  const [notice, notify] = useState(() => brand && mailboxReturn([brand], false)?.result);
  const pending = useRef(null);
  const run = useCallback(async (action) => {
    if (brand !== 'R' || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(action);
    if (action !== 'status') notify('');
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const result = await mailboxRequest(brand, action, controller.signal);
      if (pending.current !== controller) return;
      if (action === 'start' || action === 'startSend') {
        window.location.assign(result);
        return;
      }
      fail('');
      set(result);
      if (action === 'disconnect' && !result.connected) notify('disconnected');
    } catch (status) {
      if (pending.current !== controller) return;
      set(null);
      fail([401, 403].includes(status)
        ? 'Vérifie ta session et tes droits pour cette société.'
        : 'État de la connexion indisponible. Vérifie tes réponses dans Outlook.');
    } finally {
      clearTimeout(timer);
      if (pending.current === controller) {
        pending.current = null;
        setBusy('');
      }
    }
  }, [brand]);
  useEffect(() => {
    if (brand !== 'R') return;
    if (mailboxReturn([brand], false)) {
      const url = new URL(location.href);
      url.searchParams.delete('company');
      url.searchParams.delete('outlook');
      history.replaceState(history.state, '', url);
    }
    const refresh = () => { if (!document.hidden) run('status'); };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    const timer = setInterval(refresh, 600000);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      pending.current?.abort();
      pending.current = null;
    };
  }, [brand, run]);
  const active = brand === 'R' && data?.configured && data.connected && !data.needsReconnect;
  return { brand, active, data, error, busy, notice, run };
}

export function MailboxPanel({ mailbox }) {
  const { brand, active, data, busy, notice, error, run } = mailbox;
  const [expanded, expand] = useState(false);
  const id = useId();
  if (brand !== 'R') return null;
  const canRemove = data?.connected || data?.needsReconnect;
  const state = !data ? (error ? 'À vérifier' : 'Vérification…')
    : !data.configured ? 'Configuration en attente'
    : data.needsReconnect ? 'À reconnecter'
    : active ? 'Connecté' : 'Non connecté';
  const summary = !data ? error || 'Vérification de ta connexion…'
    : !data.configured ? 'La connexion attend la configuration Microsoft de ton administrateur.'
    : data.profileOnly ? (active ? data.email + ' · Identité associée. Aucun accès aux e-mails.' : 'Associe ton identité Microsoft. Tes droits actuels excluent le suivi des e-mails.')
    : data.needsReconnect ? 'Suivi interrompu. Reconnecte ton compte et vérifie tes derniers échanges.'
    : active ? data.email + (data.canSend ? ' · Envoi autorisé' : data.sendAvailable ? ' · Suivi seul' : '')
      + (data.checkedAt ? ' · Dernière vérification le ' + stamp.format(new Date(data.checkedAt)) : ' · Aucun contrôle effectué pour l’instant')
    : 'Arrête les relances d’un parcours quand une réponse du contact est détectée.';
  function disconnect() {
    if (window.confirm(data.profileOnly ? 'Dissocier ton profil Microsoft pour ' + company + ' ?' : 'Déconnecter ta boîte pour ' + company + ' ? Tu devras signaler toi-même chaque réponse pour arrêter les relances.')) {
      expand(false);
      run('disconnect');
    }
  }
  return (
    <section className="mb-panel" aria-label={'Microsoft 365 · ' + company} aria-busy={!!busy}>
      <div className="mb-summary">
        <span className="mb-ink" aria-hidden="true">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <rect x="2" y="5" width="20" height="14" rx="3" />
            <path d="m3 7 9 6 9-6" />
          </svg>
        </span>
        <div className="mb-state" role="status">
          <h2>Microsoft 365 · {company}
            <span data-tone={active ? 'ok' : error || data?.needsReconnect ? 'warn' : 'idle'}>{state}</span>
          </h2>
          <p>{summary}</p>
        </div>
        {error ? (
          <button type="button" className="day-btn" disabled={!!busy} onClick={() => run('status')}>Réessayer</button>
        ) : data && (data.configured || canRemove) ? (
          <button type="button" className="day-btn" aria-expanded={expanded} aria-controls={id}
            onClick={() => expand(!expanded)} disabled={!!busy}>
            {expanded ? 'Réduire' : active || !data.configured ? 'Gérer' : data.needsReconnect ? 'Reconnecter' : data.profileOnly ? 'Associer mon compte' : 'Connecter ma boîte'}
            <Icon name="down" size={14} />
          </button>
        ) : null}
      </div>
      {data && returnErrors[notice] && <p className="mb-notice" role="alert">{returnErrors[notice]}</p>}
      {data && notice === 'disconnected' && !canRemove &&
        <p className="mb-notice" role="status">Compte Microsoft déconnecté du CRM pour {company}.</p>}
      <div className="mb-detail" hidden={!expanded || !data} id={id}>
        {data && (
          <>
            <p>{active ? 'Compte utilisé' : 'Compte à choisir chez Microsoft'} pour {company} · <strong>{data.email}</strong></p>
            {data.profileOnly ? <p>Ton compte Microsoft sert uniquement à confirmer ton identité. Le suivi des réponses nécessite les droits Suivi commercial et Contacts, puis une nouvelle connexion.</p> : <>
            <p>Pour les e-mails de parcours confirmés après la connexion, le CRM recherche les réponses
              toutes les dix minutes. Une réponse reconnue arrête les relances de ce contact dans le parcours concerné.</p>
            <p>Le CRM consulte les expéditeurs, destinataires, objets, dates et références des messages.
              Il ne copie ni le contenu ni les pièces jointes.{!data.canSend && ' Chaque envoi reste manuel.'}</p>
            {data.sendAvailable && <p>{data.canSend
              ? 'Tu as autorisé le CRM à envoyer des e-mails de parcours depuis cette boîte. Pour retirer cet accès dans le CRM, reconnecte ton compte en suivi seul ou déconnecte ta boîte.'
              : 'L’envoi est facultatif. Pour permettre au CRM d’envoyer des e-mails de parcours en ton nom, choisis « Autoriser l’envoi avec Microsoft » et accepte la demande pour ton compte uniquement. Cette connexion ne lance aucun envoi.'}</p>}
            <p>Vérifie les échanges avant chaque relance. Pour une réponse LinkedIn ou un e-mail non détecté,
              utilise « Réponse reçue » sur la fiche de l’action.</p></>}
            <div className="day-copy">
              {(!active || data.canSend) && data.configured && (
                <button type="button" className="day-btn day-dark" disabled={!!busy} onClick={() => run('start')}>
                  {busy === 'start' ? 'Redirection…' : data.canSend ? 'Revenir au suivi seul' : 'Continuer avec Microsoft'} <Icon name="next" size={14} />
                </button>
              )}
              {data.sendAvailable && !data.profileOnly && !data.canSend && (
                <button type="button" className="day-btn" disabled={!!busy} onClick={() => run('startSend')}>
                  {busy === 'startSend' ? 'Redirection…' : 'Autoriser l’envoi avec Microsoft'} <Icon name="next" size={14} />
                </button>
              )}
              {canRemove && (
                <button type="button" className="day-btn" disabled={!!busy} onClick={disconnect}>{data.profileOnly ? 'Dissocier mon compte' : 'Déconnecter ma boîte'}</button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
