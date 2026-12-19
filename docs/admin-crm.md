# CRM interne

Le CRM s’ouvre sur le domaine de production de Rutherford, au chemin `/admin/crm`. Une URL est accessible depuis Internet. L’utilisateur doit avoir une session Supabase AAL2 active, une adresse interne confirmée, un profil d’équipe administrateur et une habilitation nominative par entreprise. Le domaine de messagerie ne confère aucun droit à lui seul.

Les autorisations sont dans `rutherford_crm.access`, hors des schémas de l’API publique. Une ligne associe un UUID Supabase, une adresse confirmée en minuscules et un code d’entreprise. R désigne Rutherford et V désigne VEORIA. Les deux autorisations sont nécessaires pour croiser les historiques. Le lien repose exclusivement sur l’identifiant d’organisation Pipedrive. L’organisation peut être un intermédiaire.

## Exploitation

- Appliquer la migration SQL avant la publication du site. La fonction de session est utilisée dans tout le back-office. Les données commerciales et les habilitations nominatives se chargent séparément en transaction dans l’environnement privé. Aucun export client ne doit être ajouté au dépôt.
- Les changements commerciaux se font dans Pipedrive. Dans le CRM, ouvrir **Actualiser**, puis **Actualiser depuis Pipedrive** pour relire les pipelines autorisés. Le relevé est partagé par les administrateurs de chaque entreprise. En production, Vercel lance aussi la mise à jour toutes les 30 minutes. Le serveur lit l’API v2 avec le jeton existant, vérifie les pipelines et remplace les relevés ensemble. Une lecture incomplète, une modification concurrente ou une baisse supérieure à 10 % du nombre d’affaires bloque le remplacement. Vérifier les autorisations du jeton, les identifiants de pipeline et le nom des champs avant de réessayer.
- Les activités techniques viennent de l’historique revendeur et des validations du site. Elles sont reliées aux affaires Rutherford par référence. L’import de photos est séparé. Aucun contenu de note, de message ni de pièce jointe Pipedrive ne figure dans les relevés.
- Pour révoquer une entreprise, supprimer dans la console SQL de confiance la ligne correspondant à l’utilisateur et à l’entreprise. En cas d’incident, révoquer aussi les sessions Supabase. L’accès est contrôlé à chaque appel et la page revalide les droits au retour au premier plan et toutes les 90 secondes. Les consultations et actualisations sont consignées dans le journal admin.
- Pour un retour arrière du site, restaurer le déploiement Vercel précédent et conserver la migration tant que le nouveau code est susceptible de tourner. Retirer les habilitations pour suspendre immédiatement les nouveaux accès CRM.

## Synchronisation

La route `/api/cron/crm-sync` vérifie le secret de planification de production avant tout accès au serveur. Déployer d’abord la migration `20261219230000_crm_sync.sql`. Les tâches planifiées utilisent le rôle technique sans ouvrir de session administrateur. Elles obtiennent uniquement les horodatages et volumes existants. Un verrou de trois minutes limite les doublons. Une panne conserve le dernier relevé complet et le prochain passage retente la lecture. Contrôler `rutherford_crm.jobs` (dernier début, dernier succès, dernier échec), les deux dates `rutherford_crm.snapshots.as_of` et les erreurs Vercel. Pour suspendre la tâche, désactiver son horaire sur le projet ou retirer cette entrée de `vercel.json` et redéployer. Garder les autres tâches et leur secret.

### Catalogue

Configurer seulement en production, pour chaque société qui dispose de son propre dossier Pennylane, un jeton de société limité à `products:readonly` et l’identifiant numérique de la société. Utiliser les paires `PENNYLANE_RUTHERFORD_TOKEN` et `PENNYLANE_RUTHERFORD_COMPANY_ID`, ou `PENNYLANE_VEORIA_TOKEN` et `PENNYLANE_VEORIA_COMPANY_ID`. Conserver les jetons comme secrets et redéployer. Chaque import vérifie le dossier avec `GET /me` avant la pagination de `GET /products`. Deux sociétés ne peuvent pas utiliser la même clé ou le même identifiant. Le changement de dossier, une baisse du catalogue supérieure à 10 % ou une réponse partielle bloquent le remplacement. Contrôler alors le dossier et les droits. Sans configuration valide, l’interface masque le catalogue concerné. Le premier relevé apparaît après une exécution réussie et le rechargement du CRM.

Le prix HT et la devise viennent de Pennylane. L’identifiant d’un produit reste propre à sa société. Aucun rapprochement automatique avec les codes ou les libellés de Pipedrive. Le nombre de lignes produit des affaires reste issu de Pipedrive.

## Vérification

Utiliser Node 24, npm et PostgreSQL 17. Lancer `npm ci`, `npm run test:crm`, `npm run test:reseller-activity`, `npm run test:console-email` et `npm run build`. Le script de précompilation produit la feuille de style, la police et le JavaScript sans données commerciales. Vérifier que les trois ressources répondent sous `/internal-crm/`, que le navigateur anonyme est redirigé vers la connexion, que la route de données refuse les requêtes sans session et que les autres domaines refusent le CRM.
