# Event cash register

Caisse de buvette pour bénévoles : encaissement en espèces ou par carte, total de caisse et détail des ventes en fin d'événement.

Monorepo :

- `backend/` : API Kotlin, Spring Boot, architecture hexagonale et DDD (jMolecules, ArchUnit), jOOQ, Flyway, PostgreSQL.
- `frontend/` : React, TypeScript, Vite, sans logique métier.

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
