# CRM interne

Pour donner un accès limité à un collaborateur, voir [Gestion de l’équipe et connexion à ChatGPT](crm-team.md).

Le CRM s’ouvre sur le domaine de production de Rutherford, au chemin `/admin/crm`. Une URL est accessible depuis Internet. L’utilisateur doit avoir une session Supabase AAL2 active, une adresse interne confirmée, un profil d’équipe administrateur et une habilitation nominative par entreprise. Le domaine de messagerie ne confère aucun droit à lui seul.

Les autorisations sont dans `rutherford_crm.access`, hors des schémas de l’API publique. Une ligne associe un UUID Supabase, une adresse confirmée en minuscules et un code d’entreprise. R désigne Rutherford et V désigne VEORIA. Les deux autorisations sont nécessaires pour croiser les historiques. Le lien repose exclusivement sur l’identifiant d’organisation Pipedrive. L’organisation peut être un intermédiaire.

## Exploitation

- Appliquer la migration SQL avant la publication du site. La fonction de session est utilisée dans tout le back-office. Les données commerciales et les habilitations nominatives se chargent séparément en transaction dans l’environnement privé. Aucun export client ne doit être ajouté au dépôt.
- Les montants, les étapes et les coordonnées se modifient dans Pipedrive. Dans le CRM, ouvrir **Actualiser**, puis **Actualiser depuis Pipedrive** pour relire les pipelines autorisés. Le relevé est partagé par les administrateurs de chaque entreprise. En production, Vercel lance aussi la mise à jour toutes les 30 minutes. Le serveur lit l’API v2 avec le jeton existant, vérifie les pipelines et remplace les relevés ensemble. Une lecture incomplète, une modification concurrente ou une baisse supérieure à 10 % du nombre d’affaires bloque le remplacement. Vérifier les autorisations du jeton, les identifiants de pipeline et le nom des champs avant de réessayer.
- Les activités techniques viennent de l’historique revendeur et des validations du site. Elles sont reliées aux affaires Rutherford par référence. L’import de photos est séparé. Aucun contenu de note, de message ni de pièce jointe Pipedrive ne figure dans les relevés.
- Pour révoquer une entreprise, supprimer dans la console SQL de confiance la ligne correspondant à l’utilisateur et à l’entreprise. En cas d’incident, révoquer aussi les sessions Supabase. L’accès est contrôlé à chaque appel et la page revalide les droits au retour au premier plan et toutes les 90 secondes. Les consultations et actualisations sont consignées dans le journal admin.
- Pour un retour arrière du site, restaurer le déploiement Vercel précédent et conserver la migration tant que le nouveau code est susceptible de tourner. Retirer les habilitations pour suspendre immédiatement les nouveaux accès CRM.

## Circuits de vente

Ouvrir `/admin/crm#networks`, choisir Rutherford ou VEORIA, ouvrir une affaire puis **Gérer les rôles**. Associer une ou plusieurs organisations ou personnes du répertoire de cette société. Retirer un rôle puis enregistrer corrige le rattachement sans modifier la source. Une fiche peut intervenir différemment dans plusieurs affaires. En cas de conflit entre deux onglets, recharger et vérifier les rôles avant de reprendre.

- Le **client direct** est un client final qui achète sans distributeur ni revendeur. Un apporteur d’affaires est possible avec ou sans intermédiaire. Ne pas déduire une vente directe d’un circuit incomplet. Choisir **Client final** si le mode d’achat est inconnu.
- Les compteurs indiquent chacun le nombre d’affaires distinctes ayant le rôle correspondant. Une même affaire peut figurer dans plusieurs compteurs. L’année est celle de création. **Sans rôle confirmé** repère les dossiers à reprendre.
- Dans **Contacts** et **Campagnes**, choisir le rôle dans l’affaire, puis éventuellement son numéro ou le partenaire confirmé. Pour trouver les utilisateurs finaux desservis par un distributeur, choisir **Client final (direct inclus)** et ce distributeur comme partenaire. Les deux critères doivent être satisfaits sur la même affaire. Le rôle Pipedrive et les champs issus de la synchronisation sont des critères distincts.
- L’affectation d’une organisation inclut les contacts de cette organisation dans la société sélectionnée. L’affectation d’une personne est individuelle. Le ciblage final écarte les adresses X-Rite, celles signalées comme partagées avec un partenaire, et les contacts ou adresses du distributeur ou revendeur sur cette affaire. Les autorisations d’e-mail et le dédoublonnage restent appliqués. Un changement de rôles entre l’aperçu et la préparation impose de revoir l’audience concernée. Aucune action n’envoie de message.
- La migration `20261220013500_crm_deal_roles.sql` précède la publication de la route `/admin/crm/parties`. Les confirmations sont séparées des imports dans `rutherford_crm.deal_networks` et `rutherford_crm.deal_parties`, avec une révision par couple société et affaire. Aucun historique n’est automatiquement confirmé. Les fiches qui disparaissent du répertoire sont à vérifier et ne servent plus au ciblage. Une affaire sortie du périmètre n’est plus consultable.

## Synchronisation

La route `/api/cron/crm-sync` vérifie le secret de planification de production avant tout accès au serveur. Déployer d’abord la migration `20261219230000_crm_sync.sql`. Les tâches planifiées utilisent le rôle technique sans ouvrir de session administrateur. Elles obtiennent uniquement les horodatages et volumes existants. Un verrou de trois minutes limite les doublons. Une panne conserve le dernier relevé complet et le prochain passage retente la lecture. Contrôler `rutherford_crm.jobs` (dernier début, dernier succès, dernier échec), les deux dates `rutherford_crm.snapshots.as_of` et les erreurs Vercel. Pour suspendre la tâche, désactiver son horaire sur le projet ou retirer cette entrée de `vercel.json` et redéployer. Garder les autres tâches et leur secret.

### Catalogue

Configurer seulement en production, pour chaque société qui dispose de son propre dossier Pennylane, un jeton de société limité à `products:readonly` et `customer_invoices:readonly` et l’identifiant numérique de la société. Utiliser les paires `PENNYLANE_RUTHERFORD_TOKEN` et `PENNYLANE_RUTHERFORD_COMPANY_ID`, ou `PENNYLANE_VEORIA_TOKEN` et `PENNYLANE_VEORIA_COMPANY_ID`. Conserver les jetons comme secrets et redéployer. Chaque import vérifie le dossier avec `GET /me` avant de lire les factures clients et de demander uniquement les produits utilisés. Deux sociétés ne peuvent pas utiliser la même clé ou le même identifiant. Le changement de dossier, une baisse du catalogue supérieure à 10 % ou une réponse partielle bloquent le remplacement. Contrôler alors le dossier et les droits. Sans configuration valide, l’interface masque le catalogue concerné. Le premier relevé apparaît après une exécution réussie et le rechargement du CRM.

Le catalogue d’une société ne retient que les identifiants de produits présents sur au moins une facture client finalisée de son propre dossier, sur tout l’historique disponible. Le règlement n’est pas requis. Les devis, brouillons, avoirs, factures annulées et lignes de texte libre ne suffisent pas. Une ligne sans lien produit reste sans correspondance, même si sa référence ou son libellé coïncide. Seuls les identifiants servent au filtrage en mémoire. Les factures et leurs lignes ne sont ni stockées ni affichées. Le serveur redemande les lignes paginées si leur inclusion est absente ou tronquée. En cas d’échec de lecture, il conserve le dernier relevé complet de cette société.

Le prix HT et la devise viennent de Pennylane. L’identifiant d’un produit reste propre à sa société. Aucun rapprochement automatique avec les codes ou les libellés de Pipedrive. Le nombre de lignes produit des affaires reste issu de Pipedrive.

### Contacts et ciblage

La tâche indépendante `/api/cron/crm-contacts` fonctionne toutes les 30 minutes. Installer dans l’ordre les migrations `20261220001500_crm_contacts.sql`, `20261220002500_crm_contact_batches.sql` et `20261220003500_crm_contact_refresh.sql` avant son activation. Les lots de 300 fiches restent privés jusqu’à validation de l’ensemble. Le traitement conserve les lignes inchangées et retire uniquement les rattachements absents du relevé validé. Le traitement lit les personnes, les organisations, leurs champs et les rattachements aux affaires. Le remplacement de la liste complète est atomique. Une baisse supérieure à 10 % du nombre total de personnes bloque l’import. Vérifier `rutherford_crm.jobs` pour la source `contacts`. Le bouton de mise à jour des affaires ne force pas cette tâche.

Une étiquette ou un produit explicitement associé à Rutherford ou VEORIA sur une personne et ses affaires directes déterminent son rattachement. En l’absence de ces indices, seule une organisation liée à une unique société permet de conclure. Les personnes sans correspondance claire sont accessibles dans **Toutes les entreprises → Contacts → À attribuer** aux seuls administrateurs habilités aux deux entreprises. Les contacts liés à un autre pipeline sans lien individuel avec les deux sociétés sont exclus. Un compte commun ne partage pas automatiquement toutes ses personnes.

Le profil distingue les partenaires (revendeur, distributeur, OEM), les clients (affaire gagnée dans la société ou étiquette Customer sans ambiguïté), les prospects (affaire ou étiquette de prospection) et les autres contacts à qualifier. Les champs Produits indiquent des centres d’intérêt. La langue reprend le segment de campagne lorsqu’il existe. La recherche et les filtres restent dans le corps d’une requête privée POST. Les réponses se limitent à 30 fiches par page. Aucun contenu de note, historique de correspondance ni adresse secondaire n’est importé.

L’audience potentielle retient les adresses principales valides et abonnées dans Pipedrive. Elle écarte les adresses signalées, les statuts contradictoires, les doublons et les fiches sans société. Les compteurs de clients, prospects et abonnés portent sur toute la sélection avant ce filtrage. Après 75 minutes sans synchronisation, le répertoire reste consultable et l’audience est suspendue. L’accord applicable à chaque marque et les exclusions doivent être vérifiés au moment de la campagne dans Pipedrive. Le CRM ne modifie aucun abonnement et n’envoie aucun e-mail.

### Circuit commercial

Installer la migration `20261220004500_crm_distribution_channels.sql` avant la nouvelle version du site. La tâche des contacts publie les rattachements des organisations ayant des affaires dans chaque société, même sans personne connue. Le circuit décrit le rattachement actuel de l’organisation dans Pipedrive. Il ne prouve pas qui a commandé une machine précise ni qui a déposé sa Console Validation.

Dans **Contacts**, choisir un distributeur puis un revendeur, et activer **Clients finaux**. Depuis la fiche d’un intermédiaire, **Voir les clients finaux** applique le même filtre. **Audience e-mail** limite le résultat aux abonnés retenus. Les fiches désabonnées ou sans adresse exploitable restent consultables dans **Tous**. Le bouton de copie est réservé aux contacts finaux retenus dans l’audience.

Le champ Pipedrive Distributor contient un identifiant d’organisation. Le rôle de chaque organisation liée détermine si elle est revendeur ou distributeur. X-Rite est regroupé sous un seul nom avec son entité locale. Une organisation finale doit avoir une affaire gagnée pour la société ou une étiquette Customer sans ambiguïté. Les partenaires, les adresses X-Rite et les e-mails également utilisés par un intermédiaire ne sont jamais proposés comme contacts finaux. Les liens non qualifiés ou contradictoires restent à vérifier. Les rattachements des comptes communs ne sont pas propagés automatiquement entre sociétés.

Pour Rutherford, la règle Afrique du Sud complète les liens manquants avec Digital View lorsqu’il existe une seule organisation revendeur de ce nom. Un lien explicite vers un autre revendeur entraîne une vérification. Corriger les liens et étiquettes dans Pipedrive, puis attendre la synchronisation.

### Campagnes

Installer `20261220011500_crm_campaigns.sql` avec les droits privés avant de déployer le site. Cette version ne dispose d’aucun service d’envoi. Les invitations, messages, e-mails et appels sont effectués manuellement. Le rapprochement des réponses Outlook est facultatif et nécessite une connexion individuelle. Un clic sur « Réponse reçue » arrête les tâches de cette personne dans cette campagne. « Arrêter ce suivi » interrompt aussi la séquence pour cette personne. Aucun de ces clics ne modifie les abonnements de Pipedrive. Répercuter dans Pipedrive les demandes de désabonnement.

Ouvrir **Campagnes** pour choisir un modèle ou partir de **Contacts → Préparer une campagne**. Les filtres s’appliquent à toutes les pages. Chaque campagne correspond à une seule société. L’aperçu indique le nombre d’abonnés retenus après dédoublonnage et les profils LinkedIn disponibles. Les brouillons et les tâches sont privés. Seuls les abonnés ayant une adresse e-mail éligible entrent dans cette première version, quel que soit le canal. Vérifier l’accord applicable au canal et à la société avant chaque prise de contact. L’abonnement à la newsletter ne prouve pas l’accord pour LinkedIn.

Le prénom provient du champ Pipedrive first_name. Le lien LinkedIn provient d’un profil individuel enregistré dans la fiche personne. Les URL en dehors du domaine attendu, ambiguës ou partagées entre plusieurs personnes sont écartées. Une campagne LinkedIn suggère le filtre « Avec profil ». Les profils ne sont ni visités ni enrichis automatiquement.

Après avoir enregistré un brouillon, relire la sélection puis créer les tâches pour figer la séquence et les identifiants. Le suivi refuse une sélection périmée ou modifiée. Les changements de coordonnées ou de rattachement, les exclusions et les synchronisations datant de plus de 75 minutes bloquent la réalisation des tâches concernées. Pour LinkedIn, relire et valider le texte de chaque invitation ou message. Pour un message, confirmer aussi la mise en relation. Copier le texte validé, ouvrir le profil et effectuer l’envoi dans LinkedIn. La confirmation manuelle fait démarrer le délai de l’étape suivante. Une étape peut être passée. Les compteurs reposent sur les actions déclarées et ne mesurent ni la délivrabilité ni les ouvertures.

## Vérifier les circuits Rutherford

Dans **Circuits de vente → À valider**, filtrer les propositions par année, décision ou commande partagée. Ouvrir une affaire et choisir **Vérifier et corriger**. Vérifier les sources, les réserves et chaque rôle. Associer une organisation ou une personne du répertoire quand son identité est certaine. Un nom seul reste hors du ciblage des campagnes. **Valider les rôles** enregistre uniquement la sélection affichée pour cette affaire. L'approbation ne confirme aucune facture et ne modifie ni Pipedrive ni les autres affaires du même bon. Écarter ou rouvrir une proposition conserve les rôles déjà enregistrés. Pour retirer une association existante, corriger la sélection et la valider.

**Historique** sépare factures, avoirs, annulations, affaires gagnées et décisions par année. Les décomptes de pièces et d’affaires gagnées correspondent à l’extrait d’origine. La liste des décisions évolue au fil de la revue. Les totaux de sources différentes peuvent se recouper. Une affaire est classée à sa date de gain ou à défaut à sa création. Les archives sans affaire rapprochée restent en local.

Avec les deux habilitations, **Ouvrir le bilan local** permet de consulter le CA HT par exercice et son cumul. Le fichier JSON privé contient uniquement le format `rutherford-revenue-1`, la date ISO `asOf` et les exercices `exercises` depuis 2008, un objet par année avec `year` et `net` en centimes. Aucun montant ne transite par l’API. Fermer le fichier ou quitter la vue pour effacer son affichage.

Appliquer `20261220173500_crm_circuit_review.sql` après les migrations des rôles et avant la publication de la route `/admin/crm/reviews`. Le lot de propositions est chargé séparément sur la base de l’identifiant d’affaire et de son organisation. Ne versionner aucun extrait réel. L’import ne décide aucun rôle. La décision contrôle la version de la proposition et la révision des rôles dans une seule transaction. Les accès passent par le contrôle administrateur et la portée Rutherford. Le journal conserve la référence, la décision et la version.

## Archives Cogilog de PLF DAVID

L’accès **Commercial → Archives** ou `/admin/crm#archives` exige les deux habilitations R et V. Choisir le fichier JSON sur le Mac. Le CRM lit le fichier dans l’onglet sans transmettre son nom, son contenu ni la recherche. Les contrôles de session habituels continuent. **Fermer le fichier**, quitter la vue ou changer d’entreprise retire les données de l’écran et libère les références au fichier. Le CRM interrompt aussi toute lecture en cours à la fermeture de la page ou dès qu’il constate la perte des droits. Le fichier d’origine reste sur le Mac.

Dans **Gestion**, rechercher le numéro à six chiffres, la référence préfixée par FA ou AV, ou un bon de commande. Les variantes des PDF sont regroupées par référence. Un tiret indique qu’aucun numéro de commande ne figure dans l’index pour cette pièce. L’historique disponible de 2018 à 2023 peut être incomplet.

Dans **Comptabilité**, choisir une année pour afficher les cumuls de chaque journal hors paie. Les montants correspondent aux mouvements comptables. En 2021, le journal des ventes s’arrête le 26 octobre et la banque le 29 octobre. Aucun export comptable n’est disponible pour 2023.

L’index local accepte le format `plf-cogilog-1` pour `PLF DAVID` en UTF-8 jusqu’à 2 Mo. La liste `sales` contient uniquement `ref`, `year`, `type`, `orders` et `ids`. La liste `journals` contient uniquement `year`, `code`, `count`, `debit` et `credit` pour AC, AN, B1, OD, ODSOGEC ou VE de 2018 à 2022. Ne placer ni index ni pièces d’origine dans le dépôt. Le test `node scripts/check-archives.mjs` utilise exclusivement des cas fictifs.

## Vérification

Utiliser Node 24, npm et PostgreSQL 17. Lancer `npm ci`, `npm run test:crm`, `npm run test:reseller-activity`, `npm run test:console-email` et `npm run build`. Le script de précompilation produit la feuille de style, la police et le JavaScript sans données commerciales. Vérifier que les trois ressources répondent sous `/internal-crm/`, que le navigateur anonyme est redirigé vers la connexion, que la route de données refuse les requêtes sans session et que les autres domaines refusent le CRM.

### Commandes et facturation

Une commande peut couvrir plusieurs affaires, dont certaines peuvent être remplacées avant facturation. La fiche rapproche les numéros Pipedrive non vides de la même société, sans tenir compte de la casse ni des espaces extérieurs. Le statut de chaque affaire reste indépendant.

Appliquer `20261220110500_crm_order_notes.sql` avant la mise en ligne. Les notes de vérification sont privées et conservées séparément des imports. Pour chaque pièce, relever l’émetteur, le numéro et la date de facture, le bon et les ID réellement présents. Identifier séparément les ID remplacés à partir d’un justificatif. La date de vérification indique quand la pièce a été contrôlée. La synchronisation ne crée aucune note, ne modifie aucun statut et ne présume aucun paiement.

La consultation par l’administrateur habilité exige une session avec second facteur et au moins un ID de la note dans le relevé de la société. Les notes restent absentes des outils MCP, des bilans exportés et des ressources publiques.

### Analyse des ventes

Appliquer la migration `20261220185500_crm_sales_history.sql` et charger séparément la projection commerciale Rutherford par transaction privilégiée, après validation avec `salesReport`. Ne pas versionner le chargement, les montants, les archives ou les exports. La synchronisation Pipedrive ne remplace jamais ce relevé.

Sur `/admin/crm#sales`, les montants HT en centimes et les quantités nettes sont lus automatiquement. La route POST exige une session administrateur avec second facteur, les deux habilitations et un seul titulaire dans la table des accès. La fonction journalise la lecture sans données commerciales. Le relevé ne figure ni dans les ressources statiques, ni dans les outils MCP, ni dans les vues partenaires.

Le cumul par exercice comprend un solde non attribué pour les écarts entre le total annuel et les pièces ventilées. Une quantité inconnue est exclue du décompte, son montant reste disponible. Les regroupements par pays et par revendeur sont deux lectures des mêmes pièces. Les corrections des circuits sont prises en compte à la lecture. Le champ facultatif `aliases` de la projection privée associe une raison sociale exacte à un nom déjà présent dans le classement, avant de comparer les décisions. Une pièce commune à plusieurs affaires reste indivisible et sa réattribution nécessite des décisions concordantes. Contrôler la date du relevé avant toute comparaison avec le fichier local facultatif.

### Fiches revendeurs

Le menu **Revendeurs** ouvre `#resellers`. Le lien `#revendeur-<id>` utilise l’identifiant d’organisation Pipedrive, ou une clé historique préfixée par `h-` pour un partenaire sans organisation confirmée. Seul l’administrateur du relevé de ventes peut consulter les fiches. Aucun nouveau droit n’est attribué dans le portail.

Le serveur vérifie les comptes revendeurs indiqués dans la projection privée `profileSources` et leurs identifiants Pipedrive lorsqu’ils sont renseignés. Les clés des événements et les identifiants internes des comptes restent sur le serveur. Les événements exclus sont ignorés. Toute attribution explicite du portail prime sur les rapprochements proposés dans `matches` (anciennement `candidates` pour les affaires). Une décision commerciale peut déplacer ou écarter une proposition. Décocher **Inclure les propositions** retire les dossiers et ventes encore provisoires. Ces rapprochements, en partie issus des factures, peuvent surreprésenter les affaires gagnées.

Les dates `from` et `asOf` bornent les dépôts de Console Validation, les gains et les ouvertures de ticket. Chaque validation compte au titre de son année de dépôt, tous statuts confondus. Elle est transformée si la même affaire a un gain daté entre le dépôt et la fin du relevé avec un numéro de commande. Deux validations partageant un bon peuvent donc être transformées. Le cumul divise le nombre de validations transformées par le nombre de validations rattachées. Un tiret indique l’absence de données. Le détail signale les écarts avec les références de facturation connues. Aucun contenu de ticket ni champ de contact n’est chargé.

Le nombre de bons facturés utilise les références attestées de `orders`, après avoirs, par revendeur, exercice, émetteur et référence. Un `orderHint` provenant du nom de fichier reste informatif. Les pièces sans numéro contribuent aux montants et quantités. Tester les calculs avec `node --import tsx scripts/check-reseller-profile.mjs`.

### Rattachement de contact contesté

La table privée `rutherford_crm.contact_org_exclusions` permet d’écarter un lien précis entre société, personne et organisation source. La synchronisation garde les coordonnées et le statut marketing, retire les informations héritées de l’organisation et exclut le contact des campagnes en attendant vérification. Un nouvel employeur renseigné dans Pipedrive est accepté. Le retrait de la règle permet de rétablir l’ancien lien à la synchronisation suivante. Le test `scripts/check-contact-org-exclusions.sql` couvre les deux scénarios.

### Distribution X-Rite

Dans **Analyse des ventes**, le bouton **X-Rite** isole les systèmes nets facturés aux entités du groupe et les circuits supplémentaires validés pour toutes les affaires de la ligne. Le champ facultatif `xrite` de la projection vaut `Facturé` pour une pièce adressée à X-Rite ou `Proposition` pour un rapprochement commercial à confirmer. Un rapprochement rejeté est retiré. La marque du produit et l’auteur de la Console Validation ne suffisent pas. Une ligne facturée à X-Rite reste unique, y compris si plusieurs affaires et un revendeur lui sont associés. Les références du portail et les coordonnées ne figurent pas dans ce champ.

### Réseaux sociaux des organisations

La synchronisation des affaires récupère les liens professionnels des organisations présentes dans chaque périmètre. La fiche affiche les profils renseignés dans Pipedrive pour LinkedIn, Instagram et TikTok. Les liens X, YouTube et Facebook sont repris uniquement dans le premier paragraphe daté d’une revue commerciale du champ « Qualification et sources ». Les anciennes recherches et le texte de la revue restent dans Pipedrive. En cas de liens contradictoires pour une plateforme, aucun lien n’est proposé. Un compte peut être celui du groupe. Les liens s’ouvrent à la demande dans un nouvel onglet. Aucun message, invitation ou abonnement ne résulte de cette synchronisation.

### Academy et suivi des réponses Microsoft 365 pour Rutherford

Les pages [Academy équipe](https://rutherford.fr/account/crm#academy) et [Academy admin](https://rutherford.fr/admin/crm#academy) proposent une simulation des trois modèles de campagne, un pas à pas et un guide du connecteur ChatGPT Équipe. Les exemples sont fictifs. L’exercice ne lance aucune campagne. Le lien **Guide de prospection** est aussi disponible depuis **Ma journée**. Voir [le fonctionnement des parcours et les limites du connecteur](crm-team.md#academy-et-prospection).

La connexion Microsoft est réservée à **Rutherford**. VEORIA conserve un suivi manuel dans sa propre messagerie en attendant Google Workspace. La vue regroupée ne propose aucune connexion. La séparation est imposée dans le navigateur, par le serveur et en base, y compris si un même utilisateur ou un même client existe dans les deux sociétés.

#### Configuration Microsoft Entra

1. Installer, après la migration des idées, `20261221015000_crm_mailboxes.sql` puis `20261221020000_crm_mail_rutherford.sql`. Tester avec `npm run test:crm`. Les tests utilisent une base éphémère et des messages simulés.
2. Enregistrer une application web mono-organisation dédiée au CRM dans [Microsoft Entra](https://entra.microsoft.com/), avec l’URI de redirection Web exacte `https://rutherford.fr/account/crm/microsoft/callback`. Utiliser le répertoire des comptes professionnels du CRM. Conserver séparément l’application des notifications du site.
3. Déclarer les permissions **déléguées** Microsoft Graph `User.Read`, `Mail.ReadBasic` et `offline_access`. Le parcours individuel impose le flux [code avec PKCE](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow). Ne pas activer les autorisations d’application, les flux implicites, l’envoi ou la lecture intégrale des courriels.
4. Créer une [identité fédérée de production](https://vercel.com/docs/oidc/azure) avec un sujet explicite. L’émetteur est `https://oidc.vercel.com/veoria`, le sujet `owner:veoria:project:rutherford-fr:environment:production` et l’audience `api://AzureADTokenExchange`. Le segment `veoria` identifie l’équipe d’hébergement du site Rutherford. Ne pas ajouter les environnements de développement ou de prévisualisation. Dans Vercel, renseigner en production uniquement les identifiants `CRM_M365_CLIENT_ID` et `CRM_M365_TENANT_ID` de cette application. Le serveur utilise une assertion éphémère. Créer une seule fois la clé sensible `CRM_M365_KEY` à partir de 32 octets aléatoires encodés en hexadécimal. Un changement de clé rend les jetons existants illisibles. Ne rien écrire dans les logs, le dépôt, le chat ou le code client.
5. Redéployer la production et contrôler la tâche `/api/cron/crm-mail-replies` protégée par `CRON_SECRET`. Sans configuration complète, les boutons de connexion sont indisponibles et la tâche ne contacte pas Microsoft.
6. Dans **Ma journée → Mes actions**, choisir **Rutherford** et associer son propre compte. L’adresse principale Microsoft doit correspondre à l’adresse CRM. Un profil avec Suivi commercial seul associe son identité avec `User.Read`, sans jeton persistant. Les droits Suivi commercial et Contacts permettent à l’utilisateur d’autoriser le suivi des réponses. Le changement de ce périmètre nécessite une nouvelle connexion. L’aperçu administrateur et ChatGPT ne donnent jamais accès à la connexion d’un tiers.

#### Contrôle opérationnel

Tester avec une adresse interne volontaire. Connecter la boîte avant l’envoi, puis envoyer un e-mail d’une séquence avec une étape restante. Conserver l’objet, le même expéditeur, un seul destinataire, aucune copie et confirmer l’envoi dans le CRM sous deux heures. Répondre directement dans le même fil depuis le destinataire. Vérifier la disparition de l’action suivante et le statut de réponse sur la campagne. Une réponse LinkedIn, une absence ou un envoi ambigu ne doit pas clore le suivi. Contrôler aussi le retrait du consentement avec **Gérer → Déconnecter ma boîte**.

Toutes les dix minutes, la tâche vérifie jusqu’à six couples utilisateur et société, chacun avec au plus vingt étapes déjà confirmées. La rotation reprend les lots suivants aux passages ultérieurs. Le CRM vérifie l’expéditeur, le destinataire, l’objet exact et l’heure du message envoyé. Il contrôle ensuite le fil, la date et la référence du message dans les en-têtes de la réponse. Il ne conserve ni les messages ni les en-têtes. Une réponse reconnue annule les étapes restantes de cette personne dans ce parcours, même si le responsable suivant est différent. Le journal garde la source de l’arrêt. Une conversation déplacée, un alias, un filtre de messagerie, un objet modifié, un nouvel e-mail ou une indisponibilité de Microsoft peuvent empêcher la détection. Vérifier les échanges avant de relancer et utiliser **Réponse reçue** si besoin.

La déconnexion efface la liaison et le jeton chiffré du CRM pour la société concernée. Les permissions éventuellement accordées dans Microsoft se gèrent aussi auprès de Microsoft. Les envois restent manuels. Les newsletters et les désabonnements exigent un circuit de diffusion distinct.
