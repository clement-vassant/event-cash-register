# Use cases

The living spec of each shipped use case, written in the ubiquitous language of the code (class, use case and error names, glossary terms in [glossary.md](glossary.md)). French appears only for on-screen labels, quoted (« Nouvel événement »).

A use case is shipped when its tests pass. For each use case, this file says what the implementation must do: the business rules and the expected behaviours, as Given / When / Then scenarios in business terms. It does not name tests: each behaviour must be covered by a test at the right level (use case, integration, repository, screen or end-to-end), and the tests are found in the code.

## UC1. Prepare an event (`PrepareAnEvent`)

**What it does.** The organizer prepares an `Event` before the big day: its `EventName`, `EventDate`, `CashFloat` and the `VolunteerAccessCode` volunteers will type on their phones. The event is born as an `EventInPreparation` (status `IN_PREPARATION`, « En préparation » on screen), with an empty menu. The organizer then lands on the event page, read through `ShowAnEvent` (`EventView`), which shows all of this, volunteer access code included. The volunteer access code need not be unique across events: the till link carries the `EventId`.

**Who.** The organizer, with a valid organizer session token (a JWT with the `ORGANIZER` scope whose subject is their `OrganizationId`, valid 12 hours, obtained with the password `ORGANIZER_PASSWORD`). Without one, the API answers 401; the front forgets the token, sends the organizer to the login page (« Votre session a expiré, reconnectez-vous » if a token was refused), then back to the requested page.

**Business rules.** Every refusal is reported at once (checked together in `EventInPreparation.prepare()`), so the form shows each one under its field, and no event is saved.

| Rule | Refusal |
|---|---|
| The event name is not blank once trimmed, and is saved without its surrounding spaces | `EmptyEventName` |
| The event name is 80 characters at most, counted in characters (not UTF-16 units) | `EventNameTooLong` |
| The cash float is 0 or more, in cents | `NegativeCashFloat` |
| The volunteer access code is 4 to 6 digits, leading zeros kept | `InvalidVolunteerAccessCode` |
| A past event date is accepted (a malformed date is a 400 when reading the request, not a business refusal) | — |
| The volunteer access code never shows in its text form (logs) | — |
| Showing an unknown event (`ShowAnEvent`) is refused | `EventNotFound` |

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
- Given valid details, when the organizer prepares an event, then the answer carries its `EventId` and the link to show it (`self`), and the event page opens on that event.
- Given an unknown `EventId`, when the organizer opens its event page, then the event is not found (`EventNotFound`, 404) and the page shows « Événement introuvable », with a link « Retour à mes événements ».
- Given a visitor who is not logged in, when they open « Nouvel événement », then they are sent to the login page.

### Organizer login

Not a use case class of its own: the organizer session token guards UC1.

- Given the organizer is on the login page, when they type the organizer password, then they reach the admin on « Mes événements », with « Se déconnecter », and hold a session token valid 12 hours.
- Given the organizer is on the login page, when they type a wrong password, then they are told « Mot de passe incorrect », the field is emptied and they stay on the login page.
- Given a session token that is expired, tampered with, signed by someone else, without the `ORGANIZER` scope, without an expiry or malformed, when it reaches the API, then the API refuses it (401).
- Given a tab that holds no session, when the organizer opens an event page (with a query string), then they are asked for the password without being told the session expired; once logged in, they are back on that exact page, query string included.
- Given the organizer is on an event page and their session token is no longer accepted, when they reload it, then they are sent to the login page with « Votre session a expiré, reconnectez-vous »; once logged in again, they are back on the event page.
- Given the organizer's session token is no longer accepted, when they prepare an event, then they are sent to the login page with « Votre session a expiré, reconnectez-vous »; once logged in again, they are back on « Nouvel événement ».
- Given the organizer is logged in, when they click « Se déconnecter », then they are on the login page, and opening an event page asks for the password again.

## UC2. Compose the menu (`AddAMenuItem`, `ReviseAMenuItem`, `RemoveAMenuItem`)

**What it does.** While the `Event` is an `EventInPreparation`, the organizer composes its `Menu` from the event page (« Carte »). They add a `MenuItem` (« Ajouter un article »): its `MenuItemName`, its `Category` (`DRINK` « Boissons » or `FOOD` « Nourriture »), and its `Price`. They revise an item in its row (« Modifier »): a revision replaces the whole item, which keeps its `MenuItemId` and its place on the menu. They remove an item (« Retirer ») after confirming « Retirer « … » de la carte ? ». Items are shown in the order they were added, which will be the order of the till; the add form keeps the category for the next item. The menu is read through `ShowAnEvent` (`EventView`), which loads the `Event` aggregate and carries its `availableActions`: `ADD_A_MENU_ITEM` on the event, `REVISE_A_MENU_ITEM` and `REMOVE_A_MENU_ITEM` on each item. The API turns them into links (`addAMenuItem`, `reviseAMenuItem`, `removeAMenuItem`), and the screen follows them: it shows the add form, « Modifier » and « Retirer » only when their link is there. The menu frozen when the stand opens and items sold out during service come with opening the stand (UC4) and closing it (UC10).

**Who.** The organizer, with a valid organizer session token, as in UC1. Without one, the API answers 401; the front forgets the token, sends the organizer to the login page, then back to the event page.

**Business rules.** The event is read first, so an unknown event is refused as `EventNotFound` whatever the input. The event then checks the item as typed: input refusals on the name and the price are reported at once, and come before the check of the names already on the menu. Every change starts from the menu as it is saved. The front only checks that the price typed is an amount (« Montant invalide »); everything else is decided by the API ([api.md](api.md)).

| Rule | Refusal (error type) |
|---|---|
| The item name is not blank once trimmed | `EmptyMenuItemName` |
| The item name is 40 characters at most, counted in characters (not UTF-16 units) | `MenuItemNameTooLong` |
| The item name is saved trimmed, inner runs of spaces reduced to one, in its composed Unicode form, with the case as typed | — |
| The price is strictly above 0, in cents | `InvalidPrice` |
| The item name is unique on the menu, ignoring case, spaces and Unicode form; accents count (« Crêpe » and « Crepe » are two items). A revised item may keep its own name or change only its case; the name of a removed item is free again; two events may each have an item of the same name | `MenuItemNameAlreadyTaken` |
| An added item goes after the items already on the menu; a revised item keeps its place | — |
| The item to revise or remove is on the menu | `MenuItemNotFound` |
| The menu can be composed only while the event is an `EventInPreparation`: only that state offers `ADD_A_MENU_ITEM`, `REVISE_A_MENU_ITEM` and `REMOVE_A_MENU_ITEM`, and only that state has `addAMenuItem`, `reviseAMenuItem` and `removeAMenuItem` | — |
| The event exists | `EventNotFound` |
| A change is refused if another organizer saved the same event between its read and its save | `EventChangedMeanwhile` |

**Expected behaviours.**

- Given an event in preparation, when the organizer shows it, then the event offers `ADD_A_MENU_ITEM` and each of its items offers `REVISE_A_MENU_ITEM` and `REMOVE_A_MENU_ITEM`; the event page shows « Ajouter un article » and, on each item, « Modifier » and « Retirer ».
- Given an event whose add action is not offered, when the organizer opens its page, then there is no « Ajouter un article » form; given an item whose revise or remove action is not offered, then its row has no « Modifier » or no « Retirer » button.
- Given an event in preparation with an empty menu, when the organizer adds « Limonade 25 cl », « Boissons », « 2,00 », then the item appears on the menu at « 2,00 € », tagged « Boissons », and the screen confirms « « Limonade 25 cl » ajouté à la carte. »; the add form keeps « Boissons » for the next item, with an empty name and price.
- Given a menu that already holds items, when the organizer adds one, then it comes after them, with its own id.
- Given an empty name and a price of « 0,00 », when the organizer adds the item, then both refusals are shown at once and nothing is saved.
- Given an empty name and a name already on the menu, when the organizer adds the item, then only the empty name is refused: the input is checked before the names on the menu.
- Given a name of 40 characters, when the organizer adds the item, then it is accepted; with 41 characters, it is refused (`MenuItemNameTooLong`).
- Given a price of 0,01 €, when the organizer adds the item, then it is accepted; at « 0,00 », it is refused with « Le prix doit être supérieur à 0,00 €. ».
- Given a name typed with spaces around it, runs of spaces inside, in decomposed Unicode form, when the organizer adds the item, then it is saved trimmed, with single spaces, composed, in the case typed.
- Given a menu holding « Limonade 25 cl », when the organizer adds « Limonade 25 cl », « limonade 25 CL » or « Limonade  25 cl », then the name is refused with « Un article porte déjà ce nom sur la carte. » and the menu is unchanged, also once the page is reloaded.
- Given a menu holding « Crepe », when the organizer adds « Crêpe », then it is accepted.
- Given a menu holding « Cafe creme » and « Limonade 25 cl », when the organizer revises « Cafe creme » into « Café crème » at « 2,50 », then the item keeps its place and shows the new name and price, also once the page is reloaded.
- Given an item, when the organizer revises its category, then it changes.
- Given an item, when the organizer revises it keeping its own name, or changing only its case, then the revision is accepted.
- Given two items, when the organizer renames one with the name of the other, then the revision is refused (`MenuItemNameAlreadyTaken`); an empty name, a name too long or a price of 0 are refused as when adding.
- Given an item, when the organizer removes it after confirming, then it leaves the menu; once the last item is removed, the menu is empty; its name can be used again.
- Given an item, when the organizer cancels a revision or a removal, then nothing changes.
- Given an item no longer on the menu, when the organizer revises or removes it, then the change is refused (`MenuItemNotFound`): the screen shows « Cet article n'est plus sur la carte. » and reloads the menu.
- Given an unknown event, when the organizer adds, revises or removes an item, then the change is refused (`EventNotFound`), and the page reads the event again and shows « Événement introuvable ».
- Given another organizer saved a change of the same event meanwhile, when the organizer adds, revises or removes an item, then the change is refused (`EventChangedMeanwhile`): the screen shows « La carte a été modifiée entre-temps. Vérifiez-la puis recommencez. » and reloads the menu.
- Given the server cannot be reached, when the organizer adds, revises or removes an item, then the screen shows « Impossible de joindre le serveur. Réessayez. » and keeps what was typed.
- Given no valid organizer session, when someone adds, revises or removes an item, then the API answers 401 and the front sends them to the login page.

An item sold out during service comes with opening the stand (UC4).

## UC3. Set the cup deposit (`SetTheCupDeposit`)

**What it does.** On these events, a customer takes a reusable cup, pays a deposit for it and gets the deposit back when they return the cup. The deposit is the same for every cup of the event, so the `Event` carries one `CupDeposit` (« Consigne gobelet »), not each `MenuItem`. While the event is an `EventInPreparation`, the organizer sets it from the event page, where it shows under « Carte » (« Consigne gobelet », « Modifier »). Lending cups is optional: a new event has a cup deposit of 0, which means the stand does not lend cups (« Consigne gobelet : aucune »). The cup deposit is read through `ShowAnEvent` (`EventView`), which carries the action `SET_THE_CUP_DEPOSIT` while the event is in preparation; the API turns it into the link `setTheCupDeposit`, and the screen shows « Modifier » only when that link is there. The cup deposit is frozen when the stand opens, like the prices (UC4). The number of cups a customer takes is typed by the volunteer on each order, 0 included (UC5); returning cups is UC8.

**Who.** The organizer, with a valid organizer session token, as in UC1. Without one, the API answers 401 and the front sends the organizer to the login page, then back to the event page.

**Business rules.** The front only checks that the amount typed is an amount (« Montant invalide »); everything else is decided by the API.

| Rule | Refusal (error type) |
|---|---|
| The cup deposit is 0 or more. It is usually a round amount (1 € or 2 €), typed in euros (« 1 » or « 1,00 »); it is kept in cents, like every amount | `NegativeCupDeposit` |
| A new event has a cup deposit of 0: the stand does not lend cups | — |
| A cup deposit of 0 means the stand does not lend cups (`lendsCups()` is false); above 0, it lends them. The screen shows « aucune » from `lendsCups`, it never compares the amount to 0 itself | — |
| Setting the cup deposit replaces it, whatever its previous amount; setting the same amount again is accepted and counts as a change | — |
| The cup deposit can be set only while the event is an `EventInPreparation`: only that state offers `SET_THE_CUP_DEPOSIT`, and only that state has `setTheCupDeposit` | — |
| The event exists; it is read before the amount is checked, so a negative cup deposit on an unknown event is refused as `EventNotFound` | `EventNotFound` |
| A change is refused if another organizer saved the same event between its read and its save | `EventChangedMeanwhile` |

**Expected behaviours.**

- Given a new event in preparation, when the organizer shows it, then its cup deposit is 0, the event offers `SET_THE_CUP_DEPOSIT`, and the event page shows « Consigne gobelet : aucune » under « Carte », with « Modifier ».
- Given an event whose `SET_THE_CUP_DEPOSIT` action is not offered, when the organizer opens its page, then « Consigne gobelet » has no « Modifier » button.
- Given an event in preparation with a cup deposit of 0, when the organizer sets it to « 1,00 », then the event page shows « Consigne gobelet : 1,00 € », also once the page is reloaded, and the screen confirms « Consigne gobelet enregistrée. ».
- Given a cup deposit of « 1,00 », when the organizer sets it to « 2 », then it shows « 2,00 € ».
- Given a cup deposit of « 1,00 », when the organizer sets it to « 0 », then the stand no longer lends cups: the page shows « Consigne gobelet : aucune ».
- Given an event in preparation, when the organizer sets the cup deposit to « -1,00 », then it is refused (`NegativeCupDeposit`) with « La consigne ne peut pas être négative. » and the cup deposit is unchanged.
- Given the organizer leaves the amount empty or types something that is not an amount, when they confirm, then the field shows « Montant invalide » and nothing is sent to the API.
- Given the organizer is changing the cup deposit, when they cancel, then nothing changes.
- Given an unknown event, when the organizer sets its cup deposit, then the change is refused (`EventNotFound`), and the page reads the event again and shows « Événement introuvable ».
- Given an unknown event, when someone sets its cup deposit to a negative amount, then the change is refused as `EventNotFound`, not `NegativeCupDeposit`.
- Given another organizer saved a change of the same event meanwhile, when the organizer sets the cup deposit, then the change is refused (`EventChangedMeanwhile`): the screen shows « L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. » and reloads the event.
- Given the server cannot be reached, when the organizer sets the cup deposit, then the screen shows « Impossible de joindre le serveur. Réessayez. » and keeps what was typed.
- Given no valid organizer session, when someone sets the cup deposit, then the API answers 401 and the front sends them to the login page.

## List my events (`ListMyEvents`)

**What it does.** Every `Event` belongs to an organization (`OrganizationId`), the tenant of the app: an association, for instance. The organizer acts for the organization they logged in to, and only ever sees or changes that organization's events. « Mes événements » lists them, read through `ListMyEvents` (`EventSummaryView`: name, date, status), upcoming events first; each event links to its page (`self`), and the list carries the link `prepareAnEvent`, which the screen shows as « Nouvel événement ». After logging in, the organizer lands on « Mes événements ». For now there is one organization, set when the app is deployed (`ORGANIZATION_ID`); adding organizations and their accounts is a use case of its own.

**Who.** The organizer, with a valid organizer session token whose subject is their `OrganizationId`. Without one, the API answers 401 and the front sends the organizer to the login page, then back to « Mes événements ».

**Business rules.**

| Rule | Refusal (error type) |
|---|---|
| An event belongs for good to the organization it was prepared for | — |
| The organizer sees, shows and changes only their organization's events; another organization's event is refused as if it did not exist, in every use case (`ShowAnEvent`, `AddAMenuItem`, `ReviseAMenuItem`, `RemoveAMenuItem`, `SetTheCupDeposit`) | `EventNotFound` |
| « Mes événements » shows upcoming events first (today included), from the nearest to the furthest, then past events, from the most recent to the oldest; on the same date, by name, then by `EventId`. Past events are not set apart on screen yet | — |
| A session token whose subject is not an `OrganizationId` (an older token included) is refused | 401 |

**Expected behaviours.**

- Given the organizer is logged in, when they prepare an event, then the event belongs to their organization.
- Given today is 04/12/2026 and the organization has « Fête de l'école » (14/06/2027), « Loto » and « Brocante » (both 02/02/2027), « Marché de Noël » (04/12/2026), « Vide-grenier » (01/09/2026) and « Kermesse » (20/06/2026), when the organizer lists their events, then they get « Marché de Noël », « Brocante », « Loto », « Fête de l'école », « Vide-grenier », then « Kermesse », each with its date and status.
- Given another organization has events, when the organizer lists their events, then none of them is listed.
- Given the organization has no event, when the organizer lists their events, then the list is empty.
- Given an event of another organization, when the organizer shows it, then it is refused (`EventNotFound`) and the page shows « Événement introuvable ».
- Given an event of another organization, when the organizer adds, revises or removes one of its menu items or sets its cup deposit, then it is refused (`EventNotFound`) and the event is unchanged.
- Given a session token whose subject is not an `OrganizationId`, when it reaches the API, then the API answers 401.
- Given the organizer is logged in, when they open « Mes événements », then they see each event with its name, its date (« lundi 14 juin 2027 ») and its status (« En préparation »), and clicking an event opens its event page.
- Given the organization has events and the list carries the link `prepareAnEvent`, when the organizer opens « Mes événements », then « Nouvel événement » leads to the event form; without that link, the button is not shown.
- Given the organization has no event yet, when the organizer opens « Mes événements », then the page says « Aucun événement pour l'instant. » with « Préparer un événement », which leads to the event form, instead of « Nouvel événement »; without the link `prepareAnEvent`, neither is shown.
- Given the server cannot be reached, when the organizer opens « Mes événements », then the page shows « Impossible de joindre le serveur. Réessayez. » and offers « Réessayer », which lists the events once the server answers.
- Given the organizer is on an event page or on « Nouvel événement », when they click « Retour à mes événements » in the top bar, then they are back on « Mes événements »; « Mes événements » itself has no such button.
- Given an event opened from « Mes événements », when its page loads, then it follows the event's `self` link from the list.
- Given the organizer logs in, when they reach the admin, then they land on « Mes événements ».
- Given a visitor who is not logged in, when they open « Mes événements », then they are sent to the login page.
