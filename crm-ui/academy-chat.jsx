import { useState } from 'react';
import { I } from './workspace';

function Prompt({ title, text, preview }) {
  const [notice, set] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      set('Copié');
    } catch {
      set('Sélectionne le texte pour le copier.');
    }
  }
  return (
    <article>
      <h4>{title}</h4>
      <p>{text}</p>
      {!preview && <button className="secondary" aria-label={'Copier · ' + title} onClick={copy}>
        Copier
      </button>}
      <span role="status">{notice}</span>
    </article>
  );
}

export function ChatGuide({ brand, pages, chat, drafts, preview }) {
  const company = brand === 'V' ? 'VEORIA' : brand === 'R' ? 'Rutherford' : '[société]';
  const admin = !pages;
  const enabled = admin || chat;
  const canDraft = !admin && chat && pages.includes('marketing') && drafts;
  const modules = [
    ['pipeline', 'affaires', 'leur étape et leur statut'],
    ['contacts', 'contacts', 'les fonctions renseignées'],
    ['orders', 'commandes', 'les références des affaires gagnées'],
    ...(brand === 'R' ? [['val', 'dossiers techniques', 'les validations et les demandes de support']] : []),
    ['marketing'],
  ].filter(([page]) => admin || pages.includes(page));
  const example = modules[0];
  return (
    <div className="ac-module">
      <div className="ac-intro">
        <article>
          <h3>Depuis ChatGPT</h3>
          <p>Quand tu interroges « Rutherford CRM · Équipe », ChatGPT utilise le protocole MCP pour demander au CRM les données autorisées pour ton compte et la société choisie. Le CRM ne lance aucune conversation à ta place.</p>
        </article>
        <article>
          <h3>Dans le CRM</h3>
          <p>Les rappels et les suggestions suivent des règles, même quand ChatGPT est fermé. Le connecteur Équipe n’a accès ni aux tâches de prospection ni à ta messagerie. Il ne peut pas envoyer de message.</p>
        </article>
      </div>
      <section className="ac-access">
        <h3>{enabled ? 'Connecter ton compte professionnel' : 'Accès ChatGPT indisponible pour cette société'}</h3>
        {enabled ? <>
          <p>Dans l’espace ChatGPT « VEORIA - Rutherford », ouvre « Rutherford CRM · Équipe », puis « Connecter ». Utilise ton propre compte CRM, vérifie les sociétés et les droits affichés avant de choisir « Autoriser ChatGPT ».</p>
          <p>La connexion dure huit heures au maximum. Reconnecte-toi après une modification de tes droits.</p>
          {admin ? <p>Le compte administrateur utilise ce connecteur Équipe en lecture seule. Les droits de chaque collaborateur se règlent dans « Utilisateurs et droits ».</p>
            : preview ? <p>Aucune connexion personnelle depuis cet aperçu.</p>
            : <a className="secondary" href="/account/crm/chatgpt">Mes accès ChatGPT <I n="arrow" z={15} /></a>}
        </> : <p>Demande à l’administrateur de vérifier l’accès ChatGPT et les modules autorisés pour {company}. Tu peux consulter les explications ici.</p>}
      </section>
      {enabled && <section className="ac-prompts">
        <h3>À essayer dans ChatGPT</h3>
        <p>Remplace les mots entre crochets. Vérifie les faits sur la fiche avant de contacter quelqu’un.</p>
        <Prompt title="Vérifier mes droits" preview={preview}
          text="Avec Rutherford CRM · Équipe, quels sont mes droits par société ?"/>
        {example && (example[0] === 'marketing'
          ? <Prompt title="Consulter le calendrier" preview={preview}
              text={'Dans le calendrier marketing de ' + company + ', recherche « [mot-clé] ». Résume les publications prévues par date, réseau et statut. Signale les dates manquantes.'}/>
          : <Prompt title="Préparer un contact" preview={preview}
              text={'Dans le CRM de ' + company + ', recherche les ' + example[1] + ' de [organisation]. Résume ' + example[2] + '. Distingue les faits des points à vérifier. Propose ici une invitation LinkedIn de moins de 200 caractères, sans rien enregistrer ni envoyer.'}/>)}
        {canDraft && <Prompt title="Créer un brouillon dans le CRM" preview={preview}
          text={'Dans le calendrier marketing de ' + company + ', crée un seul brouillon de publication LinkedIn en français. Utilise « [titre] » comme titre et « [texte] » comme contenu. Ne programme et ne publie rien.'}/>}
      </section>}
      <div className="ac-admin ac-reference">
        {(admin || pages.includes('day')) && <details>
          <summary>D’où viennent les suggestions de « Ma journée » ?</summary>
          <p>« Mes actions » rassemble les étapes de campagne qui te sont attribuées. « Suggestions » attire ton attention sur les dossiers à vérifier. Ces recommandations viennent des données du CRM.</p>
          <p>Par exemple, « Sales Manager » peut signaler une affaire encore ouverte qui porte un numéro de commande. « Réseau » peut te demander d’identifier le client final. Vérifie la fiche avant de relancer. Classer une suggestion ne confirme aucun envoi.</p>
        </details>}
        <details>
          <summary>Quels outils le MCP met-il à disposition ?</summary>
          <p><code>my_access</code> indique les droits par société. <code>search_crm</code> consulte un module autorisé à la fois, par pages de 20 résultats. Les montants, adresses e-mail et téléphones des contacts sont exclus.</p>
          <p><code>create_marketing_draft</code> enregistre un seul brouillon de publication sociale sur demande explicite, avec les droits Calendrier marketing et Création de brouillons. Aucune publication, programmation ou validation. En cas de doute, vérifie le calendrier avant de recommencer.</p>
        </details>
        <details>
          <summary>Quel rôle pour un agent ou une API ?</summary>
          <p>Un agent ChatGPT peut réutiliser une consigne pour préparer un rendez-vous. Avec le connecteur Équipe, il reste limité aux outils et aux droits du compte utilisé. Aucun agent ChatGPT ne pilote ces parcours.</p>
          {enabled && (admin || pages.includes('pipeline')) && <p>Tu peux lui donner cette consigne pour préparer tes rendez-vous. « Recherche les affaires de l’entreprise dans la société indiquée. Résume les faits datés, signale les informations manquantes et suggère trois questions. Ne modifie rien. »</p>}
          <p>Quand l’API d’IA est configurée et que l’administrateur l’active pour une campagne, le CRM prépare une proposition dans « Ma journée ». Il utilise la langue, le type de poste et le contexte commercial. Le CRM insère les noms après la génération.</p>
          <p>Relis la proposition, vérifie les faits et adapte le texte avant tout envoi manuel. Les séquences d’e-mails automatiques utilisent uniquement les textes et les destinataires approuvés. L’IA ne peut ni les modifier ni les activer.</p>
        </details>
      </div>
    </div>
  );
}
