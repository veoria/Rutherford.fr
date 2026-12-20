# Marketing dans le CRM admin

L’espace [Marketing](https://rutherford.fr/admin/crm#marketing) est réservé à l’unique administrateur habilité pour Rutherford et VEORIA avec une session interne et un second facteur vérifié. Chaque publication appartient à une société et à un réseau. Aucune clé Buffer n’est nécessaire pour le calendrier, le Studio et le suivi manuel.

## Préparer une publication

1. Choisir la société. Dans le calendrier, sélectionner une date ou une idée. Le Studio propose des modèles français et anglais. Adapter le texte et choisir un média public dont les droits sont vérifiés. Pour travailler avec ChatGPT, renseigner un titre puis copier la consigne et relire le texte avant de le transmettre. Le MCP admin reste en lecture seule.
2. Choisir le réseau et l’heure de Paris. Les heures impossibles ou ambiguës du changement d’heure sont refusées. Activer le lien de suivi avant diffusion si le réseau s’y prête.
3. Enregistrer et relire l’aperçu. Vérifier la confidentialité du visuel, le compte et les droits. Valider la version. Modifier une version validée la remet en brouillon. Une variante possède son propre lien de suivi.
4. Si la diffusion est faite ailleurs, confirmer la diffusion après l’heure prévue avec le lien public et les chiffres cumulés. Pour reprendre une publication historique, utiliser sa vraie date passée et laisser le lien de suivi désactivé. Les valeurs inconnues restent vides.
5. Pour une programmation avec Buffer, vérifier le planning Loomly avant de confirmer l’action. Laisser au moins deux minutes. Le CRM n’envoie rien lors d’une simple validation. Vérifier les publications programmées dans Buffer avant tout changement de compte.

## Connecter Buffer ultérieurement

- Relier les canaux souhaités dans Buffer et vérifier le compte exact pour chaque société. Aucun partage d’identifiant de canal entre marques. Le pilote peut se limiter à trois canaux Rutherford.
- Créer une [clé personnelle Buffer](https://developers.buffer.com/guides/authentication.html) réservée à cette intégration. Prévoir lecture du compte et des canaux, lecture et écriture des publications et des médias, accès aux statistiques. Vérifier les identifiants des canaux dans l’organisation Buffer concernée.
- Dans Vercel, projet Rutherford.fr, environnement Production uniquement, enregistrer BUFFER_API_KEY comme secret serveur et BUFFER_CHANNELS comme objet JSON. Exemple fictif pour un essai sur trois comptes.

```json
{"R":{"linkedin":"idPageR","tiktok":"idTikTokR","instagram":"idInstagramR"}}
```

Ajouter la propriété V pour VEORIA une fois les canaux vérifiés. Les réseaux reconnus sont linkedin, facebook, tiktok, instagram, youtube et x. Aucun préfixe NEXT_PUBLIC. Ne jamais déposer la clé dans le dépôt, un brouillon ou une conversation. Redéployer pour charger les variables. Vérifier la société, les pages et le média lors du premier essai autorisé. L’affichage « Buffer configuré » confirme la présence des paramètres, la validité du compte est contrôlée lors de la programmation.

## Suivi et diagnostic

Le serveur relit le contenu validé et verrouille sa révision avant de contacter Buffer. Seule la [programmation automatique](https://developers.buffer.com/guides/posts-and-scheduling.html) est gérée. En cas de retour incertain, contrôler directement la file et le réseau avant toute reprise. Un envoi en attente ne doit jamais être rejoué automatiquement. Un échec certain avant création permet de reprendre le brouillon. Les modifications et annulations après programmation se gèrent dans Buffer. Utiliser Actualiser depuis Buffer pour les états et statistiques disponibles.

Le lien de suivi Rutherford inclut le réseau et l’identifiant de publication. Les formulaires terminés sont comptés lorsque cette origine est conservée au premier contact de la session. Le post doit être validé ou programmé à la date prévue, puis confirmé publié pour apparaître dans les résultats. Un partage ultérieur du même lien conserve la même origine. Le suivi n’établit pas à lui seul un lien causal entre une exposition et une vente.

Le CA HT provient de la projection des ventes du CRM, avoirs compris. Tous les ID de toutes les lignes du document doivent renvoyer à une seule publication. Une commande est dédoublonnée par émetteur et référence normalisée. Les références manquantes ou partagées entre plusieurs publications restent hors décompte. Pour VEORIA le lien renvoie vers DeltaOne avec les paramètres de campagne, sans mesure des formulaires du site distant.

## Déploiement et tests

Appliquer la migration 20261220231500_crm_marketing.sql avant de publier le code. Lancer npm run test:crm, npm run test:admin-mcp, npm run test:console-email, npm run test:reseller-activity et npm run build. Les tests de programmation simulent les appels sur les six réseaux sans aucune clé réelle.
