# End-to-end coverage

What each use case's e2e spec covers, and what is deliberately left to lower-level tests.
Maintained by the `qa` agent (`.claude/agents/qa.md`).

Source of truth: `docs/acceptance/<uc>.md`, one file per use case.

| Use case | Criterion | Spec file | E2E test | Status |
|---|---|---|---|---|
| — | smoke | `smoke.spec.ts` | `the backend reports itself healthy`, `the cash register web app loads` | passing |
| PrepareAnEvent (UC1) | A1.1 | `prepare-an-event.spec.ts` | `A1.1 organizer prepares an event from the admin` | passing |
| PrepareAnEvent (UC1) | A1.2 | `prepare-an-event.spec.ts` | `A1.2 organizer sees an error for a negative cash float` | passing |
| PrepareAnEvent (UC1) | A1.3 | `prepare-an-event.spec.ts` | `A1.3 organizer sees an error for a missing name or an invalid access code` | passing |
| PrepareAnEvent (UC1) | A1.4 | `prepare-an-event.spec.ts` | `A1.4 organizer finds the access code on the event page` | passing |
| PrepareAnEvent (UC1) | A1.5 | `prepare-an-event.spec.ts` | `A1.5 visitor is sent to the login page` | passing |
| ComposeTheMenu (UC2) | A2.1 – A2.3 | — | — | use case not implemented yet |
| ComposeTheMenu (UC2) | A2.4 | — | — | pending: needs UC4 (open the stand) |

## Left to lower-level tests

| Use case | Scenario | Covered by |
|---|---|---|
| PrepareAnEvent (UC1) | zero cash float accepted, every negative amount refused | `PrepareAnEventTest` |
| PrepareAnEvent (UC1) | name of 80 characters accepted, 81 refused, counted in characters, trimmed | `PrepareAnEventTest` |
| PrepareAnEvent (UC1) | every invalid access code (3 or 7 digits, letters), 4 to 6 digits accepted, leading zero kept | `PrepareAnEventTest`, `VolunteerAccessCodeTest` |
| PrepareAnEvent (UC1) | each prepared event gets its own id, past date accepted | `PrepareAnEventTest` |
| PrepareAnEvent (UC1) | API answers (201, 400 with every error, 401 without, with an expired, tampered or forged session token) | `EventApiTest`, `OrganizerSessionApiTest` |
| PrepareAnEvent (UC1) | amount typed in euros that is not an amount (« Montant invalide »), wrong password, expired session (401 forgets the token, back to the page after login), logout, unknown event | frontend screen tests (Vitest) |
