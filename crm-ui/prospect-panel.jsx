import { useCallback, useEffect, useRef, useState } from 'react';
import './prospect-panel.css';

const brands = { R: 'Rutherford', V: 'VEORIA' };

export function AgentOption({ brand, name, state, settings, confirm, ask, save, locked }) {
  const { enabled, configured, ready } = settings;
  const active = enabled && configured && state === 'active';
  const available = enabled || configured;
  return (
    <>
      <div className="cp-between">
        <div>
          <div className="agent-title">
            <h2>Préparation par les agents IA</h2>
            <span className="cp-state" data-state={active ? 'active' : enabled ? 'paused' : 'off'}>
              {active ? 'Activée' : enabled ? 'En attente' : 'Désactivée'}
            </span>
          </div>
          <p>Un conseil et un brouillon à relire dans « Ma journée » pour chaque étape éligible. Tu gardes la main sur chaque envoi.</p>
        </div>
        {available && !confirm && (
          <div className="cp-actions">
            <button type="button" className="secondary" disabled={locked} onClick={() => ask(true)}>
              {enabled ? 'Désactiver les agents' : 'Activer les agents'}
            </button>
          </div>
        )}
      </div>
      {!configured ? (
        <p className="cp-muted">La connexion à OpenAI reste à configurer pour {brands[brand]}. Tu peux continuer avec les modèles de campagne.</p>
      ) : enabled && (
        <p className="cp-muted" role="status">
          {state === 'draft' ? 'La préparation commencera à la première échéance du parcours.' :
            state === 'paused' ? 'La préparation est suspendue pendant la pause.' :
            ready === 0 ? 'Aucun brouillon prêt pour le moment.' :
            ready === 1 ? '1 brouillon prêt.' : ready + ' brouillons prêts.'}
          {' '}Une modification du ciblage ou de la séquence nécessite une nouvelle activation.
        </p>
      )}
      {confirm && available && (
        <div className="cp-note">
          <strong>{enabled ? 'Désactiver' : 'Activer'} les agents pour « {name} » chez {brands[brand]} ?</strong>
          {enabled ? (
            <p>Les propositions IA de cette campagne seront supprimées. Les tâches et les modèles seront conservés.</p>
          ) : (
            <>
              <p>La préparation est payante, avec un plafond de 30 tentatives par jour pour toutes les campagnes de {brands[brand]} réunies.</p>
              <p>{settings.gateway ? 'Vercel AI Gateway transmet au modèle GPT-4.1 mini d’OpenAI' : 'OpenAI reçoit'} la société, le canal, l’étape, les noms de variables et des catégories générales de langue, région, métier et sujet. Le CRM garde les noms des prospects, les coordonnées et le texte libre.</p>
              <p>Vérifie les modèles avant l’activation. Utilise des variables pour les données personnelles. Aucun message ne sera envoyé automatiquement.</p>
              {brand === 'R' && <p>L’envoi automatique d’e-mails reste indisponible tant que ces agents sont activés.</p>}
            </>
          )}
          <div className="cp-actions">
            <button type="button" className="secondary" disabled={locked} onClick={() => ask(false)}>Annuler</button>
            <button type="button" className="primary" disabled={locked} onClick={() => save(!enabled)}>
              {enabled ? 'Confirmer la désactivation' : 'Confirmer l’activation payante'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// Mounted for one persisted campaign revision. This setting is never part of
// the editable model, so duplicating a campaign cannot carry over consent.
export function ProspectPanel({ brand, model, busy, request }) {
  const { id: campaign, revision: version } = model;
  const [settings, set] = useState(null);
  const [confirm, ask] = useState(false);
  const [pending, wait] = useState(false);
  const [error, fail] = useState('');
  const current = useRef(null);
  const update = useCallback(async (enabled) => {
    if (current.current) return;
    const controller = new AbortController();
    current.current = controller;
    const timer = setTimeout(() => controller.abort(), 18000);
    wait(true);
    fail('');
    try {
      const result = await request(
        { brand, campaign, version, ...(enabled === undefined ? {} : { enabled }) },
        'prospect-agents', controller.signal
      );
      if (current.current !== controller) return;
      if (typeof result?.enabled !== 'boolean' || typeof result.configured !== 'boolean' ||
          !Number.isInteger(result.ready) || result.ready < 0 ||
          (enabled !== undefined && result.enabled !== enabled)) throw Error('invalid');
      set(result);
    } catch (e) {
      if (current.current !== controller) return;
      set(null);
      fail(e.message === 'denied' ? 'Vérifie ta session administrateur.' :
        e.message === 'conflict' ? 'La campagne a changé. Recharge-la pour vérifier les agents.' :
        enabled === undefined ? 'État des agents indisponible. La campagne reste accessible.' :
          'Modification non confirmée. Vérifie le réglage avant de recommencer.');
    } finally {
      clearTimeout(timer);
      if (current.current === controller) {
        current.current = null;
        wait(false);
        ask(false);
      }
    }
  }, [brand, campaign, version, request]);
  useEffect(() => {
    update();
    return () => {
      current.current?.abort();
      current.current = null;
    };
  }, [update]);
  useEffect(() => {
    if (!settings?.enabled || model.state !== 'active' || confirm) return;
    const timer = setInterval(() => { if (!document.hidden) update(); }, 60000);
    return () => clearInterval(timer);
  }, [settings?.enabled, model.state, confirm, update]);
  return (
    <section className="panel cp-box agent-panel" aria-label="Agents IA" aria-busy={pending}>
      {settings ? (
        <AgentOption brand={brand} name={model.name} state={model.state} settings={settings}
          confirm={confirm} ask={ask} save={update} locked={pending || busy} />
      ) : error ? (
        <div className="cp-between">
          <p role="alert">{error}</p>
          <button type="button" className="all" disabled={busy || pending} onClick={() => update()}>Vérifier le réglage</button>
        </div>
      ) : <p role="status">Vérification des agents IA…</p>}
    </section>
  );
}
