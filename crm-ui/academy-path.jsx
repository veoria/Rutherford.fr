import { useState } from 'react';
import { models } from './campaign-models.mjs';

const channels = {
  invite: 'Invitation LinkedIn', linkedin: 'Message LinkedIn', call: 'Appel', email: 'E-mail',
};

function outcome({ linkedin, answer, outlook }) {
  if (answer === 'reply') {
    return !linkedin && outlook
      ? ['Arrêt automatique si le CRM reconnaît la réponse',
        'Avec ta boîte connectée, le CRM recherche les réponses directes toutes les dix minutes. S’il reconnaît celle de Camille dans le même fil, il annule les prochaines étapes pour ce contact dans ce parcours. Si la tâche reste active, choisis « Réponse reçue ».']
      : ['Signale la réponse dans le CRM',
        'Choisis « Réponse reçue » sur la tâche active pour annuler les étapes restantes de Camille dans ce parcours. Si la tâche n’est pas accessible, préviens le responsable de la campagne.'];
  }
  if (answer === 'later') {
    return ['Le calendrier se décale d’un jour',
      'Tu effectues la première action un jour plus tard et tu la confirmes aussitôt. Le CRM calcule le prochain rappel à partir de cette confirmation. Le bouton « Demain » seul reporte la tâche sans la valider.'];
  }
  if (linkedin) {
    return answer === 'accepted'
      ? ['Tu peux préparer le message', 'Au rappel, vérifie la mise en relation dans LinkedIn, confirme-la dans le CRM et valide le texte. Envoie-le dans LinkedIn, puis confirme l’envoi dans le CRM.']
      : ['Attends avant d’écrire', 'Le CRM programme un rappel. À toi de vérifier l’acceptation dans LinkedIn. Si Camille n’a pas encore accepté, choisis « Demain » ou arrête le suivi.'];
  }
  return ['La prochaine tâche apparaît à échéance',
    'Avant de reprendre contact, vérifie les derniers échanges. Si Camille a répondu sur un autre canal, choisis « Réponse reçue » dans la tâche active.'];
}

// Keep the exercise independent of actual contacts, tasks and mailbox state.
export function PathExample({ model, outlook }) {
  const [answer, choose] = useState('waiting');
  const linkedin = model.steps[0].channel === 'invite';
  const choices = [
    ['waiting', linkedin ? 'Invitation en attente' : 'Pas de réponse'],
    ...(linkedin ? [['accepted', 'Invitation acceptée']] : []),
    ['reply', linkedin ? 'Réponse LinkedIn' : 'Réponse par e-mail'],
    ['later', 'Départ décalé de 1 jour'],
  ];
  const [title, detail] = outcome({ linkedin, answer, outlook });
  let day = answer === 'later' ? 1 : 0;
  return (
    <div className="ac-demo">
      <div className="ac-choice" role="group" aria-label="Simuler une situation">
        {choices.map(([value, name]) =>
          <button key={value} aria-pressed={answer === value} onClick={() => choose(value)}>{name}</button>
        )}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <ol className="ac-timeline" aria-label="Calendrier indicatif si chaque action est confirmée le jour prévu">
          {model.steps.map(({ delay, channel }, i) => {
            day += delay;
            const stopped = answer === 'reply' && i > 0;
            return (
              <li key={i} data-stopped={stopped} data-channel={channel}>
                <span>{stopped ? 'Après arrêt du suivi' : day ? 'J + ' + day : 'Jour J'}</span>
                <b>{i && channel === 'email' ? 'Relance par e-mail' : channels[channel]}</b>
                {i === 0 ? 'Envoi et confirmation' : stopped ? 'Aucune relance' :
                  channel === 'linkedin' ? 'Si la relation est confirmée' : delay + ' jours après confirmation'}
              </li>
            );
          })}
        </ol>
        <div className="ac-outcome" data-reply={answer === 'reply'}><h3>{title}</h3><p>{detail}</p></div>
      </div>
      {!linkedin && outlook && <p className="ac-rule">Pour le suivi automatique, connecte Microsoft 365 avant l’envoi. Garde le même objet, un seul destinataire et aucune copie. Confirme l’envoi sous deux heures.</p>}
    </div>
  );
}

export function Paths({ brand, canProspect, admin }) {
  const templates = models(brand === 'V' ? 'V' : 'R');
  const [selected, select] = useState(() => templates.findIndex(m => m.steps[0].channel === 'invite'));
  const model = templates[selected];
  return (
    <div className="ac-module">
      <div className="ac-intro">
        <article>
          <h3>Le CRM planifie les rappels</h3>
          <p>L’administrateur choisit les contacts, les étapes, les délais et les responsables. Le CRM affiche chaque tâche à la personne prévue quand elle arrive à échéance.</p>
        </article>
        <article>
          <h3>Tu gardes la main sur les envois</h3>
          <p>{canProspect ? 'Dans « Ma journée » → « Mes actions », vérifie les échanges, ' : 'Le responsable de la tâche doit vérifier les échanges, '}
            {canProspect ? 'envoie le message puis confirme l’envoi dans le CRM.' : 'envoyer le message puis confirmer l’envoi dans le CRM.'} Le délai suivant commence à cette confirmation.</p>
        </article>
      </div>
      <div className="ac-model">
        <div><h3>Que se passe-t-il si…</h3>
          <p>{brand === 'V' ? 'Camille travaille dans une imprimerie d’étiquettes.'
            : brand === 'R' ? 'Camille a demandé une Console Validation pour sa presse.'
            : 'Camille cherche à améliorer le suivi de la couleur.'}</p>
          <p>Cette simulation ne crée aucune tâche et n’envoie rien.</p>
        </div>
        <label>Modèle de campagne
          <select value={selected} onChange={e => select(Number(e.target.value))}>
            {templates.map((m, i) => <option key={m.title} value={i}>{m.title}</option>)}
          </select>
        </label>
      </div>
      <PathExample key={selected} model={model} outlook={brand === 'R' && canProspect} />
      {brand === 'V' && <p className="ac-rule">Chez VEORIA, signale les réponses manuellement en attendant la connexion à Google Workspace.</p>}
      {admin && <details className="ac-admin">
        <summary>Comment préparer une campagne ?</summary>
        <p>Choisis une société, puis ouvre « Campagnes ». Choisis un modèle, vérifie les contacts éligibles et personnalise les textes. Attribue chaque étape et garde la même personne pour les actions LinkedIn.</p>
        <p>Clique sur « Enregistrer », puis « Préparer les actions ». Après une dernière vérification, « Créer les tâches sans envoyer » lance le suivi. Les délais de ces exemples sont modifiables dans la campagne.</p>
      </details>}
    </div>
  );
}
