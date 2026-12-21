# Gérer les accès de l’équipe

## Accéder au CRM

[Entrée commune](https://rutherford.fr/account/crm) pour l’équipe et l’administrateur. Le compte administrateur vérifié est redirigé vers son espace complet. Les collaborateurs retrouvent la même navigation, la vue d’ensemble, le pipeline, les fiches et les outils correspondant aux droits accordés. Le changement de société efface les dossiers ouverts et la recherche précédente. Les contacts sans société attribuée restent exclus.

Pour connecter ChatGPT, ouvrir [Rutherford CRM · Équipe](https://chatgpt.com/plugins/plugin_asdk_app_6b28d8a848c481919c469ff45440202b?account_id=7b015a3f-c140-477b-b563-82cc7e263656) dans l’espace professionnel. Installer le plugin si nécessaire, connecter son propre compte et vérifier les droits avant de cliquer sur **Autoriser ChatGPT**. La page **Mes accès ChatGPT** permet de vérifier les connexions et de les fermer.

## Ma journée et Vue d’ensemble

Le droit **Suivi commercial** active [Ma journée](https://rutherford.fr/account/crm#day) pour chaque société autorisée. Les suggestions commerciales et réseau utilisent les mêmes règles que dans l’administration. Une Console Validation ou une référence de commande ne contribue aux suggestions qu’avec le droit correspondant. Les actions de campagne, les notes et les brouillons de relance restent réservés à l’administration.

**Demain**, **Terminer** et **Rouvrir** classent uniquement les actions de la personne connectée. Le report expire le lendemain, à l’heure de Paris. Une mise à jour de la date, de l’étape ou du statut de l’affaire réinitialise son classement. Dans l’aperçu administrateur, ces boutons restent désactivés.

**Vue d’ensemble** compare les chiffres depuis le début de l’année jusqu’à la date de synchronisation avec la même période de l’année précédente. Pour une année passée, la comparaison porte sur les deux années entières. Le taux de gain correspond aux affaires gagnées divisées par les affaires gagnées et perdues selon leur date de clôture. L’équipe voit le nombre d’affaires encore ouvertes parmi celles créées sur la période et un graphique des gains en nombre d’affaires. Les montants restent réservés à l’administration.

**Comptes communs** exige le droit **Suivi commercial** dans les deux sociétés. Le rapprochement se fait par identifiant d’organisation. Les dossiers affichés restent ceux de la société choisie. Le bloc **Activité technique** suit le droit **Technique** sur Rutherford.

## Vérifier la vue d’un collaborateur

Dans [Utilisateurs et droits](https://rutherford.fr/admin/crm#permissions), sélectionne la personne puis **Voir en tant que**. Le bouton apparaît pour les comptes actifs avec double authentification et au moins un module autorisé. Si tu as des modifications en attente, enregistre-les ou annule-les avant d’ouvrir l’aperçu.

Le bandeau indique le compte consulté. Parcours les dossiers, les recherches et les sociétés autorisées. Les commandes de création et les connexions personnelles restent désactivées. **Retour à l’administration** rouvre la fiche du collaborateur.

L’aperçu utilise ta session administrateur. Les consultations figurent dans **Journal** à ton nom. Le serveur vérifie les droits enregistrés à chaque lecture. Si les permissions changent, l’aperçu se ferme au prochain contrôle, également effectué au retour dans l’onglet et toutes les 45 secondes quand il est visible.

## Donner ou retirer un accès

Dans [Utilisateurs et droits](https://rutherford.fr/admin/crm#permissions), l’administrateur unique commun à Rutherford et VEORIA choisit un compte individuel de l’équipe. L’inscription sur le site ne donne aucun droit au CRM. Le compte doit avoir une adresse interne confirmée et utiliser la double authentification. Le changement de l’adresse liée aux droits suspend l’accès. Retirer les anciens droits avant de valider la nouvelle identité.

1. Choisir les modules pour chaque société. Les profils proposés servent de points de départ. Le compte administrateur ne figure pas parmi les comptes modifiables.
2. Activer **ChatGPT** uniquement pour les sociétés concernées. L’application équipe dispose alors des mêmes modules que [l’espace collaborateur](https://rutherford.fr/account/crm) pour ces sociétés.
3. Vérifier le récapitulatif puis enregistrer. L’enregistrement ferme les connexions ChatGPT de ce collaborateur. Aucun message n’est envoyé.
4. Consulter le journal pour vérifier les actions. **Déconnecter ChatGPT** ferme les connexions actuelles. Désactiver la case ChatGPT et enregistrer pour empêcher une reconnexion. Révoquer les droits pour bloquer aussi l’accès web.

Le serveur contrôle chaque requête. La page équipe revalide les droits au retour au premier plan et toutes les 45 secondes. Une révocation ne retire pas les réponses déjà reçues dans des conversations.

| Module | Données visibles ou action |
| --- | --- |
| Suivi commercial | Organisation, pays, référence, étape, statut, dates de création et de mise à jour |
| Contacts | Nom, organisation, fonction, pays et type de relation |
| Commandes | Affaires gagnées et références disponibles |
| Technique, Rutherford | Console Validations, schémas des presses documentées et support |
| Calendrier marketing | Titres, langues, réseaux, dates et statuts |
| Création de brouillons | Ajout d’un texte à valider dans le studio marketing, avec le droit calendrier |

Ces modules n’ouvrent aucun outil d’administration, d’export, de modification des ventes ou d’envoi. Les champs de coordonnées, les montants et les archives comptables sont exclus. Éviter les renseignements confidentiels dans les champs libres tels que les titres.

## Publier dans ChatGPT Business

L’administrateur ou propriétaire de l’espace professionnel suit le [guide OpenAI pour les serveurs MCP privés](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). Utiliser une authentification OAuth **individuelle**. Aucun compte de service partagé.

1. Sur le web, créer une application privée **CRM équipe** dans l’espace de travail voulu avec l’adresse `https://rutherford.fr/mcp/team`. Réserver `/mcp` à l’usage personnel de l’administrateur.
2. Autoriser son propre compte pour scanner les outils. L’administrateur CRM peut vérifier le connecteur équipe en lecture seule. Contrôler que seuls `my_access`, `search_crm` et `create_marketing_draft` apparaissent. Conserver la confirmation des actions d’écriture.
3. Publier dans l’espace de travail. Chaque collaborateur connecte son propre compte et vérifie les sociétés et modules sur l’écran de consentement. Tester avec « Quels sont mes droits dans le CRM ? ».
4. Une connexion expire après huit heures au maximum. Le collaborateur peut fermer ses connexions depuis [Mes accès ChatGPT](https://rutherford.fr/account/crm/chatgpt).

La publication dans un espace ChatGPT et l’attribution de droits dans le CRM sont indépendantes. OAuth vérifie le client ChatGPT et le compte Rutherford. Le serveur ne reçoit pas d’attestation identifiant l’espace ChatGPT de l’utilisateur. Le connecteur ne doit être utilisé que dans le cadre professionnel autorisé.

## Exploitation

Appliquer les migrations `20261221001000_crm_team.sql`, `20261221002000_crm_team_tools.sql` et `20261221010000_crm_workspace.sql` dans cet ordre. Aucune habilitation initiale. Les droits, sessions et jetons d’équipe sont stockés séparément des habilitations et jetons de l’administrateur. Une seule identité doit détenir les deux habilitations admin. Le serveur vérifie la session, l’identité et les droits en base avant chaque opération. La variable existante `RUTHERFORD_MCP_ENABLED` pilote les deux connecteurs en production.

Exécuter `npm run test:crm`, `npm run test:admin-mcp` et `npm run build`. Les tests SQL et OAuth utilisent PostgreSQL local temporaire et des identités fictives. Pour suspendre l’équipe sans toucher à l’administrateur, révoquer les droits des collaborateurs dans l’interface avant un éventuel retour à la version précédente.
