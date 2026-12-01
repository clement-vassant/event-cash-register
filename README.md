# Event cash register

Caisse de buvette pour bénévoles : encaissement en espèces ou par carte, total de caisse et détail des ventes en fin d'événement.

Monorepo :

- `backend/` : API Kotlin, Spring Boot, architecture hexagonale et DDD (jMolecules, ArchUnit), jOOQ, Flyway, PostgreSQL.
- `frontend/` : React, TypeScript, Vite, sans logique métier.

## Ce que l'app sait faire

- L'organisateur se connecte avec un mot de passe unique (`/admin/login`).
- Il prépare un événement : nom, date, fond de caisse et code d'accès des bénévoles ; l'événement naît en préparation, avec une carte vide.
- Il retrouve l'événement sur sa page, code d'accès compris.
- Il compose la carte depuis la page de l'événement tant qu'il est en préparation : il ajoute, modifie ou retire des articles (nom, catégorie Boissons ou Nourriture, prix, servi en gobelet ou non). Une fois la buvette ouverte, la carte s'affiche en lecture seule.

Le détail est dans [docs/use-cases.md](docs/use-cases.md), l'API dans [docs/api.md](docs/api.md), le vocabulaire dans [docs/glossary.md](docs/glossary.md) et le découpage du code dans [docs/architecture.md](docs/architecture.md).

## Démarrer

Les outils (Java 21, Node 22) et les commandes du projet passent par [mise](https://mise.jdx.dev) :

```bash
mise run setup       # installe Java, Node et les dépendances du front
mise run dev       # PostgreSQL dans Docker, API et front en local
mise run check     # avant de pousser : mêmes vérifications que la CI
mise tasks         # toutes les tâches
```

L'API ne démarre pas sans `ORGANIZER_PASSWORD`, le mot de passe de l'organisateur :

```bash
ORGANIZER_PASSWORD=mon-mot-de-passe mise run dev   # puis http://localhost:5173, connexion avec ce mot de passe
```

Le détail est dans [CONTRIBUTING.md](CONTRIBUTING.md). Les commandes sans mise :

## Backend

```bash
cd backend
./gradlew test          # tests (PostgreSQL via Testcontainers)
./gradlew ktlintCheck   # style
ORGANIZER_PASSWORD=mon-mot-de-passe ./gradlew bootRun   # API sur http://localhost:8080
```

Mot de passe de l'organisateur : `ORGANIZER_PASSWORD`, obligatoire. Variables de la base : `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`.
Sans Docker, les tests peuvent viser un PostgreSQL existant avec `TEST_DATABASE_URL`, `TEST_DATABASE_USERNAME`, `TEST_DATABASE_PASSWORD`.

## Frontend

```bash
cd frontend
npm install
npm test
npm run dev   # http://localhost:5173, /api relayé vers API_PROXY_TARGET (défaut http://localhost:8080)
```
