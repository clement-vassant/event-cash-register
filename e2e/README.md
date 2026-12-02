# End-to-end tests

Behaviour-driven, end-to-end regression suite, written with [Playwright](https://playwright.dev).
It drives the real stack (frontend, backend, PostgreSQL) the way volunteers and the organizer do.

These tests are the thin top of the test diamond: business rules are proven by the backend
use case tests; e2e tests prove that each use case works for real, through the UI, and keeps
working.

## Run

```sh
docker compose up -d --build --wait               # from the repo root
docker compose --profile e2e run --rm e2e         # whole suite, nothing to install
```

Or with Node 22 locally:

```sh
cd e2e
npm ci
npx playwright install chromium                   # first time only
npx playwright test                               # or: npm run test:headed
npx playwright show-report
```

With [mise](https://mise.jdx.dev), from anywhere in the repo:

| Task | What it does |
|---|---|
| `mise run e2e` | starts the stack, runs the whole suite in the Playwright container |
| `mise run e2e:local` | same with your local Node (`-- tests/smoke.spec.ts` to run one spec) |
| `mise run e2e:ui` | Playwright UI mode: run, replay and watch each test step by step |
| `mise run e2e:report` | opens the report of the last run (videos, screenshots, traces) |

`E2E_BASE_URL` (default `http://localhost:3000`) and `E2E_API_URL` (default
`http://localhost:8080`) point to the stack; `E2E_ORGANIZER_PASSWORD` (default `organizer`,
like the compose backend) is the organizer password.

## QA evidence

Every test records a video, a final screenshot and a trace, plus a
screenshot at each Then or And step (`then`, `and` in `support/evidence.ts`). Open them in the HTML report:
`npx playwright show-report` (locally, after a run). On a pull request, the CI posts a
« Cahier de recette e2e » comment: for each journey of the spec files the PR changes, its
Given / When / Then steps (`support/evidence.ts`) and its video, played inline (animated
WebP at 25 fps) with a link to the MP4 that opens in the browser. Those files are kept on the `e2e-evidence` branch, so the comment
stays readable after the merge. The whole report, traces included, is the `e2e-report`
artifact of the run (30 days, green or red).

## Layout

```
e2e/
  tests/                 one spec per use case: prepare-an-event.spec.ts, ...
  support/actors/        Organizer, Volunteer: actions in the ubiquitous language
  support/screens/       one class per screen, the only place that knows locators
  support/api/           HTTP helpers to arrange data quickly
  support/browser/       browser state a test cannot wait for (a session token the back refuses)
  support/data.ts        unique test data
  support/evidence.ts    given / when / then steps, screenshot at each Then
```

## Conventions

- A spec is named after the use case (`test.describe('PrepareAnEvent')`), tests after what the
  user gets. The "Expected behaviours" of the use case in `docs/use-cases.md` say what to cover:
  each behaviour a user sees through the UI has its e2e journey, the others are left to
  lower-level tests. The doc does not name tests.
- Tests talk to actors, actors to screens, screens to Playwright locators (by role and label).
- `@volunteer` tests run on a phone viewport, the others on a desktop viewport.
- No database reset: each test creates its own uniquely named data.
- Never skip or loosen a test to get green. The full rules are in `.claude/agents/qa.md`.

## Adding coverage for a new use case

Ask Claude Code to use the `qa` agent once the use case is implemented, for example:
"use the qa agent to add e2e tests for ComposeTheMenu".
