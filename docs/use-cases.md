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


## UC2. Compose the menu (`AddAMenuItem`, `ReviseAMenuItem`, `RemoveAMenuItem`)

**What it does.** While the `Event` is an `EventInPreparation`, the organizer composes its `Menu` from the event page (« Carte »). They add a `MenuItem` (« Ajouter un article »): its `MenuItemName`, its `Category` (`DRINK` « Boissons » or `FOOD` « Nourriture »), its `Price` and whether it is `servedInCup` (« Servi en gobelet »). They revise an item in its row (« Modifier »): a revision replaces the whole item, which keeps its `MenuItemId` and its place on the menu. They remove an item (« Retirer ») after confirming « Retirer « … » de la carte ? ». Items are shown in the order they were added, which will be the order of the till; the add form keeps the category and the cup choice for the next item. The menu is read through `ShowAnEvent` (`EventView`). The menu frozen when the stand opens and items sold out during service come with opening the stand (UC4) and closing it (UC10).

**Who.** The organizer, with a valid organizer session token, as in UC1. Without one, the API answers 401; the front forgets the token, sends the organizer to the login page, then back to the event page.

**Business rules.** Input refusals on the name and the price are reported at once (`MenuError`), and come before the check of the names already on the menu. Every change starts from the menu as it is saved. The front only checks that the price typed is an amount (« Montant invalide »); everything else is decided by the API ([api.md](api.md)).

| Rule | Refusal (error type) |
|---|---|
| The item name is not blank once trimmed | `EmptyMenuItemName` |
| The item name is 40 characters at most, counted in characters (not UTF-16 units) | `MenuItemNameTooLong` |
| The item name is saved trimmed, inner runs of spaces reduced to one, in its composed Unicode form, with the case as typed | — |
| The price is strictly above 0, in cents | `InvalidPrice` |
| The item name is unique on the menu, ignoring case, spaces and Unicode form; accents count (« Crêpe » and « Crepe » are two items). A revised item may keep its own name or change only its case; the name of a removed item is free again; two events may each have an item of the same name | `MenuItemNameAlreadyTaken` |
| An added item goes after the items already on the menu; a revised item keeps its place | — |
| The item to revise or remove is on the menu | `MenuItemNotFound` |
| The event exists | `EventNotFound` |
| A change is refused if another organizer saved the same event between its read and its save | `EventChangedMeanwhile` |

**Expected behaviours.**

- Given an event in preparation with an empty menu, when the organizer adds « Limonade 25 cl », « Boissons », « 2,00 », served in a cup, then the item appears in « Boissons » at « 2,00 € » with the cup tag.
- Given a menu that already holds items, when the organizer adds one, then it comes after them, with its own id.
- Given an empty name and a price of « 0,00 », when the organizer adds the item, then both refusals are shown at once and nothing is saved.
- Given an empty name and a name already on the menu, when the organizer adds the item, then only the empty name is refused: the input is checked before the names on the menu.
- Given a name of 40 characters, when the organizer adds the item, then it is accepted; with 41 characters, it is refused (`MenuItemNameTooLong`).
- Given a price of 0,01 €, when the organizer adds the item, then it is accepted; at « 0,00 », it is refused with « Le prix doit être supérieur à 0,00 €. ».
- Given a name typed with spaces around it, runs of spaces inside, in decomposed Unicode form, when the organizer adds the item, then it is saved trimmed, with single spaces, composed, in the case typed.
- Given a menu holding « Limonade 25 cl », when the organizer adds « Limonade 25 cl », « limonade 25 CL » or « Limonade  25 cl », then the name is refused with « Un article porte déjà ce nom sur la carte. » and the menu is unchanged, also once the page is reloaded.
- Given a menu holding « Crepe », when the organizer adds « Crêpe », then it is accepted.
- Given a menu holding « Cafe creme » and « Limonade 25 cl », when the organizer revises « Cafe creme » into « Café crème » at « 2,50 », then the item keeps its place and shows the new name and price, also once the page is reloaded.
- Given an item, when the organizer revises its category and cup choice, then both change.
- Given an item, when the organizer revises it keeping its own name, or changing only its case, then the revision is accepted.
- Given two items, when the organizer renames one with the name of the other, then the revision is refused (`MenuItemNameAlreadyTaken`); an empty name, a name too long or a price of 0 are refused as when adding.
- Given an item, when the organizer removes it after confirming, then it leaves the menu; once the last item is removed, the menu is empty; its name can be used again.
- Given an item, when the organizer cancels a revision or a removal, then nothing changes.
- Given an item no longer on the menu, when the organizer revises or removes it, then the change is refused (`MenuItemNotFound`): the screen shows « Cet article n'est plus sur la carte. » and reloads the menu.
- Given an unknown event, when the organizer adds, revises or removes an item, then the change is refused (`EventNotFound`).
- Given another organizer saved a change of the same event meanwhile, when the organizer adds, revises or removes an item, then the change is refused (`EventChangedMeanwhile`): the screen shows « La carte a été modifiée entre-temps. Vérifiez-la puis recommencez. » and reloads the menu.
- Given no valid organizer session, when someone adds, revises or removes an item, then the API answers 401 and the front sends them to the login page.

An item sold out during service comes with opening the stand (UC4).
