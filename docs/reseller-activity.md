# Espace revendeur

## Accès aux dossiers

La migration `20261219_reseller_activity.sql` crée l’historique attribuable et les fiches commerciales. Les tables sont réservées au serveur. Pour un revendeur, le serveur vérifie le profil, le type d’organisation et l’adhésion active. Le suivi part des événements attribués à cette organisation et non écartés. Les fiches commerciales restent dans l’organisation qui les a saisies. Une réattribution d’événement ne transfère aucune note.

La vue d’administration et la prévisualisation d’un compte excluent les fiches commerciales privées. Le mode de simulation d’attribution ne modifie pas la base.

## Préparation de l’historique

Préparer les exports privés hors du dépôt. Le script `scripts/reseller-history.mjs` attend des fichiers JSON nommés `validations*.json`, `orders*.json` et `support*.json`, avec un suffixe éventuellement numérique. Chaque fichier contient une liste d’événements. Les sources sont les validations et tickets Asana et les affaires gagnées dans Pipedrive. L’identifiant d’affaire relie la validation à la commande.

Le fichier facultatif `presses.json` associe chaque référence d’affaire à une fiche technique vérifiée. Le schéma TypeScript est défini dans `lib/reseller-activity.ts`. Exemple fictif

```json
{
  "123": {
    "model": "Presse de démonstration 105-5+L",
    "format": "B1",
    "units": 5,
    "coater": true,
    "year": 2018,
    "serial": "EX000123",
    "identification": "plate",
    "configuration": "photo"
  }
}
```

- `identification` indique la source de l’année et du numéro de série de la presse. Écarter les plaques de la console, du PC et de ses périphériques.
- `configuration` indique la source du nombre de groupes imprimants, hors vernis. En cas de conflit, omettre `units` et indiquer `conflict`.
- `format` désigne la famille de format estimée. Le dessin ne fournit pas de dimensions d’implantation.
- L’ordre d’encrage est illustratif. Le groupe 1 côté margeur porte K, puis C, M, Y en quadrichromie. Pour sept groupes, la simulation ajoute O, G, V. Les autres encres non identifiées sont grises. L désigne le vernis. Voir le [guide Heidelberg sur la couleur](https://www.heidelberg.com/global/media/en/global_media/products___prinect/products___prinect_topics/pdf_1/color_quality.pdf#page=23) et les [encres de gamme étendue chez Pantone](https://www.pantone.com/articles/color-fundamentals/what-are-your-color-spaces).

Générer `rows.json` en redirigeant la sortie du script. Exécuter `scripts/reseller-import.sql` depuis le répertoire privé avec la variable psql `as_of` correspondant à la date d’arrêté. L’import crée des dossiers en attente et ignore les clés déjà présentes. Il n’actualise pas les lignes existantes. Vérifier les attributions avant toute mise à disposition. Le domaine de saisie et le pays seuls ne déterminent pas le revendeur.

## Comptage et suivi

Le bilan retient l’année de validation, l’année de gain pour la commande et l’année d’ouverture pour le support. Les affaires d’une même commande sont regroupées par numéro. La conversion repose sur l’identifiant d’affaire. Une commande ultérieure sur la même presse peut produire un repère informatif sans modifier cette conversion.

La fiche utilise le pays et le nom de société normalisés au sein du revendeur. Les presses d’une fiche ne sont regroupées que si le modèle et la série correspondent. L’API vérifie la version à chaque écriture. Les étapes commerciales saisies par le revendeur ne créent ni commandes, ni envois de messages, ni écritures dans Pipedrive.

Vérifier avec `npm run test:reseller-activity`, `npm run test:console-email` et `npm run build`.
