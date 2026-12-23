import type { Metadata } from 'next';
import { SiteFooter } from '@/components/site-footer';
import { SiteNav } from '@/components/site-nav';

export const metadata: Metadata = {
  title: 'Politique de confidentialité | Rutherford',
};

// Controller and retention periods: same as colorloop.ai/fr/privacy.
export default function ConfidentialitePage() {
  return (
    <main className="page-shell" id="top">
      <SiteNav />
      <section className="section legal-page">
        <div className="container legal-prose">
          <p className="section-kicker">Rutherford.fr</p>
          <h1>Politique de confidentialité</h1>
          <p className="legal-updated">Dernière mise à jour : 23 décembre 2026</p>

          <h2>1. Responsable du traitement</h2>
          <p>
            RUTHERFORD SASU, 45 Grande Rue, 72450 Montfort-le-Gesnois, France, RCS Le Mans 938 980 877 (voir les{' '}
            <a href="/mentions-legales">mentions légales</a>). Contact :{' '}
            <a href="mailto:contact@rutherford.fr">contact@rutherford.fr</a>.
          </p>

          <h2>2. Données que nous collectons</h2>
          <p>
            Compte (nom, adresse e-mail, société, pays, poste), demandes de validation console (presse, photos, notes),
            progression et certificats Academy, données de ColorMix si vous l’utilisez avec votre compte (vos couleurs et mesures, vos formules, votre bibliothèque d’encres, vos fournisseurs et votre stock), messages envoyés via le formulaire de contact (nom, e-mail, société, pays, téléphone, message), inscription à la newsletter (e-mail, langue, date du consentement), e-mail de notification, et mesure d’audience (avec votre consentement).
          </p>

          <h2>3. Finalités et bases légales</h2>
          <ul>
            <li>Création et gestion de votre compte — exécution du contrat.</li>
            <li>Traitement des validations console et du support — intérêt légitime / exécution.</li>
            <li>Réponse aux demandes de contact — intérêt légitime.</li>
            <li>Newsletter et communications commerciales — votre consentement, retirable à tout moment via le lien de désinscription présent dans chaque e-mail.</li>
            <li>Mesure d’audience — votre consentement (cookies).</li>
          </ul>

          <h2>4. Destinataires et sous-traitants</h2>
          <p>
            Prestataires techniques : Supabase (base de données et fichiers ColorMix, hébergés à Londres, au Royaume-Uni, pays dont la Commission européenne reconnaît le niveau de protection adéquat), Microsoft 365 (envoi d’e-mails),
            Pipedrive (CRM et envoi de la newsletter via Pipedrive Campaigns), Asana (suivi des demandes), Discord (notification interne des demandes), Google Analytics, PostHog et LinkedIn Insight Tag (mesure d’audience, avec votre consentement). Le site est hébergé par Vercel Inc., aux États-Unis.
          </p>

          <h2>5. Durées de conservation</h2>
          <ul>
            <li>Compte et données associées : jusqu’à la suppression de votre compte.</li>
            <li>Demandes de contact, de démonstration et de validation console, photos comprises : 3 ans après votre dernier contact, sauf si elles aboutissent à un contrat.</li>
            <li>Newsletter : jusqu’à votre désinscription, ou 3 ans sans aucun contact de votre part.</li>
            <li>Fiche client : tant que vous êtes client, puis 3 ans après la fin de la relation commerciale.</li>
            <li>Commandes et factures : 10 ans, comme l’exigent les règles comptables françaises.</li>
          </ul>

          <h2>6. Vos droits</h2>
          <p>
            Vous disposez des droits d’accès, de rectification, d’effacement, de portabilité, de limitation et
            d’opposition. Depuis votre espace compte (rubrique « Mon profil »), vous pouvez{' '}
            <strong>exporter vos données</strong> et <strong>supprimer votre compte</strong>. Vous pouvez aussi introduire
            une réclamation auprès de la CNIL.
          </p>

          <h2>7. Cookies</h2>
          <p>
            La mesure d’audience n’est activée qu’après votre consentement (bannière cookies). Les cookies strictement
            nécessaires au fonctionnement (session de connexion) ne requièrent pas de consentement.
          </p>

          <h2>8. Contact</h2>
          <p>
            <a href="mailto:contact@rutherford.fr">contact@rutherford.fr</a>
          </p>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
