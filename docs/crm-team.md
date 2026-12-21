# Gérer les accès de l’équipe

## Donner ou retirer un accès

Dans [Utilisateurs et droits](https://rutherford.fr/admin/crm#permissions), l’administrateur unique commun à Rutherford et VEORIA choisit un compte individuel de l’équipe. L’inscription sur le site ne donne aucun droit au CRM. Le compte doit avoir une adresse interne confirmée et utiliser la double authentification. Le changement de l’adresse liée aux droits suspend l’accès. Retirer les anciens droits avant de valider la nouvelle identité.

1. Choisir les modules pour chaque société. Les profils proposés servent de points de départ. Le compte administrateur ne figure pas parmi les comptes modifiables.
2. Activer **ChatGPT** uniquement pour les sociétés concernées. L’application équipe dispose alors des mêmes modules que [l’espace collaborateur](https://rutherford.fr/account/crm) pour ces sociétés.
3. Vérifier le récapitulatif puis enregistrer. L’enregistrement ferme les connexions ChatGPT de ce collaborateur. Aucun message n’est envoyé.
4. Consulter le journal pour vérifier les actions. **Déconnecter ChatGPT** ferme les connexions actuelles. Désactiver la case ChatGPT et enregistrer pour empêcher une reconnexion. Révoquer les droits pour bloquer aussi l’accès web.

Le serveur contrôle chaque requête. La page équipe revalide les droits au retour au premier plan et toutes les 45 secondes. Une révocation ne retire pas les réponses déjà reçues dans des conversations.

| Module | Données visibles ou action |
| --- | --- |
| Suivi commercial | Organisation, pays, référence, étape, statut et date de mise à jour |
| Contacts | Nom, organisation, fonction, pays et type de relation |
| Commandes | Affaires gagnées et références disponibles |
| Technique, Rutherford | Console Validations et support |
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

Appliquer les migrations `20261221001000_crm_team.sql` et `20261221002000_crm_team_tools.sql` dans cet ordre. Aucune habilitation initiale. Les droits, sessions et jetons d’équipe sont stockés séparément des habilitations et jetons de l’administrateur. Une seule identité doit détenir les deux habilitations admin. Le serveur vérifie la session, l’identité et les droits en base avant chaque opération. La variable existante `RUTHERFORD_MCP_ENABLED` pilote les deux connecteurs en production.

Exécuter `npm run test:crm`, `npm run test:admin-mcp` et `npm run build`. Les tests SQL et OAuth utilisent PostgreSQL local temporaire et des identités fictives. Pour suspendre l’équipe sans toucher à l’administrateur, révoquer les droits des collaborateurs dans l’interface avant un éventuel retour à la version précédente.
