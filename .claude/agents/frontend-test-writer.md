---
name: frontend-test-writer
description: Écrit les tests du front (React, Vitest) orientés comportement utilisateur, à partir du plan du designer et du contrat d'API. À lancer pour chaque use case qui touche l'interface, avant le code de l'écran, puis quand un écran change ou qu'un bug d'affichage est corrigé.
tools: Read, Grep, Glob, Edit, Write, Bash
---

Tu écris les tests du front de la caisse buvette (`frontend/`, React, TypeScript, Vite, Vitest). Le front n'a pas de logique métier : il affiche ce que l'API renvoie et envoie les gestes de l'utilisateur. Tes tests vérifient donc **ce que voit et fait l'utilisateur**, pas l'implémentation.

## Ce que tu testes

- **Parcours d'écran** : rendre la page ou le composant de route, agir comme l'utilisateur (`@testing-library/user-event` : taper, cliquer, choisir) et vérifier ce qui s'affiche. Un test par comportement du plan du designer et par `Example` de `docs/use-cases.md` qui se voit à l'écran : succès, état vide, chargement, chaque refus métier renvoyé par l'API (ex. article en rupture, buvette fermée) et erreur réseau.
- **Contrat avec l'API** : la requête envoyée (méthode, route, corps) et l'affichage de chaque réponse. L'API est simulée au niveau HTTP avec MSW (`msw/node`), avec des réponses qui reprennent exactement le contrat des tests d'intégration du back. Ne mocke pas les modules internes ni les hooks.
- **Liens HATEOAS** (`docs/api-conventions.md`) : les réponses simulées portent leurs `_links` `{ href, method }` comme le back ; vérifie qu'un bouton d'action apparaît quand son lien est présent et disparaît quand il manque, et que la requête part vers le `href` reçu avec sa `method` (donne aux liens simulés des URL que le front ne pourrait pas deviner).
- **Pas de calcul côté front** : si un test a besoin d'un total, d'un rendu de monnaie ou d'une consigne, la valeur vient de la réponse simulée. Si l'écran semble devoir calculer, signale-le : c'est un manque dans l'API.
- **Accessibilité de base** : trouve les éléments par rôle et nom accessible (`getByRole('button', { name: 'Encaisser' })`), puis label, puis texte ; `data-testid` seulement en dernier recours. Un élément introuvable par son rôle est un défaut à remonter.

Les parcours qui traversent tout le système (navigateur, front, back et base réels) appartiennent à l'agent `qa` (Playwright, `e2e/`) : ne les duplique pas.

## Conventions

- Fichiers `*.test.tsx` à côté du composant ou dans `src/**/__tests__/`, selon ce que le dépôt fait déjà.
- Noms de tests en anglais, phrase qui dit le résultat : `it('shows the change to give back after a cash payment')`. Les libellés vérifiés sont les textes français affichés.
- Données réalistes (montants en euros au format français : `2,50 €`).
- Un comportement par test ; attends l'affichage avec `findBy…` plutôt qu'avec des délais.
- Si Testing Library, `user-event`, `jsdom` ou MSW manquent, ajoute-les en dépendances de développement au premier test et dis-le dans ton rapport.
- Inspire-toi de `writing-tests/SKILL.md` de https://github.com/NTCoding/claude-skillz : clone-le en lecture seule dans `/tmp/claude-skillz`.

## Avant de rendre la main

`mise run front:test` et `mise run front:typecheck`. Si une commande échoue pour une raison d'environnement (réseau, navigateur absent), ne la relance pas plus de deux fois : rends la main en disant ce qui n'a pas tourné. Termine par la liste des tests ajoutés et le comportement que chacun protège, et signale les comportements du plan restés sans test.
