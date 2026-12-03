# Use cases

The living spec of each shipped use case, written in the ubiquitous language of the code (class, use case and error names, glossary terms in [glossary.md](glossary.md)). French appears only for on-screen labels, quoted (« Nouvel événement »).

A use case is shipped when its tests pass. For each use case, this file says what the implementation must do: the business rules and the expected behaviours, as Given / When / Then scenarios in business terms. It does not name tests: each behaviour must be covered by a test at the right level (use case, integration, repository, screen or end-to-end), and the tests are found in the code.

## UC1. Prepare an event (`PrepareAnEvent`)

**What it does.** The organizer prepares an `Event` before the big day: its `EventName`, `EventDate`, `CashFloat` and the `VolunteerAccessCode` volunteers will type on their phones. The event is born as an `EventInPreparation` (status `IN_PREPARATION`, « En préparation » on screen), with an empty menu. The organizer then lands on the event page, read through `ShowAnEvent` (`EventView`), which shows all of this, volunteer access code included. The volunteer access code need not be unique across events: the till link carries the `EventId`.

**Who.** The organizer, with a valid organizer session token (a JWT with the `ORGANIZER` scope, valid 12 hours, obtained with the single password `ORGANIZER_PASSWORD`). Without one, the API answers 401; the front forgets the token, sends the organizer to the login page (« Votre session a expiré, reconnectez-vous » if a token was refused), then back to the requested page.

**Business rules.** Every refusal is reported at once (`EventPreparationError`, accumulated in `EventInPreparation.prepare()`), so the form shows each one under its field, and no event is saved.

| Rule | Refusal |
|---|---|
| The event name is not blank once trimmed, and is saved without its surrounding spaces | `EmptyEventName` |
| The event name is 80 characters at most, counted in characters (not UTF-16 units) | `EventNameTooLong` |
| The cash float is 0 or more, in cents | `NegativeCashFloat` |
| The volunteer access code is 4 to 6 digits, leading zeros kept | `InvalidVolunteerAccessCode` |
| A past event date is accepted (a malformed date is a 400 when reading the request, not a business refusal) | — |
| The volunteer access code never shows in its text form (logs) | — |
| Showing an unknown event (`ShowAnEvent`) is refused | `EventNotFound` (`EventLookupError`) |

**Expected behaviours.**

- Given valid details, when the organizer prepares an event, then an `EventInPreparation` is saved with its name, date, cash float and volunteer access code, under an `EventId` of its own.
- Given an event name of exactly 80 characters, even 80 emoji that each take two UTF-16 units, when the organizer prepares the event, then it is accepted; at 81 characters, it is refused.
- Given a cash float of 0, a past date or a volunteer access code with a leading zero (« 0482 »), when the organizer prepares the event, then it is accepted, and the code keeps its leading zero.
- Given a blank name, an access code « 12 » and a negative cash float, when the organizer prepares the event, then every refusal is reported at once and no event is saved.
- Given the organizer is logged in to the admin, when they fill in « Nouvel événement » (name, 14/06/2027, « 150,00 », code 4821) and click « Préparer l'événement », then they land on the event page: « En préparation », « lundi 14 juin 2027 », « 150,00 € » and an empty « Carte » (« Aucun article sur la carte pour l'instant. »).
- Given the organizer is logged in, when they prepare an event with a cash float of « -10,00 », then the form shows « Le fond de caisse ne peut pas être négatif. » and no event is created.
- Given the organizer is logged in, when they leave the name empty and type the access code « 12 », then both fields show their message at the same time (« Le nom de l'événement est obligatoire. », « Le code d'accès doit contenir 4 à 6 chiffres. »), the other fields show none, and every value typed is kept.
- Given the organizer leaves the cash float empty or types something that is not an amount, when they confirm, then the field shows « Montant invalide » and nothing is sent to the API.
- Given the organizer leaves the date empty, when they confirm, then the API cannot read the request (400, no business refusal) and the date field shows « Date invalide ».
- Given the organizer has prepared an event with the code 4821, when they open the event page, then they find « Code d'accès bénévoles » 4821 there, in clear.
- Given an unknown `EventId`, when the organizer opens its event page, then the event is not found (`EventNotFound`, 404) and the page shows « Événement introuvable », with a link « Préparer un nouvel événement ».
- Given a visitor who is not logged in, when they open « Nouvel événement », then they are sent to the login page.

### Organizer login

Not a use case class of its own: the organizer session token guards UC1.

- Given the organizer is on the login page, when they type the organizer password, then they reach the admin on « Nouvel événement », with « Se déconnecter », and hold a session token valid 12 hours.
- Given the organizer is on the login page, when they type a wrong password, then they are told « Mot de passe incorrect », the field is emptied and they stay on the login page.
- Given a session token that is expired, tampered with, signed by someone else, without the `ORGANIZER` scope, without an expiry or malformed, when it reaches the API, then the API refuses it (401).
- Given a tab that holds no session, when the organizer opens an event page (with a query string), then they are asked for the password without being told the session expired; once logged in, they are back on that exact page, query string included.
- Given the organizer is on an event page and their session token is no longer accepted, when they reload it, then they are sent to the login page with « Votre session a expiré, reconnectez-vous »; once logged in again, they are back on the event page.
- Given the organizer's session token is no longer accepted, when they prepare an event, then they are sent to the login page with « Votre session a expiré, reconnectez-vous »; once logged in again, they are back on « Nouvel événement ».
- Given the organizer is logged in, when they click « Se déconnecter », then they are on the login page, and opening an event page asks for the password again.
