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
The organizer session tokens are signed with `ORGANIZER_TOKEN_SECRET` (at least 32 bytes); Docker
Compose sets a fake local value. Changing the secret logs every organizer out.
The organizer acts for the association `ASSOCIATION_ID` (a UUID); Docker Compose and
`mise run back:run` set a local one. Its events are out of reach if it ever changes.

> **Local only.** The defaults of `docker-compose.yml` and `mise run back:run` (password `organizer`,
> secret `local-only-fake-organizer-token-secret`) are public, since they are in this repository.
> Anywhere else than your own machine, always set your own `ORGANIZER_PASSWORD` and a random
> `ORGANIZER_TOKEN_SECRET`, for example `openssl rand -base64 48`.

Ports can be changed with `FRONTEND_PORT`, `BACKEND_PORT` and `DATABASE_PORT`, for example
`FRONTEND_PORT=3001 docker compose up`.

Flyway migrates the schema when the backend starts. Data survives restarts in the
`database-data` volume. Nothing is in production yet, so migrations do not carry existing data
over: if the backend fails to migrate a local database (for example when events gained their
mandatory association), start from scratch with:

```sh
docker compose down -v
```

## Reading the logs

`mise run logs` (or `docker compose logs -f backend`) follows the logs. The backend writes one line per
request, such as `GET /api/events -> 200 in 8 ms`, and every line of a request starts with
`[request=<id> association=<id>]`: the request id is also in the `X-Request-Id` header of the response,
so a request seen in the browser's network tab can be found in the logs. Refusals of the domain are
logged with their codes, unexpected errors with their stack trace. To see the SQL that jOOQ runs, start
the backend with `LOGGING_LEVEL_ORG_JOOQ_TOOLS=DEBUG`.

## Developing with hot reload

Run only the database in Docker, and the apps from your IDE or terminal:

```sh
docker compose up -d database
cd backend && ORGANIZER_PASSWORD=organizer \
  ORGANIZER_TOKEN_SECRET=local-only-fake-organizer-token-secret \
  ASSOCIATION_ID=7f3c9a52-4e1b-4d8a-9b6e-2c5f0a1d3e74 \
  ./gradlew bootRun                  # uses localhost:5432 by default (or: mise run back:run)
cd frontend && npm run dev           # http://localhost:5173, /api proxied to :8080 (API_PROXY_TARGET to change it)
```

The backend tests do not use this database: they start their own PostgreSQL container
with Testcontainers (`TestcontainersConfiguration`), so Docker must be running.

## End-to-end tests

```sh
docker compose up -d --build --wait
docker compose --profile e2e run --rm e2e
```

Or with mise: `mise run e2e` (in Docker), `mise run e2e:local` (local Node), `mise run e2e:ui`
(watch each test step by step) and `mise run e2e:report` (videos and screenshots of the last
run). See `e2e/README.md`.
