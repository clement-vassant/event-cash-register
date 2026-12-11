---
name: updating-the-docs
description: Tenir la documentation du dépôt à jour d'après le diff de la PR en cours : guide des fonctionnalités (`docs/features.md`), README, CONTRIBUTING, doc technique et spec vivante dans `docs/`, puis la case « Doc » de la PR. À utiliser dans chaque PR, use case ou non, après le code et les tests.
---

# Tenir la doc à jour

La documentation de la caisse buvette se tient à jour PR par PR : la doc arrive dans la même PR que le code et décrit l'état actuel, sans date, numéro de PR ni version. Elle a trois lecteurs, et chaque PR peut toucher les trois :

- **l'utilisateur** (organisateur, bénévole) : ce qu'il peut faire dans l'app aujourd'hui ;
- **le développeur** : comment lancer, tester et faire évoluer le projet ;
- **les agents et la revue** : la spec vivante de chaque use case, pour savoir quoi implémenter et tester.

## Ton périmètre

### Fonctionnalités (pour l'utilisateur)

- `docs/features.md` : le guide des fonctionnalités, en français, organisé **par rôle** (organisateur, bénévole), puis par tâche dans l'ordre où on la fait le jour J (préparer l'événement, composer la carte, encaisser, rendre la consigne, clôturer la caisse…). Pour chaque tâche : à quoi elle sert, comment la faire à l'écran (libellés exacts entre guillemets « … », dans l'ordre des écrans), ce que l'app refuse et le message affiché, ce que l'app calcule pour l'utilisateur (totaux, consigne). Une dernière section « Pas encore possible » liste ce qu'un utilisateur pourrait chercher et qui n'est pas livré (hors ligne, plusieurs caisses, terminal de paiement piloté par l'app…), d'après `docs/product-scope.md`. Pas de jargon technique : ni route, ni classe, ni code HTTP.

### Doc technique (pour le développeur)

- `README.md` : ce qu'est l'app, en une phrase, comment la lancer (`mise run …`), variables d'environnement obligatoires, liens vers `docs/`. Rien de fonctionnel : ce que l'app sait faire vit dans `docs/features.md`, que le README ne résume pas, pour qu'un développeur y trouve vite comment démarrer et qu'une fonctionnalité ne soit décrite qu'à un endroit.
- `CONTRIBUTING.md` : règles de travail, commandes, CI, tests, agents.
- `docs/architecture.md` : contextes, agrégats et leurs états, value objects, use cases et leurs ports, adaptateurs, tables.
- `docs/api.md` : chaque route (méthode, chemin, corps, réponses avec leurs `_links` et l'état dans lequel chaque lien apparaît, erreurs en *problem details*), sécurité. Les règles communes à toutes les routes sont dans `docs/api-conventions.md`.
- `docs/glossary.md` : glossaire du langage ubiquitaire, terme français ↔ nom Kotlin.
- `docs/product-scope.md` : cadrage du produit (périmètre de la version, règles métier transverses), tenu à jour quand une décision produit change.

### Spec vivante (pour les agents et la revue)

- `docs/use-cases/` : la spec vivante, un fichier par use case livré (nommé d'après le use case en kebab case, listé dans `docs/use-cases/README.md`), **en anglais**, dans le langage ubiquitaire du code : une `Feature` par use case, en Gherkin : sa description (*What it does*, *Who*), puis chaque règle métier en `Rule:` illustrée par ses `Example:`, au format et selon les règles de formulation du skill `writing-bdd-scenarios` ; les comportements communs à tous les use cases une seule fois, dans `docs/use-cases/common-behaviours.md` ; sans lien vers les tests (ni nom de test, ni identifiant) ; les libellés d'écran y restent en français, entre guillemets. Les scénarios viennent de la spec validée : reporte-les tels qu'ils ont été livrés, et si le code s'en écarte, signale l'écart au lieu de réécrire la règle.

Crée un fichier s'il manque, et ajoute-le aux liens du README.

### Hors périmètre

Le code, `CLAUDE.md`, `.claude/agents/` et `.claude/skills/` (les règles de méthode issues des remarques humaines y sont reportées à part), `docs/running-locally.md` et `e2e/README.md` (tenus avec l'agent `qa`, mais corrige-les si une commande y devient fausse).

## Étapes

1. Lis la description de la PR s'il y en a une, `git log origin/main..HEAD` et `git diff origin/main...HEAD`, puis les documents du périmètre en entier.
2. Repère ce qui change **pour chaque lecteur** :
   - utilisateur : un écran, un parcours, un libellé, un message de refus, un calcul affiché, une tâche désormais possible ou retirée ;
   - développeur : un agrégat, un état, un port, une table, une route d'API, une commande `mise`, une variable d'environnement, un job de CI ;
   - spec vivante : un use case livré ou modifié, une règle métier, un refus, un terme du glossaire ajouté ou renommé.

   Un refactor sans effet visible ne demande souvent rien : c'est une réponse valable.
3. Modifie au plus près du texte existant :
   - en français, phrases complètes, dans le ton du document ; `docs/use-cases/` en anglais, avec exactement les noms du code (use case, erreurs, termes du glossaire) ;
   - les noms de code restent en anglais et entre backticks, sauf dans `docs/features.md` qui n'en contient pas ;
   - seulement ce que le code montre : vérifie chaque nom, route, variable et libellé dans le code (grep dans `frontend/src` pour les libellés d'écran), n'invente rien ;
   - un use case est « livré » quand ses tests passent, pas avant : une fonctionnalité n'entre dans `docs/features.md` que quand l'utilisateur peut s'en servir de bout en bout (back et écran) ; si seul le back est livré, dis-le dans ton rapport sans l'annoncer aux utilisateurs ;
   - une même information vit à un seul endroit ; les autres documents y renvoient par un lien.
4. Si le diff contredit le design ou les specs tenus dans Claude Docs (glossaire, agrégats, scénarios), ne les modifie pas : signale les écarts à l'humain.
5. Relis `docs/features.md` comme un bénévole qui découvre l'app : chaque tâche livrée y est, aucune tâche non livrée n'y est annoncée, chaque libellé existe à l'écran.
6. Termine par un résumé court : fichiers et sections modifiés, écarts avec le design, et la case « Doc » de la description de PR :
   - `- [x] Doc : docs/features.md (Composer la carte), docs/use-cases/compose-the-menu.md, docs/api.md (/api/events/{id}/menu), docs/glossary.md (MenuItem)`
   - ou `- [x] Doc : rien à changer, parce que <raison>`.
