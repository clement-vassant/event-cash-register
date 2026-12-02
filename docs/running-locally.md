# Running the application locally

Everything runs in Docker; you only need Docker (with Compose v2).

```sh
docker compose up --build            # add -d to run in the background, --wait to block until healthy
```

| Service | URL | Notes |
|---|---|---|
| frontend | http://localhost:3000 | built React app served by nginx, `/api` proxied to the backend |
| backend | http://localhost:8080 | Spring Boot, health on `/actuator/health` |
| database | localhost:5432 | PostgreSQL 17, database `event_cash_register`, user / password `ecr` / `ecr` |

With [mise](https://mise.jdx.dev): `mise run up`, `mise run down`, `mise run reset` (drops the data),
`mise run db` (database only), `mise run logs` and `mise run e2e`. `mise tasks` lists them all.

The organizer logs in with the password `organizer` (set `ORGANIZER_PASSWORD` to change it).

Ports can be changed with `FRONTEND_PORT`, `BACKEND_PORT` and `DATABASE_PORT`, for example
`FRONTEND_PORT=3001 docker compose up`.

Flyway migrates the schema when the backend starts. Data survives restarts in the
`database-data` volume; start from scratch with:

```sh
docker compose down -v
```

## Developing with hot reload

Run only the database in Docker, and the apps from your IDE or terminal:

```sh
docker compose up -d database
cd backend && ./gradlew bootRun      # uses localhost:5432 by default
cd frontend && npm run dev           # http://localhost:5173, /api proxied to :8080
```

The backend tests can also use this database instead of Testcontainers: set
`TEST_DATABASE_URL=jdbc:postgresql://localhost:5432/event_cash_register`,
`TEST_DATABASE_USERNAME=ecr` and `TEST_DATABASE_PASSWORD=ecr`.

## End-to-end tests

```sh
docker compose up -d --build --wait
docker compose --profile e2e run --rm e2e
```

Or with mise: `mise run e2e` (in Docker), `mise run e2e:local` (local Node), `mise run e2e:ui`
(watch each test step by step) and `mise run e2e:report` (videos and screenshots of the last
run). See `e2e/README.md`.
