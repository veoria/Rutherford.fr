import { useState } from 'react';
import { I } from './workspace';
import { ViewSwitch } from '../components/reseller-print';
import { ChatGuide } from './academy-chat';
import { Paths } from './academy-path';
import './academy.css';

export function lessons(brand, canProspect) {
  const veoria = brand === 'V';
  const outlook = brand === 'R' && canProspect;
  const interest = veoria ? 'le contrôle en ligne des étiquettes' : 'le calage couleur en offset';
  return [
    {
      step: 'Qualifier', title: 'Qui est le bon interlocuteur ?',
      goal: 'Trouver un sujet concret et la bonne personne avant d’écrire.',
      actions: [
        'Choisis la société pour laquelle tu prospectes. Cherche le contact dans le CRM et vérifie son employeur, sa fonction et son profil LinkedIn.',
        'Regarde les affaires, le support et les échanges récents disponibles. Si un collègue suit déjà le dossier, coordonne-toi avec lui.',
        'Distingue le distributeur, le revendeur et l’imprimeur qui utilise la machine. Si le rôle reste incertain, pose une question ouverte.',
      ],
      label: 'Exemple de qualification',
      example: veoria
        ? 'Une imprimerie d’étiquettes souhaite réduire les défauts de teinte. Cherche qui pilote le contrôle qualité sur la ligne concernée.'
        : 'Une presse a fait l’objet d’une Console Validation. Vérifie qui l’exploite aujourd’hui et si le revendeur a déjà fait une offre.',
      guard: 'En cas de doute sur l’identité, les préférences de contact ou le droit d’utiliser le canal, suspends la prise de contact.',
    },
    {
      step: 'Inviter', title: 'Une invitation qui donne envie de répondre',
      goal: 'Présente-toi en une phrase et propose un échange sur un sujet précis.',
      actions: [
        'Ouvre Ma journée puis Mes actions. Vérifie le profil avant de valider la note. Adapte le prénom, la langue et le contexte.',
        'Clique sur « Valider l’invitation ». Copie le texte et envoie l’invitation toi-même sur LinkedIn.',
        'Reviens ensuite dans le CRM et clique sur « Confirmer l’envoi effectué ». Le délai de l’étape suivante commence à cet instant.',
      ],
      label: 'Exemple d’invitation LinkedIn',
      example: 'Bonjour Camille, je travaille chez ' + (veoria ? 'VEORIA' : 'Rutherford') + '. J’aimerais échanger avec vous sur ' + interest + '. Seriez-vous disponible pour en discuter ici ?',
      guard: 'Si une invitation est déjà en attente, évite le doublon. Le bouton « Demain » reporte la tâche sans envoyer de message.',
    },
    {
      step: 'Dialoguer', title: 'Après acceptation, pose une seule question',
      goal: 'Comprendre la difficulté rencontrée sur la presse avant de proposer une solution.',
      actions: [
        brand === 'R'
          ? 'Dans le parcours pilote, le rappel apparaît trois jours après la confirmation de l’invitation. Le délai dépend du parcours.'
          : 'Après confirmation de l’invitation, consulte la date du prochain rappel. Le délai dépend du parcours.',
        'Vérifie sur LinkedIn si la mise en relation est acceptée. Si elle reste en attente, reporte ou arrête le suivi.',
        'Si elle est acceptée, confirme la mise en relation dans le CRM, adapte le message puis envoie-le dans LinkedIn. Confirme ensuite l’envoi.',
      ],
      label: 'Exemple de premier message',
      example: veoria
        ? 'Merci pour la mise en relation, Camille. Sur vos lignes d’étiquettes, comment repérez-vous une dérive de couleur en cours de tirage ?'
        : 'Merci pour la mise en relation, Camille. Sur vos presses, qu’est-ce qui prend le plus de temps, atteindre la bonne couleur au calage ou la maintenir pendant le tirage ?',
      guard: 'Une acceptation LinkedIn ne vaut pas inscription à une liste d’emailing. Vérifie les préférences du contact avant de changer de canal.',
    },
    {
      step: 'Relancer', title: 'Une relance utile, au bon moment',
      goal: 'Apporter un élément nouveau. Une seule relance courte suffit souvent.',
      actions: [
        'Consulte tes dernières conversations avant de relancer. Suis le délai du parcours. Si tu as déjà reçu une réponse, arrête les relances pour cette personne.',
        ...(outlook ? [
          'Vérifie la boîte connectée dans Ma journée. Si la séquence est automatisée, laisse le CRM envoyer le message. Pour un envoi manuel, copie l’objet exact et le texte dans Outlook. Adresse le message à une seule personne, sans copie.',
          'Confirme les envois manuels dans les deux heures. Avec Microsoft 365 connecté, le CRM vérifie périodiquement les réponses à ces e-mails de parcours. Une réponse reconnue arrête le suivi pour ce contact.',
        ] : [
          veoria
            ? 'La connexion à Google Workspace est prévue pour VEORIA. En attendant, envoie chaque e-mail depuis ta messagerie et confirme l’envoi dans le CRM.'
            : 'Vérifie les options de messagerie disponibles pour la société et les droits de ton compte. Les envois restent manuels.',
          'Dès que le contact répond, signale sa réponse dans la tâche active pour arrêter les relances.',
        ]),
      ],
      label: 'Exemple de relance individuelle',
      example: veoria
        ? 'Bonjour Camille, une courte démonstration du contrôle couleur sur une bobine vous serait-elle utile ? Si ce sujet est déjà couvert, je vous laisse tranquille.'
        : 'Bonjour Camille, si vous avez la référence de la console, je peux vérifier la compatibilité de votre presse. Souhaitez-vous que je vous indique les informations utiles ?',
      guard: outlook
        ? 'Une réponse depuis une autre adresse ou une nouvelle conversation peut échapper au contrôle. Vérifie aussi Outlook et LinkedIn avant chaque relance.'
        : 'Vérifie ta messagerie et LinkedIn avant chaque relance, y compris les réponses depuis une autre adresse.',
    },
    {
      step: 'Conclure', title: 'Savoir quand s’arrêter',
      goal: 'Dès qu’une personne répond, reprends la conversation directement avec elle.',
      actions: [
        'Si le contact a répondu par e-mail, téléphone ou LinkedIn, clique sur « Réponse reçue » dans la tâche encore active. Cela met fin au parcours pour ce contact.',
        'Si la personne est intéressée, conviens d’une prochaine action et d’une date. Si elle demande à être recontactée plus tard, respecte ce délai.',
        'En cas de refus, arrête la prospection et signale toute demande de retrait à l’administrateur pour mettre à jour les autres listes.',
      ],
      label: 'Exemple de prochaine étape',
      example: veoria
        ? 'Merci Camille. Pour regarder ensemble votre ligne et vos exigences de contrôle, quel créneau vous conviendrait cette semaine ?'
        : 'Merci Camille. Auriez-vous quinze minutes cette semaine pour faire le point sur le modèle de presse et la console avec votre responsable d’atelier ?',
      guard: '« Arrêter le suivi » concerne le parcours en cours. Un désabonnement doit aussi être pris en compte sur les autres campagnes concernées.',
    },
  ];
}

const situations = (brand, canProspect) => [
  ['Invitation en attente', 'Reporte la tâche avec « Demain » ou arrête le suivi. Attends l’acceptation pour envoyer un message LinkedIn.'],
  ['Réponse LinkedIn', 'Choisis « Réponse reçue » sur la tâche active. Les réponses LinkedIn ne remontent pas automatiquement.'],
  brand === 'R' && canProspect
    ? ['Réponse dans Outlook', 'Vérifie si le suivi est déjà arrêté. Si la tâche reste active, signale la réponse manuellement avant toute nouvelle relance.']
    : ['Réponse par e-mail', brand === 'V'
      ? 'Google Workspace est prévu pour VEORIA. Les envois restent manuels. Signale la réponse dans le CRM pour arrêter les relances.'
      : 'Vérifie le suivi dans la société concernée. Si la tâche reste active, signale la réponse manuellement.'],
  ['Absence automatique', 'Note la date de retour et reporte la prise de contact. Un message d’absence ne traduit pas un intérêt commercial.'],
  ['Refus ou retrait', 'Arrête les sollicitations. Signale la demande de retrait à l’administrateur pour exclure le contact des autres listes concernées.'],
];

const chapters = [
  ['Simulation', 'Qui fait quoi en prospection ?'],
  ['Guide en cinq étapes', 'Du premier contact à la relance'],
  ['Mode d’emploi', 'ChatGPT, le connecteur CRM et les agents'],
];

export function Academy({ brand, go, pages, chat, drafts, preview }) {
  const [chapter, change] = useState(0);
  const [index, select] = useState(0);
  const canDay = !pages || pages.includes('day');
  const canContact = !pages || pages.includes('contacts');
  const canProspect = canDay && canContact;
  const items = lessons(brand, canProspect);
  return (
    <div className="academy">
      <div className="ac-top">
        <div><h1>Academy</h1><p>{brand === 'A' ? 'Toutes les entreprises' : brand === 'V' ? 'VEORIA' : 'Rutherford'} · Prospection et outils</p></div>
        {canDay && <button className="secondary" onClick={() => go('day')}>Ma journée <I n="arrow" z={16} /></button>}
      </div>
      <ViewSwitch labels={['Parcours', 'Pas à pas', 'ChatGPT et agents']} active={chapter} onChange={change}/>
      <section className="panel ac-guide" aria-labelledby="ac-title">
        <div className="ac-cover">
          <div className="ac-ink" aria-hidden="true">{['K','C','M','Y','O','G','V'].map(k => <span key={k} style={{ backgroundColor: 'var(--ecg-' + k + ')' }} />)}</div>
          <div className="ac-kicker">{chapters[chapter][0]}</div>
          <h2 id="ac-title">{chapters[chapter][1]}</h2>
          <div className="ac-dots" aria-hidden="true" />
        </div>
        {chapter === 0 ? <Paths brand={brand} canProspect={canProspect} admin={!pages} />
          : chapter === 2 ? <ChatGuide {...{brand, pages, chat, drafts, preview}} />
          : <Lesson {...{items, index, select, canDay, go}} />}
      </section>
      {chapter !== 2 && <section className="panel ac-faq">
        <h2>Que faire si…</h2>
        {situations(brand, canProspect).map(([label, explanation]) => <details key={label}>
          <summary>{label}<I n="down" z={16}/></summary><p>{explanation}</p>
        </details>)}
      </section>}
      {!canProspect && <p>Les actions disponibles dans ton espace dépendent des droits accordés pour cette société.</p>}
    </div>
  );
}

function Lesson({ items, index, select, canDay, go }) {
  const current = items[index];
  return (
    <>
      <div className="ac-path" role="group" aria-label="Choisir une étape">
        {items.map(({step}, i) => <button key={step} onClick={() => select(i)} aria-pressed={i === index} aria-controls="ac-lesson">
          <span>0{i+1}</span> {step}
        </button>)}
      </div>
      <div id="ac-lesson" aria-live="polite" aria-atomic="true">
        <div className="ac-body" key={index}>
          <article>
            <h3>{current.title}</h3>
            <p>{current.goal}</p>
            <ol>{current.actions.map(line => <li key={line}>{line}</li>)}</ol>
          </article>
          <div className="ac-side">
            <div className="ac-example"><h4>{current.label}</h4><p>{current.example}</p></div>
            <div className="ac-note"><I n="info" z={18}/><span>{current.guard}</span></div>
          </div>
        </div>
      </div>
      <div className="ac-controls">
        <button className="secondary" disabled={!index} onClick={() => select(i => i-1)}>Précédent</button>
        <span>{index+1} / 5</span>
        {index < items.length-1
          ? <button className="primary" onClick={() => select(i => i+1)}>{items[index+1].step} <I n="arrow" z={16}/></button>
          : <button className="primary" onClick={() => canDay ? go('day') : select(0)}>{canDay ? 'Ma journée' : 'Revoir le guide'}</button>}
      </div>
    </>
  );
}
