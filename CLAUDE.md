# Caisse buvette : consignes pour Claude

App web responsive pour les bénévoles d'une buvette d'événement : encaissement en espèces ou par CB (terminal de paiement, montant saisi à la main), consigne gobelets, puis total de caisse et détail des ventes en fin d'événement.
Monorepo : `backend/` (Kotlin, Spring Boot, jOOQ, Flyway, PostgreSQL, jMolecules, ArchUnit) et `frontend/` (React, TypeScript, Vite, Vitest). Outils et tâches dans `mise.toml`.

Ce que couvre la version en cours et les règles métier transverses : [docs/product-scope.md](docs/product-scope.md). Ce fichier et les agents ne parlent que de la façon de travailler ; les décisions produit vivent dans `docs/`.

Échanges, docs et textes visibles en français. **Code 100 % en anglais** : classes, variables, noms et scénarios de tests, données de test, messages de commit. Exception : `docs/use-cases/`, la spec vivante de chaque use case (règles métier et comportements attendus, sans lien vers les tests), est en anglais, dans le langage ubiquitaire du code ; seuls les libellés d'écran y restent en français, entre guillemets (« Nouvel événement »).

## Règles de travail

- **Jamais de push ni de merge sur `main`.** Une branche et une pull request par demande, un seul sujet par PR (une remarque sur un autre sujet devient une demande à part) ; seul un humain merge, une fois la CI verte.
- **Un worktree git par thread, PR ouverte tôt** : chaque thread travaille dans son propre worktree (jamais dans la copie de travail d'un humain ni d'un autre thread) et ouvre sa pull request, en brouillon, dès son premier commit poussé ; elle passe prête pour revue quand le use case est fini.
- **Amélioration continue** : toute remarque d'un humain qui vaut règle durable (revue de PR, échange sur un sujet) est reportée, dans la PR du sujet en cours, pour qu'il n'ait pas à la redire. Elle va là où elle servira, sans mélanger produit et méthode :
  - une décision produit (use case, règle métier, périmètre d'une version) va dans `docs/` : `docs/use-cases/`, `docs/product-scope.md`, `docs/glossary.md` ;
  - une règle de méthode ou de code va dans ce fichier si elle est commune, dans l'agent concerné (`.claude/agents/`) ou un skill si elle est propre à son métier. Le report de la règle reste dans la PR en cours, même quand l'appliquer ailleurs devient une demande à part.
- **Démarche spec-driven, use case par use case** : exigences, puis design, puis tâches. On ne code un use case que lorsque sa spec (règles métier illustrées par des exemples, en Gherkin `Feature` → `Rule` → `Example`, dans `docs/use-cases/`, sans nom de test) est validée. Les scénarios sont déclaratifs, en langage métier, et chaque exemple n'illustre qu'une règle : les règles de formulation vivent dans l'agent `bdd-writer`.
- **Une proposition à valider (spec, plan, revue, changement de méthode) se présente selon le skill `presenting-a-proposal`** : les décisions de l'humain d'abord, un exemple réel dessiné, ce qui casse, le détail replié ; une révision ne montre que ce qui change. Ses schémas (parcours, états, échanges) suivent le skill `drawing-a-mermaid-diagram` : du texte Mermaid dans le Markdown, jamais d'image exportée.
- **Pas de changement sans test**, écrit avant le code (outside-in). **TDD minimal** : pas plus de code de production que ce que demandent les tests du use case en cours ; ni classe, ni champ d'API, ni type front, ni action « pour plus tard ».
- **Avant de pousser :** `mise run check` (ktlint et tests du back, ESLint, types, tests et build du front, syntaxe des schémas Mermaid de la doc) ; la CI lance les mêmes tâches. `mise run back:format` corrige le style du back. `mise tasks` liste toutes les tâches.
- **Quand l'environnement bloque une vérification** (réseau qui refuse les téléchargements, pas de Docker pour Testcontainers, comme dans le conteneur cloud) : pas plus de deux essais. Vérifier ce qui peut l'être (compilation hors ligne, tests qui ne demandent ni réseau ni Docker), dire ce qui n'a pas tourné et pourquoi, puis pousser sur la branche de la PR et s'appuyer sur la CI GitHub. Un sous-agent rend la main au lieu de relancer en boucle.
- **Ne jamais affaiblir un garde-fou** pour passer la CI : pas de test désactivé, pas de `@Suppress` ni de règle ktlint ou ArchUnit désactivée sans commentaire qui explique pourquoi.
- Commits et titres de PR en anglais, au format [Conventional Commits](https://www.conventionalcommits.org/fr/) (`feat:`, `fix:`, `docs:`, `test:`, `ci:`…). Description de PR selon `.github/pull_request_template.md`, case « Doc » comprise.

## Code attendu

- **Hexagonal strict** : `domain` (aucune dépendance à Spring ni jOOQ) ← `application` (use cases) ← `infrastructure` (web, jOOQ, sécurité). Règles vérifiées par ArchUnit et jMolecules. Les use cases n'ont aucune annotation Spring : ils sont déclarés en beans dans `UseCaseConfiguration`.
- Le modèle se pense avant la base : chaque table naît dans la tranche verticale du use case qui en a besoin.
- **DDD tactique** : règles métier dans les agrégats et value objects ; loi de Déméter et object calisthenics : on demande à un objet de faire le calcul (`item.price * quantity`), on ne lit pas ses valeurs pour le faire à sa place (`item.price.amount * quantity.value`) ; les 9 règles, avec un exemple chacune, sont dans le skill `object-calisthenics`, un guide de conception plutôt qu'une loi ; états par types (`sealed interface`) ; value objects avec `create()` (validation, lève un refus) et `hydrate()` (relecture) ; annotations jMolecules.
- **Use cases** nommés `VerbArticleNoun` (ex. `CreateAnEvent`) avec `operator fun invoke`, qui rend directement le résultat. Un use case d'écriture fait toujours la même chose, une étape par ligne : il récupère l'agrégat par son repository, lui demande l'action (c'est l'agrégat qui valide et refuse), le sauvegarde avec `save(agrégat)` (`val event = events.getInPreparation(id)`, `val changed = event.action(…)`, `events.save(changed)`). Pas de helper qui cache ce chargement et cette sauvegarde. Un use case qui reçoit plus de deux données les prend dans un `…Request` (`AddAMenuItemRequest`, `PayAnOrderRequest`) plutôt qu'en primitives en vrac (*primitive obsession*). Un identifiant ou un montant n'y arrive jamais nu : le controller enveloppe l'`UUID` reçu dans son type (`EventId`, `SaleId`, `MenuItemId`) et les centimes dans un `Money`, le use case et son `…Request` ne manipulent que ces types. Une saisie que le domaine valide (nom, code, quantité) arrive brute, pour que son `create()` la refuse et que `checkAll` signale toutes les erreurs ensemble. Dans un repository, `findXxx` rend un nullable que le use case traite, `getXxx` lève une exception qui étend `NotFoundException`. Lectures via QueryService → `*View`, sauf une vue qui porte des actions ou que l'état de l'agrégat garde (la caisse n'existe que buvette ouverte) : son use case charge l'agrégat.
- **Refus métier en exceptions, traduits en un seul point** : chaque refus est une classe du domaine (`domain/error`) qui hérite d'une catégorie, `RejectedException` (400), `NotFoundException` (404), `ConflictException` (409) ou `TooManyAttemptsException` (429). Son code d'API se déduit du nom de la classe. Le domaine lève, personne ne rattrape : seul `DomainExceptionHandler` (`@RestControllerAdvice`) produit les problem details (RFC 9457, liste `errors`), aucun controller ne traduit d'erreur. Plusieurs erreurs d'un même formulaire se signalent ensemble avec `checkAll`. Ni Arrow, ni `Either`, ni `Raise` (même en paramètre de contexte), ni `bind` : c'est de la mécanique technique, qui n'a sa place ni dans le domaine ni dans les use cases.
- **Concurrence par verrouillage optimiste** : l'agrégat porte une `version`, que chacun de ses changements incrémente ; `save()` refuse avec `EventChangedMeanwhile` (409) si la base a changé depuis la lecture. Pas de verrou pessimiste.
- **API sans état** : JWT signé (12 h) en `Authorization: Bearer`, ni session côté serveur ni cookie.
- **Langage ubiquitaire** : chaque nom de code suit le glossaire (`docs/glossary.md`). On dit « écriture », pas « commande » (réservé à la commande du client), pour un use case qui modifie un agrégat.
- **API orientée métier et HATEOAS** ([docs/api-conventions.md](docs/api-conventions.md)) : l'agrégat dit quelles actions sont disponibles (`availableActions`), le controller les traduit en `_links` `{ href, method }` ; une route par action métier. Format repris de 42 : ni Spring HATEOAS, ni HAL, ni HAL-FORMS ; `_unavailableLinks` est écarté pour l'instant.
- **Front sans logique métier** : il affiche ce que l'API calcule (totaux, consigne) et suit les `_links` reçus au lieu de construire les URL (hors points d'entrée) ; un bouton ou un formulaire d'action n'existe que si son lien est présent (bouton via `LinkButton`).
- **Interface MUI, thème façon Material 3** ([docs/frontend-theme.md](docs/frontend-theme.md)) : bleu `#1D4ED8`, clair par défaut et sombre au choix ; barre du haut seule pour la navigation ; cibles tactiles de 56 px ou plus sur les écrans bénévoles (`VolunteerScope`), 48 px côté organisateur ; messages en bandeaux persistants (`Banner`) plutôt qu'en snackbars.
- **Logs pour l'observabilité**, dans `infrastructure` seulement (le domaine et les use cases n'en écrivent pas) : chaque requête a sa ligne et son identifiant (`RequestLogging`), un refus métier se logue sans pile d'appels, une erreur inattendue en ERROR avec sa pile. Tout nouvel adaptateur logue ce qui aide à comprendre un incident (une connexion, un refus d'accès, un appel à un service externe qui échoue). Jamais de mot de passe, de jeton ni de donnée saisie par un utilisateur dans un log.
- Montants en centimes ou `BigDecimal`, jamais en `Double`. Commentaires réservés au *pourquoi* propre à ce code (une contrainte technique, un piège) : jamais pour rappeler une règle du projet (architecture, front sans logique métier…), qui vit ici ou dans les agents.

## Tests (Outside-In Diamond)

Tests orientés comportement, centrés sur les use cases : surtout des tests de use case avec des adaptateurs en mémoire (**jamais de mock**), puis des tests d'intégration (`*IntegrationTest` : toute l'application, de la requête HTTP au vrai PostgreSQL, une fois par route), des tests de repository sur un vrai PostgreSQL (Testcontainers, déclaré en `@ServiceConnection` dans `TestcontainersConfiguration`), peu de tests unitaires de domaine. Les *Then* passent par des assertions custom AssertJ (`testing/EventAssertions.kt`) écrites dans le langage du métier. Côté front, des tests d'écran Vitest + Testing Library avec l'API simulée par MSW. Les parcours de bout en bout sont des tests Playwright dans `e2e/`.

## Déroulé d'un use case

1. Spec du use case → **`bdd-writer`** découvre les règles et les exemples (Example Mapping), rend les questions ouvertes à l'humain, puis formule les scénarios en Gherkin → **`ddd-modeler`** challenge le modèle ; ses propositions vont en suggestions dans les docs, l'humain qui porte le sujet tranche.
2. Si le use case touche l'interface → **`designer`** : questions, maquettes, choix de l'humain, plan.
3. **`backend-test-writer`** écrit les tests rouges du back, puis le code les fait passer.
4. **`frontend-test-writer`** écrit les tests de l'écran, puis le code de l'écran.
5. **`qa`** ajoute les parcours e2e du use case et rejoue toute la suite.
6. **`doc-writer`** met la doc à jour dans la PR : guide des fonctionnalités (`docs/features.md`) et README pour ce que l'utilisateur peut désormais faire, doc technique (`docs/`) et spec vivante (`docs/use-cases/`) ; **`code-reviewer`** relit le diff, doc comprise, avant de demander le feu vert.

## Agents spécialisés (`.claude/agents/`)

Les utiliser plutôt que tout faire dans la conversation principale :

| Agent | Quand |
|---|---|
| `bdd-writer` | au début de chaque use case, avant `ddd-modeler`, quand une remarque change un comportement attendu, et pour relire des scénarios : Example Mapping, questions ouvertes, scénarios Gherkin déclaratifs (`Feature` → `Rule` → `Example`), sans modifier de fichier |
| `ddd-modeler` | à chaque use case, dès que sa spec est rédigée et avant de la proposer, ou quand une remarque touche le modèle : revue DDD tactique (skills NTCoding), sans modifier de fichier |
| `designer` | dès qu'un use case touche l'interface, avant tout code : questions UI et UX une à la fois, 3 ou 4 maquettes dans un canevas Design, puis le plan |
| `backend-test-writer` | au début de chaque use case, avant le code du back, puis à chaque changement de comportement ou bug : tests de use case, d'intégration, de repository |
| `frontend-test-writer` | pour chaque écran, avant son code, puis à chaque changement ou bug d'affichage : tests Vitest + Testing Library, API simulée par MSW |
| `qa` | dès qu'un use case est implémenté de bout en bout (back et front) : ajoute ses tests e2e Playwright et rejoue toute la suite de non-régression, ou analyse un test e2e en échec |
| `doc-writer` | dans chaque PR, use case ou non (commande, CI, configuration…), après le code et les tests et avant le feu vert : guide des fonctionnalités par rôle (`docs/features.md`), README, CONTRIBUTING, doc technique et spec vivante dans `docs/`, d'après le diff ; remplit la case « Doc » de la PR |
| `code-reviewer` | avant d'ouvrir ou de finaliser une PR : relit le diff contre ces règles |
