# Use cases livrés

Chaque use case est livré quand ses tests passent. Les noms de tests cités sont ceux du code.

## UC1. Préparer un événement

**Ce qu'il permet.** L'organisateur crée l'événement avant le jour J : nom, date, fond de caisse et code d'accès que les bénévoles taperont sur leur téléphone. L'événement naît en préparation, avec une carte vide. L'organisateur arrive ensuite sur la page de l'événement, où il retrouve ces informations, code d'accès compris.

**Qui.** L'organisateur, connecté avec le mot de passe unique `ORGANIZER_PASSWORD`. Sans session, l'API répond 401 et le front renvoie vers la page de connexion.

**Règles et refus métier.** Toutes les erreurs sont renvoyées à la fois, pour que le formulaire les affiche sous chaque champ.

| Champ | Règle | Refus |
|---|---|---|
| Nom | non vide une fois les espaces retirés, 80 caractères au plus | `EmptyEventName`, `EventNameTooLong` |
| Date | date valide ; une date passée est acceptée | aucun refus métier : une date mal formée est un 400 de lecture de la requête |
| Fond de caisse | 0 € ou plus, en centimes | `NegativeCashFloat` |
| Code d'accès bénévoles | 4 à 6 chiffres, zéro initial conservé | `InvalidVolunteerAccessCode` |

Le code d'accès n'est pas unique d'un événement à l'autre : le lien de caisse porte l'identifiant de l'événement. Relire un événement inconnu renvoie `EventNotFound` (404). Le contrat d'API est dans [api.md](api.md).

**Tests qui le prouvent.**

- Use case `PrepareAnEventTest` : `should prepare an event with an empty menu`, `should give each prepared event its own id`, `should report every invalid field at once`, `should accept an empty cash float`, `should refuse a negative cash float`, `should refuse an event without a name`, `should refuse an event name longer than 80 characters`, `should accept an event name of exactly 80 characters`, `should count the event name length in characters rather than in UTF-16 units`, `should save the event name without its surrounding spaces`, `should refuse an invalid volunteer access code`, `should accept a volunteer access code of 4 to 6 digits`, `should keep the leading zero of a volunteer access code`, `should accept a past event date`.
- Domaine `VolunteerAccessCodeTest` : `should not reveal the volunteer access code in its text form`.
- API `EventApiTest` : `should prepare an event and return its id`, un test par code d'erreur, `should return every error code at once`, `should refuse a malformed event date`, `should refuse to prepare an event without an organizer session`, `should show a prepared event in preparation with its volunteer access code and an empty menu`, `should find no event for an unknown id`, `should refuse to show an event without an organizer session`.
- API `OrganizerSessionApiTest` : `should log in the organizer with the right password`, `should refuse a wrong password`, `should refuse an empty password`, `should not log in the organizer after a wrong password`, `should tell a visitor that no organizer is logged in`, `should log out the organizer`.
- Repository `EventRepositoryContract` (PostgreSQL et mémoire) : `should save and reload an event in preparation`, `should reload an event with an empty cash float and a past date`, `should reload the volunteer access code with its leading zero`, `should reload an event name of 80 characters outside the ASCII range`, `should find no event for an unknown id`.
- Écrans (Vitest) : `LoginPage.test.tsx`, `NewEventPage.test.tsx`, `EventPage.test.tsx`, `RequireOrganizer.test.tsx`, `AdminLayout.test.tsx`, `http.test.tsx` (jeton XSRF), `euros.test.ts` (saisie du fond de caisse).

## UC2. Composer la carte

**Ce qu'il permet.** Tant que l'événement est en préparation, l'organisateur compose la carte depuis la page de l'événement : il ajoute un article (nom, catégorie Boissons ou Nourriture, prix, servi en gobelet ou non), le modifie dans sa ligne ou le retire après confirmation. Les articles s'affichent dans l'ordre où ils ont été ajoutés, qui sera celui de la caisse. Le formulaire d'ajout garde la catégorie et le choix du gobelet pour l'article suivant. Une fois la buvette ouverte ou clôturée, la carte s'affiche en lecture seule, avec les articles en rupture marqués « En rupture ».

Pendant le service, un article peut être marqué en rupture puis remis en vente : il reste sur la carte, à son prix. L'API le permet déjà ; l'écran qui s'en sert viendra avec la caisse des bénévoles.

**Qui.** L'organisateur, connecté. Sans session, l'API répond 401 et le front renvoie vers la page de connexion.

**Règles et refus métier.** Les erreurs de saisie (nom et prix) sont renvoyées à la fois et passent avant le contrôle des noms déjà sur la carte.

| Règle | Refus |
|---|---|
| Nom non vide une fois les espaces retirés ; les espaces répétés à l'intérieur sont réduits à un seul, la casse saisie est gardée | `EmptyMenuItemName` |
| Nom de 40 caractères au plus | `MenuItemNameTooLong` |
| Prix strictement supérieur à 0 €, en centimes | `InvalidPrice` |
| Nom unique sur la carte, sans tenir compte de la casse ni des espaces ; les accents comptent (« Crêpe » et « Crepe » sont deux articles). Un article modifié peut garder son nom ou n'en changer que la casse ; le nom d'un article retiré redevient libre. Deux événements peuvent avoir un article du même nom | `MenuItemNameAlreadyTaken` |
| Ajouter, modifier ou retirer un article seulement en préparation : les prix sont figés dès l'ouverture | `MenuNoLongerRevisable` |
| Marquer en rupture ou remettre en vente seulement buvette ouverte ; le refaire ne change rien et ne renvoie pas d'erreur, pour que deux bénévoles puissent toucher le même article en même temps | `BarNotOpen` |
| L'article et l'événement doivent exister | `MenuItemNotFound`, `EventNotFound` |

Une modification remplace tout l'article, qui garde sa place sur la carte. Le front ne vérifie que le format du prix (« Montant invalide ») ; tout le reste est décidé par l'API. Le contrat d'API est dans [api.md](api.md).

**Tests qui le prouvent.**

- Use case `AddAMenuItemTest` : `should add an item to the menu`, `should give each added item its own id`, `should add an item after the items already on the menu`, `should report an empty name and an invalid price at once`, `should refuse an item priced at zero`, `should accept an item priced at one cent`, `should refuse an item without a name`, `should refuse an item name longer than 40 characters`, `should accept an item name of exactly 40 characters`, `should count the item name length in characters rather than in UTF-16 units`, `should trim spaces around the item name`, `should reduce a run of spaces inside the item name to a single space`, `should keep the case of the item name as typed`, `should store the item name in its composed Unicode form`, `should refuse an item already on the menu`, `should refuse an item whose name differs only by case`, `should refuse an item whose name differs only by spaces`, `should treat a name typed in two Unicode forms as the same item`, `should accept a name that differs only by its accents`, `should check the input before the names already on the menu`, `should refuse to add an item once the bar is open`, `should refuse to add an item once the bar is closed`, `should refuse to add an item to an unknown event`.
- Use case `ReviseAMenuItemTest` : `should revise an item while in preparation`, `should revise the category and the cup of an item`, `should keep the place of a revised item on the menu`, `should let an item keep its own name when revised`, `should let an item change only the case of its name`, `should normalise the revised name like an added one`, `should refuse a revision to a name already on the menu`, `should refuse a revision priced at zero`, `should refuse a revision without a name`, `should refuse a revised name longer than 40 characters`, `should report an empty name and an invalid price of a revision at once`, `should refuse to revise an unknown item`, `should refuse to revise an item of an unknown event`, `should lock prices once the bar is open`, `should refuse any menu change once the bar is closed`.
- Use case `RemoveAMenuItemTest` : `should remove an item while in preparation`, `should leave an empty menu once its last item is removed`, `should accept the name of a removed item again`, `should refuse to remove an unknown item`, `should refuse to remove an item once the bar is open`, `should refuse to remove an item once the bar is closed`, `should refuse to remove an item of an unknown event`.
- Use case `MarkAMenuItemSoldOutTest` : `should hide a sold out item from the till`, `should keep a sold out item on the menu at its price`, `should mark several items sold out`, `should keep a sold out item sold out when marked again`, `should refuse to mark an unknown item sold out`, `should refuse to mark an item sold out before the bar opens`, `should refuse to mark an item sold out once the bar is closed`, `should refuse to mark an item sold out on an unknown event`.
- Use case `PutAMenuItemBackOnSaleTest` : `should put a sold out item back on sale`, `should leave the other sold out items sold out`, `should leave an item on sale when put back on sale again`, `should refuse to put an unknown item back on sale`, `should refuse to put an item back on sale before the bar opens`, `should refuse to put an item back on sale once the bar is closed`, `should refuse to put an item back on sale on an unknown event`.
- API `MenuApiTest` : `should add an item to the menu and return its id`, `should show the added item on the event page, on sale`, un test par code d'erreur, `should return every error code at once`, `should refuse an unknown category`, `should revise an item and show it under the same id`, `should lock prices once the bar is open`, `should remove an item from the menu`, `should show a sold out item on the event page`, `should put a sold out item back on sale`, `should accept marking a sold out item sold out again`, `should show the menu in order of addition`, et un test sans session organisateur par route.
- Repository `EventRepositoryContract` (PostgreSQL et mémoire) : `should reload an event with its menu in order`, `should reload an item name of 40 characters outside the ASCII range`, `should reload a revised item at its place`, `should forget a removed item on save`, `should forget every item when the last one is removed`, `should add an item after the remaining ones once another was removed`, `should accept a new item named like a removed one`, `should let two events have an item of the same name`, `should reload an open event with its sold out items`, `should reload an item put back on sale`, `should reload an event that moved from preparation to open`, `should reload a closed event`.
- Lecture `JooqEventQueryServiceTest` : `should show the menu of an event in preparation in order of addition`, `should show the menu with each item's price, cup and sold out flag`, `should show a closed event with its menu`, `should show only the menu of the requested event`, `should find no event for an unknown id`.
- Écrans (Vitest) : `MenuSection.test.tsx` (affichage, ajout, modification, retrait, carte devenue non modifiable ou événement disparu entre-temps), `euros.test.ts` (`formatCentsForInput`, prix repris dans le formulaire de modification).
