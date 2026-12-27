# App-nesca1000

Appli privée installable (PWA) : un socle et des blocs indépendants. Pas d'étape de build :
le dossier `public/` est publié tel quel à chaque push sur `main`.

## Où est quoi
- `public/app.js` : connexion, navigation, installation, mises à jour
- `public/donnees.js` : tout ce qui parle à Firebase
- `public/ui.js`, `public/style.css` : éléments d'affichage et couleurs
- `public/blocs/` : un fichier par bloc ; `liste.js` donne leur ordre
- `firestore.rules` : qui a le droit de lire et d'écrire ; `tests/` les vérifie

## Commandes
- Tester les règles (Java 21 nécessaire) : `npm install`, puis `npm test`
- Publier les règles : `npx firebase-tools deploy --only firestore:rules`
- Publier l'appli : pousser sur `main`

## Ajouter un bloc
1. Créer `public/blocs/monbloc.js` sur le modèle de `travaux.js`.
2. L'ajouter dans `public/blocs/liste.js`.
3. Ajouter sa collection dans `blocConnu` (`firestore.rules`), puis publier les règles.

## À ne jamais mettre dans ce dépôt
Adresses e-mail, contenus personnels, mots de passe, clés de compte de service.
Les personnes autorisées sont dans la collection Firestore `membres`, gérée dans la console.
