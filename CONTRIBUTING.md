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
| `mise run check` | avant de pousser : `back:check` (ktlint et tests) et `front:check` (ESLint, types, tests, build) |
| `mise run back:test`, `back:lint`, `back:format`, `back:run`, `back:build` | back seul |
| `mise run front:test`, `front:lint`, `front:typecheck`, `front:build`, `front:dev` | front seul |
| `mise run e2e` | tests Playwright dans Docker, sur l'app lancée par `up` |

L'API refuse de démarrer sans `ORGANIZER_PASSWORD` (mot de passe de l'organisateur) ni `ORGANIZER_TOKEN_SECRET` (secret de 32 octets au moins qui signe les jetons de session) : `mise run dev` et `mise run back:run` prennent par défaut `organizer` et un secret local factice, exportez les vôtres pour les changer. Les tests du back fixent les leurs.

Sans Docker, les tests de repository du back peuvent viser un PostgreSQL existant avec `TEST_DATABASE_URL`, `TEST_DATABASE_USERNAME` et `TEST_DATABASE_PASSWORD`.

## Règles

- Une branche et une pull request par demande, jamais de push sur `main` ; Clément merge une fois la CI verte.
- Commits et titres de PR en anglais, au format Conventional Commits ; description selon `.github/pull_request_template.md`.
- Le code, les tests et leurs données sont en anglais ; la doc et les textes visibles en français, sauf `docs/use-cases.md`, la spec vivante de chaque use case (règles métier et comportements attendus, sans nom de test), écrite en anglais dans le langage ubiquitaire du code (les libellés d'écran y restent en français, entre guillemets).

## Agents Claude

Les agents de `.claude/agents/` accompagnent chaque use case : `ddd-modeler` (revue du modèle), `designer` (maquettes avant le code), `backend-test-writer` et `frontend-test-writer` (tests avant le code), `qa` (e2e et non-régression), `doc-writer` (doc dans chaque PR), `code-reviewer` (relecture du diff). Le déroulé est décrit dans `CLAUDE.md`.
