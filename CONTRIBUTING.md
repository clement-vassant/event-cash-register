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

Sans Docker, les tests de repository du back peuvent viser un PostgreSQL existant avec `TEST_DATABASE_URL`, `TEST_DATABASE_USERNAME` et `TEST_DATABASE_PASSWORD`.

## Règles

- Une branche et une pull request par demande, jamais de push sur `main` ; Clément merge une fois la CI verte.
- Commits et titres de PR en anglais, au format Conventional Commits ; description selon `.github/pull_request_template.md`.
- Le code, les tests et leurs données sont en anglais ; la doc et les textes visibles en français.
- Le front utilise les composants MUI et le thème du projet, sans CSS maison ; les écrans bénévoles vont dans `VolunteerScope`. Voir [docs/frontend-theme.md](docs/frontend-theme.md).
- L'API est orientée métier et HATEOAS : l'agrégat expose ses actions disponibles, le controller les traduit en `_links`, le front suit les liens. Voir [docs/api-conventions.md](docs/api-conventions.md).

## Agents Claude

Les agents de `.claude/agents/` accompagnent chaque use case : `ddd-modeler` (revue du modèle), `designer` (maquettes avant le code), `backend-test-writer` et `frontend-test-writer` (tests avant le code), `qa` (e2e et non-régression), `doc-writer` (doc dans chaque PR), `code-reviewer` (relecture du diff). Le déroulé est décrit dans `CLAUDE.md`.
