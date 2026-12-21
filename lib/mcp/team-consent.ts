import { z } from 'zod';
import { permission, brands } from '../crm/team';

import { teamPlugin } from '../crm/chatgpt-link';

function connectionHelp(count: number) {
  const action = '<a class="connect" target="_blank" rel="noopener noreferrer" href="' + teamPlugin + '">';
  if (count > 0)
    return (
      '<p class="connected"><strong>' +
      count +
      (count === 1 ? ' connexion active' : ' connexions actives') +
      '</strong></p>' +
      action +
      'Ouvrir Rutherford CRM · Équipe dans ChatGPT ↗</a>'
    );
  return (
    '<p><strong>Aucune connexion active.</strong> Connectez votre compte depuis ChatGPT sur le web.</p>' +
    action +
    'Ouvrir le plugin dans ChatGPT ↗</a>' +
    '<ol><li>Dans l’espace <strong>VEORIA - Rutherford</strong>, ouvrez <strong>Rutherford CRM · Équipe</strong>. Installez le plugin si nécessaire.</li>' +
    '<li>Choisissez <strong>Connecter</strong> et identifiez-vous avec votre propre compte Rutherford.</li>' +
    '<li>Vérifiez les droits affichés, puis cliquez sur <strong>Autoriser ChatGPT</strong>.</li></ol>' +
    '<p>Dans ChatGPT, essayez « Quels sont mes droits dans le CRM ? »</p>' +
    '<p><a href="/account/crm/chatgpt">Actualiser l’état de ma connexion</a></p>'
  );
}

const labels = {
  sales: 'affaires et étapes commerciales',
  contacts: 'noms des contacts, fonctions et organisations',
  orders: 'commandes gagnées et références',
  technical: 'Console Validations et support',
  marketing: 'titres et dates du calendrier',
  drafts: 'création de brouillons marketing',
};
const access = z.partialRecord(brands, z.array(permission).min(1).max(6)).refine((v) => !!(v.R || v.V));
export const visibleRights = z.strictObject({ companies: access });
export const teamConsent = visibleRights.extend({
  revision: z.number().int().nonnegative(),
  connections: z.number().int().nonnegative(),
});

export function consentDetails(rights: z.infer<typeof teamConsent>, oauth: boolean) {
  const list = brands.options
    .flatMap((company) => {
      const allowed = rights.companies[company];
      return allowed
        ? [
            '<dt>' +
              (company === 'R' ? 'Rutherford' : 'VEORIA') +
              '</dt><dd>' +
              allowed.map((k) => labels[k]).join(', ') +
              '</dd>',
          ]
        : [];
    })
    .join('');
  const create = Object.values(rights.companies).some((permissions) => permissions.includes('drafts'));
  return (
    (oauth
      ? '<p>Autorisez uniquement votre propre compte dans l’espace professionnel ChatGPT de votre entreprise. Les résultats des demandes sont transmis à ChatGPT.</p>'
      : connectionHelp(rights.connections)) +
    '<h2>Mes droits dans ChatGPT</h2><dl>' +
    list +
    '</dl><aside>' +
    (create ? 'Les brouillons restent à valider par la direction.' : 'Lecture seule.') +
    ' Aucune publication, aucun envoi et aucune gestion des droits depuis ChatGPT.</aside>' +
    '<p>La connexion expire après huit heures au plus. Une modification de vos accès exige une nouvelle connexion.</p>'
  );
}
