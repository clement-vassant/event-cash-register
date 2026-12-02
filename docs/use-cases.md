# Use cases

The living spec of each shipped use case, written in the ubiquitous language of the code (class, use case and error names, glossary terms in [glossary.md](glossary.md)). French appears only for on-screen labels, quoted (« Nouvel événement »).

A use case is shipped when its tests pass. Every test name cited here is the exact name in the code: business rules point to the use case test that proves them, journeys to the end-to-end test (Playwright, `e2e/tests/`) that proves them through the real stack.

## UC1. Prepare an event (`PrepareAnEvent`)

**What it does.** The organizer prepares an `Event` before the big day: its `EventName`, `EventDate`, `CashFloat` and the `VolunteerAccessCode` volunteers will type on their phones. The event is born as an `EventInPreparation` (status `IN_PREPARATION`, « En préparation » on screen), with an empty menu. The organizer then lands on the event page, read through `ShowAnEvent` (`EventView`), which shows all of this, volunteer access code included. The volunteer access code need not be unique across events: the till link carries the `EventId`.

**Who.** The organizer, with a valid organizer session token (a JWT with the `ORGANIZER` scope, valid 12 hours, obtained with the single password `ORGANIZER_PASSWORD`). Without one, the API answers 401; the front forgets the token, sends the organizer to the login page (« Votre session a expiré, reconnectez-vous » if a token was refused), then back to the requested page.

**Business rules.** Every refusal is reported at once (`EventPreparationError`, accumulated in `EventInPreparation.prepare()`), so the form shows each one under its field. Use case tests: `PrepareAnEventTest`.

| Rule | Refusal (error type) | Test |
|---|---|---|
| A prepared event is an `EventInPreparation` with its name, date, cash float and volunteer access code | — | `should prepare an event in preparation` |
| Each prepared event gets its own `EventId` | — | `should give each prepared event its own id` |
| Every invalid field is reported at once, and no event is saved | all of the below | `should report every invalid field at once` |
| The event name is not blank once trimmed | `EmptyEventName` | `should refuse an event without a name` |
| The event name is saved without its surrounding spaces | — | `should save the event name without its surrounding spaces` |
| The event name is 80 characters at most, counted in characters (not UTF-16 units) | `EventNameTooLong` | `should refuse an event name longer than 80 characters`, `should accept an event name of exactly 80 characters`, `should count the event name length in characters rather than in UTF-16 units` |
| The cash float is 0 or more, in cents | `NegativeCashFloat` | `should refuse a negative cash float`, `should accept an empty cash float` |
| The volunteer access code is 4 to 6 digits | `InvalidVolunteerAccessCode` | `should refuse an invalid volunteer access code`, `should accept a volunteer access code of 4 to 6 digits` |
| The volunteer access code keeps its leading zero | — | `should keep the leading zero of a volunteer access code` |
| A past event date is accepted (a malformed date is a 400 when reading the request, not a business refusal) | — | `should accept a past event date` |
| The volunteer access code never shows in its text form (logs) | — | `should not reveal the volunteer access code in its text form` (`VolunteerAccessCodeTest`) |
| Showing an unknown event (`ShowAnEvent`) is refused | `EventNotFound` (`EventLookupError`) | `should find no event for an unknown id` (`EventApiTest`) |

**Journeys (end-to-end acceptance criteria).** `e2e/tests/prepare-an-event.spec.ts`, `test.describe('PrepareAnEvent')`.

| # | Given / When / Then | e2e test |
|---|---|---|
| A1.1 | Given the organizer is logged in to the admin, when they fill in « Nouvel événement » (name, 14/06/2027, « 150,00 », code 4821) and confirm, then they land on the event page: « En préparation », « lundi 14 juin 2027 », « 150,00 € » and an empty « Carte » (« Aucun article sur la carte pour l'instant. »). | `A1.1 organizer prepares an event from the admin` |
| A1.2 | Given the organizer is logged in, when they prepare an event with a cash float of « -10,00 », then the form shows « Le fond de caisse ne peut pas être négatif. » and no event is created. | `A1.2 organizer sees an error for a negative cash float` |
| A1.3 | Given the organizer is logged in, when they leave the name empty and type the access code « 12 », then both fields show their message at the same time (« Le nom de l'événement est obligatoire. », « Le code d'accès doit contenir 4 à 6 chiffres. »), the other fields show none, and every value typed is kept. | `A1.3 organizer sees an error for a missing name or an invalid access code` |
| A1.4 | Given the organizer has prepared an event with the code 4821, when they open the event page, then they find « Code d'accès bénévoles » 4821 there, in clear. | `A1.4 organizer finds the access code on the event page` |
| A1.5 | Given a visitor who is not logged in, when they open « Nouvel événement », then they are sent to the login page. | `A1.5 visitor is sent to the login page` |

### Organizer login

Not a use case class of its own: the organizer session token guards UC1. `e2e/tests/organizer-login.spec.ts`, `test.describe('OrganizerLogin')`.

| # | Given / When / Then | e2e test |
|---|---|---|
| A1.6 | Given the organizer is on the login page, when they type the organizer password, then they reach the admin on « Nouvel événement », with « Se déconnecter ». | `A1.6 organizer logs in with the right password and reaches the admin` |
| A1.7 | Given the organizer is on the login page, when they type a wrong password, then they are told « Mot de passe incorrect », the field is emptied and they stay on the login page. | `A1.7 organizer stays on the login page with a wrong password` |
| A1.8 | Given a tab that holds no session, when the organizer opens an event page (with a query string), then they are asked for the password without being told the session expired; once logged in, they are back on that exact page, query string included. | `A1.8 organizer opening an admin page without a session comes back to it after login` |
| A1.9 | Given the organizer is on an event page and their session token is no longer accepted, when they reload it, then they are sent to the login page with « Votre session a expiré, reconnectez-vous »; once logged in again, they are back on the event page. | `A1.9 organizer whose session is refused while reading an event logs in again and comes back to it` |
| A1.10 | Given the organizer's session token is no longer accepted, when they prepare an event, then they are sent to the login page with « Votre session a expiré, reconnectez-vous »; once logged in again, they are back on « Nouvel événement ». | `A1.10 organizer whose session is refused while preparing an event logs in again and comes back to the form` |
| A1.11 | Given the organizer is logged in, when they click « Se déconnecter », then they are on the login page, and opening an event page asks for the password again. | `A1.11 organizer who logged out is asked for the password again on an admin page` |

**Other guarantees.** The HTTP contract ([api.md](api.md)): `EventApiTest` (201, 400 with every error code, malformed date, 401 without a session, 404) and `OrganizerSessionApiTest` (password, 12-hour expiry, expired, tampered, foreign-signed, scope-less, expiry-less or malformed token). Persistence: `EventRepositoryContract`, run by `JooqEventRepositoryTest` (PostgreSQL) and `InMemoryEventRepositoryTest`. Screens (Vitest): `LoginPage.test.tsx`, `NewEventPage.test.tsx` (refusals under each field, amount typed that is not one: « Montant invalide »), `EventPage.test.tsx`, `RequireOrganizer.test.tsx`, `AdminLayout.test.tsx`, `http.test.tsx` (session token), `euros.test.ts` (cash float typed in euros).
