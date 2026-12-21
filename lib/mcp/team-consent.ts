import { z } from 'zod';
import { permission, brands } from '../crm/team';
import { teamAuth } from './config';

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
      : '<p>Connexions actives sur mon compte <strong>' +
        rights.connections +
        '</strong></p><p>Dans les réglages de votre espace ChatGPT professionnel, connectez le module CRM équipe publié par votre administrateur. Choisissez OAuth avec votre propre compte.</p><code>' +
        teamAuth.resource +
        '</code>') +
    '<dl>' +
    list +
    '</dl><aside>' +
    (create ? 'Les brouillons restent à valider par la direction.' : 'Lecture seule.') +
    ' Aucune publication, aucun envoi et aucune gestion des droits depuis ChatGPT.</aside>' +
    '<p>La connexion expire après huit heures au plus. Une modification de vos accès exige une nouvelle connexion.</p>'
  );
}
