# Contribuer

## Prérequis

[mise](https://mise.jdx.dev) installe les bonnes versions de Java (Temurin 21) et de Node (22) et regroupe les commandes du projet. Docker sert à la base locale, à l'app complète et aux tests e2e.

```bash
mise run setup      # installe Java, Node et les dépendances du front
mise tasks        # liste toutes les tâches
```

## Tâches courantes

| Tâche | Ce qu'elle fait |
|---|---|
| `mise run dev` | PostgreSQL dans Docker, API (`:8080`) et front Vite (`:5173`) en local avec rechargement |
| `mise run up` / `down` / `reset` | toute l'app dans Docker (front `:3000`, API `:8080`) ; `reset` efface la base |
| `mise run db` | seulement PostgreSQL (`:5432`) |
| `mise run check` | avant de pousser : `back:check` (ktlint et tests, puis `api:check`), `front:check` (types générés à jour, ESLint, types, tests, build) et `docs:check` (syntaxe des schémas Mermaid) |
| `mise run api:generate` | après tout changement d'une réponse ou d'un corps de controller : écrit la description OpenAPI du back (`docs/openapi.json`, l'API démarrée sans base, port 8089), puis les types du front (`frontend/src/api/schema.ts`, par `api:types`) ; les deux fichiers se versionnent |
| `mise run api:types` | seulement les types du front, d'après `docs/openapi.json` |
| `mise run api:check` | régénère `docs/openapi.json` et échoue s'il diffère du fichier versionné (lancé par `back:check`) |
| `mise run back:test`, `back:lint`, `back:format`, `back:run`, `back:build` | back seul |
| `mise run front:test`, `front:lint`, `front:typecheck`, `front:build`, `front:dev` | front seul |
| `mise run docs:check` | tests du vérificateur (`node --test`), puis syntaxe de chaque bloc de code `mermaid` des Markdown de `docs/`, `.claude/` et de la racine, analysée par `mermaid.parse()` sans produire d'image (outil dans `tools/mermaid-check/`) ; un schéma invalide est signalé en `fichier:ligne: message de Mermaid` |
| `mise run e2e` | tests Playwright dans Docker, sur l'app lancée par `up` |

L'API refuse de démarrer sans `ORGANIZER_PASSWORD` (mot de passe de l'organisateur), `ORGANIZER_TOKEN_SECRET` (secret de 32 octets au moins qui signe les jetons de session) ni `ASSOCIATION_ID` (UUID de l'association à laquelle l'organisateur se connecte) : `mise run dev` et `mise run back:run` prennent par défaut `organizer`, un secret local factice et un UUID local, exportez les vôtres pour les changer. Les tests du back fixent les leurs.

Les migrations Flyway ne reprennent pas les données tant que rien n'est en production : quand une migration ne peut pas s'appliquer à une base locale existante (une colonne obligatoire ajoutée, par exemple), repartez d'une base vide avec `mise run reset` ou `docker compose down -v`.

La version de Mermaid qui dessine l'aperçu sur GitHub peut différer de celle de `tools/mermaid-check/package.json` : un schéma accepté par `docs:check` reste à regarder dans l'aperçu de la PR.

Les tests du back qui touchent la base démarrent un PostgreSQL avec Testcontainers : Docker doit tourner.

Dans le conteneur cloud de Claude Code, Maven Central et Docker Hub répondent « trop de requêtes » et le site de téléchargement de Temurin est bloqué. Le hook de démarrage `.claude/hooks/session-start.sh` (déclaré dans `.claude/settings.json`, sans effet hors du cloud) y installe mise, fait passer Gradle par le miroir Google de Maven Central, démarre Docker avec le miroir `mirror.gcr.io` et dit à mise d'utiliser le Java 21 et le Node 22 de l'image : `mise run check` y tourne en entier, tests Testcontainers compris. `mise run e2e` n'y tourne pas, parce que les images de l'app se construisent derrière un proxy dont le certificat leur est inconnu : la suite e2e passe sur un poste ou dans la CI GitHub de la PR.

## Tests

- Back : surtout des tests de use case avec des adaptateurs en mémoire (jamais de mock), des tests d'intégration (`*IntegrationTest`, de la requête HTTP au vrai PostgreSQL), des tests de repository sur PostgreSQL (Testcontainers, `TestcontainersConfiguration`) et `ArchitectureTest` pour les règles d'architecture. Les vérifications s'écrivent avec les assertions métier de `testing/EventAssertions.kt`.
- Front : des tests d'écran Vitest et Testing Library, l'API simulée par MSW (`frontend/src/test`).
- Bout en bout : les parcours Playwright de `e2e/`, décrits dans [e2e/README.md](e2e/README.md).

Les comportements à couvrir sont ceux de la spec vivante, [docs/use-cases/](docs/use-cases/README.md).

## CI

Sur chaque pull request, le workflow `CI` lance `mise run back:check` (description OpenAPI à jour comprise) et `back:build` si le back a changé, `mise run front:check` si le front a changé (un changement de `docs/openapi.json` lance les deux), `mise run docs:check` (job « Docs (Mermaid diagrams) ») si un Markdown de `docs/`, `.claude/` ou de la racine, ou `tools/mermaid-check/`, a changé ; le job « CI ok » résume le tout. Le workflow `e2e` lance toute la suite Playwright sur l'app dans Docker et publie en commentaire de la PR le « Cahier de recette e2e » des seuls parcours ajoutés ou modifiés (une ligne changée dans le `test(…)`), avec le bilan de toute la suite.

## Règles

- Une branche et une pull request par demande, jamais de push sur `main` ; seul un humain merge, une fois la CI verte.
- Commits et titres de PR en anglais, au format Conventional Commits ; description selon `.github/pull_request_template.md`.
- Le code, les tests et leurs données sont en anglais ; la doc et les textes visibles en français, sauf `docs/use-cases/`, la spec vivante de chaque use case (règles métier et comportements attendus, sans nom de test), écrite en anglais dans le langage ubiquitaire du code (les libellés d'écran y restent en français, entre guillemets).
- Le front utilise les composants MUI et le thème du projet, sans CSS maison ; les écrans bénévoles vont dans `VolunteerScope`. Voir [docs/frontend-theme.md](docs/frontend-theme.md).
- L'API est orientée métier et HATEOAS : l'agrégat expose ses actions disponibles, le controller les traduit en `_links`, le front suit les liens. Voir [docs/api-conventions.md](docs/api-conventions.md).
- Le contrat d'API est généré, jamais écrit à la main : `docs/openapi.json` vient du code du back et `frontend/src/api/schema.ts` de cette description ; après un changement de réponse ou de corps, relancez `mise run api:generate`. Voir [docs/architecture.md](docs/architecture.md#contrat-dapi-openapi).

## Agents Claude

Les skills de `.claude/skills/` portent le savoir-faire de chaque étape d'un use case : `writing-bdd-scenarios` (règles, exemples et scénarios Gherkin de la spec), `writing-backend-tests` et `writing-frontend-tests` (tests avant le code), `updating-the-docs` (doc dans chaque PR), `reviewing-the-diff` (relecture du diff fini). Les sous-agents de `.claude/agents/` servent quand un regard neuf ou un long run vaut leur coût : `ddd-modeler` (revue du modèle), `designer` (maquettes avant le code), `qa` (e2e et non-régression). Le déroulé est décrit dans `CLAUDE.md`. Toute proposition soumise à un humain (spec, plan, revue) suit le skill `.claude/skills/presenting-a-proposal` : les décisions à prendre d'abord, un exemple réel dessiné, ce qui casse, le détail replié ; ses schémas suivent le skill `.claude/skills/drawing-a-mermaid-diagram` (Mermaid en texte, libellés courts, aucune image exportée). Une remarque qui vaut règle durable est reportée dans la PR du sujet, pour ne pas avoir à la redire : une décision produit dans `docs/` (`use-cases/`, `product-scope.md`, `glossary.md`), une règle de méthode ou de code dans `CLAUDE.md`, l'agent concerné ou un skill.
