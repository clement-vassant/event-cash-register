# Event cash register

Caisse de buvette pour bénévoles : encaissement en espèces ou par carte, total de caisse et détail des ventes en fin d'événement.

Monorepo :

- `backend/` : API Kotlin, Spring Boot, architecture hexagonale et DDD (jMolecules, ArchUnit), jOOQ, Flyway, PostgreSQL.
- `frontend/` : React, TypeScript, Vite, MUI (thème Material 3), sans logique métier.

## Ce que l'app sait faire

- Passer en thème clair ou sombre depuis la barre du haut, choix mémorisé sur l'appareil.

Le détail, par rôle, et ce qui n'est pas encore possible : [guide des fonctionnalités](docs/features.md).

## Documentation

- [Guide des fonctionnalités](docs/features.md)
- [Lancer l'app en local](docs/running-locally.md)
- [Thème et composants d'interface du front](docs/frontend-theme.md)
- [Conventions d'API : orientée métier et HATEOAS](docs/api-conventions.md)
- [Contribuer](CONTRIBUTING.md)

## Démarrer

Les outils (Java 21, Node 22) et les commandes du projet passent par [mise](https://mise.jdx.dev) :

```bash
mise run setup       # installe Java, Node et les dépendances du front
mise run dev       # PostgreSQL dans Docker, API et front en local
mise run check     # avant de pousser : mêmes vérifications que la CI
mise tasks         # toutes les tâches
```

Le détail est dans [CONTRIBUTING.md](CONTRIBUTING.md). Les commandes sans mise :

## Backend

```bash
cd backend
./gradlew test          # tests (PostgreSQL via Testcontainers)
./gradlew ktlintCheck   # style
./gradlew bootRun       # API sur http://localhost:8080
```

Variables de la base : `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`.
Sans Docker, les tests peuvent viser un PostgreSQL existant avec `TEST_DATABASE_URL`, `TEST_DATABASE_USERNAME`, `TEST_DATABASE_PASSWORD`.

## Frontend

```bash
cd frontend
npm install
npm test
npm run dev   # http://localhost:5173, /api relayé vers API_PROXY_TARGET (défaut http://localhost:8080)
```
