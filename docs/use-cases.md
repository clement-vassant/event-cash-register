# Use cases livrés

Chaque use case est livré quand ses tests passent. Les noms de tests cités sont ceux du code.

## UC1. Préparer un événement

**Ce qu'il permet.** L'organisateur crée l'événement avant le jour J : nom, date, fond de caisse et code d'accès que les bénévoles taperont sur leur téléphone. L'événement naît en préparation, avec une carte vide. L'organisateur arrive ensuite sur la page de l'événement, où il retrouve ces informations, code d'accès compris.

**Qui.** L'organisateur, connecté avec le mot de passe unique `ORGANIZER_PASSWORD`. Sans jeton de session valable (12 heures), l'API répond 401 ; le front oublie le jeton, renvoie vers la page de connexion, puis ramène à la page demandée.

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
- API `OrganizerSessionApiTest` : `should give the organizer a session token expiring in 12 hours for the right password`, `should give the expiry to the second, as the token itself carries it`, `should accept the session token on an organizer route`, `should refuse a wrong password`, `should refuse an empty password`, `should refuse an organizer route without a session token`, `should still accept the session token just before it expires`, `should refuse an expired session token`, `should refuse a tampered session token`, `should refuse a token signed with another secret`, `should refuse a token without the organizer scope`, `should refuse a malformed session token`.
- Repository `EventRepositoryContract` (PostgreSQL et mémoire) : `should save and reload an event in preparation`, `should reload an event with an empty cash float and a past date`, `should reload the volunteer access code with its leading zero`, `should reload an event name of 80 characters outside the ASCII range`, `should find no event for an unknown id`.
- Écrans (Vitest) : `LoginPage.test.tsx`, `NewEventPage.test.tsx`, `EventPage.test.tsx`, `RequireOrganizer.test.tsx`, `AdminLayout.test.tsx`, `http.test.tsx` (jeton de session), `euros.test.ts` (saisie du fond de caisse).

## UC2. Composer la carte

**Ce qu'il permet.** Tant que l'événement est en préparation, l'organisateur compose la carte depuis la page de l'événement : il ajoute un article (nom, catégorie Boissons ou Nourriture, prix, servi en gobelet ou non), le modifie dans sa ligne ou le retire après confirmation. Les articles s'affichent dans l'ordre où ils ont été ajoutés, qui sera celui de la caisse. Le formulaire d'ajout garde la catégorie et le choix du gobelet pour l'article suivant. La carte figée à l'ouverture de la buvette et les articles en rupture pendant le service viendront avec l'ouverture (UC4) et la clôture (UC10).

**Qui.** L'organisateur, connecté. Sans jeton de session valable, l'API répond 401 ; comme pour UC1, le front oublie le jeton, renvoie vers la page de connexion, puis ramène à la page de l'événement.

**Règles et refus métier.** Les erreurs de saisie (nom et prix) sont renvoyées à la fois et passent avant le contrôle des noms déjà sur la carte.

| Règle | Refus |
|---|---|
| Nom non vide une fois les espaces retirés ; les espaces répétés à l'intérieur sont réduits à un seul, la casse saisie est gardée | `EmptyMenuItemName` |
| Nom de 40 caractères au plus | `MenuItemNameTooLong` |
| Prix strictement supérieur à 0 €, en centimes | `InvalidPrice` |
| Nom unique sur la carte, sans tenir compte de la casse ni des espaces ; les accents comptent (« Crêpe » et « Crepe » sont deux articles). Un article modifié peut garder son nom ou n'en changer que la casse ; le nom d'un article retiré redevient libre. Deux événements peuvent avoir un article du même nom | `MenuItemNameAlreadyTaken` |
| L'article et l'événement doivent exister | `MenuItemNotFound`, `EventNotFound` |
| Un changement part de la carte telle qu'elle est enregistrée : si un autre organisateur l'a modifiée entre la lecture et l'enregistrement, il est refusé | `EventChangedMeanwhile` |

Une modification remplace tout l'article, qui garde sa place sur la carte. Le front ne vérifie que le format du prix (« Montant invalide ») ; tout le reste est décidé par l'API. Le contrat d'API est dans [api.md](api.md).

**Tests qui le prouvent.**

- Use case `AddAMenuItemTest` : `should add an item to the menu`, `should give each added item its own id`, `should add an item after the items already on the menu`, `should report an empty name and an invalid price at once`, `should refuse an item priced at zero`, `should accept an item priced at one cent`, `should refuse an item without a name`, `should refuse an item name longer than 40 characters`, `should accept an item name of exactly 40 characters`, `should count the item name length in characters rather than in UTF-16 units`, `should trim spaces around the item name`, `should reduce a run of spaces inside the item name to a single space`, `should keep the case of the item name as typed`, `should store the item name in its composed Unicode form`, `should refuse an item already on the menu`, `should refuse an item whose name differs only by case`, `should refuse an item whose name differs only by spaces`, `should treat a name typed in two Unicode forms as the same item`, `should accept a name that differs only by its accents`, `should check the input before the names already on the menu`, `should refuse to add an item to an unknown event`, `should refuse an item when another organizer changed the menu meanwhile`.
- Use case `ReviseAMenuItemTest` : `should revise an item while in preparation`, `should revise the category and the cup of an item`, `should keep the place of a revised item on the menu`, `should let an item keep its own name when revised`, `should let an item change only the case of its name`, `should normalise the revised name like an added one`, `should refuse a revision to a name already on the menu`, `should refuse a revision priced at zero`, `should refuse a revision without a name`, `should refuse a revised name longer than 40 characters`, `should report an empty name and an invalid price of a revision at once`, `should refuse to revise an unknown item`, `should refuse to revise an item of an unknown event`.
- Use case `RemoveAMenuItemTest` : `should remove an item while in preparation`, `should leave an empty menu once its last item is removed`, `should accept the name of a removed item again`, `should refuse to remove an unknown item`, `should refuse to remove an item of an unknown event`.
- API `MenuApiTest` : `should add an item to the menu and return its id`, `should show the added item on the event page`, un test par code d'erreur, `should return every error code at once`, `should refuse an unknown category`, `should revise an item and show it under the same id`, `should remove an item from the menu`, `should show the menu in order of addition`, et un test sans session organisateur par route.
- Repository `EventRepositoryContract` (PostgreSQL et mémoire) : `should reload an event with its menu in order`, `should reload an item name of 40 characters outside the ASCII range`, `should reload a revised item at its place`, `should forget a removed item on save`, `should forget every item when the last one is removed`, `should add an item after the remaining ones once another was removed`, `should accept a new item named like a removed one`, `should let two events have an item of the same name`, `should refuse to save an event changed since it was read`, `should refuse to save a new event over an existing one`.
- Lecture `JooqEventQueryServiceTest` : `should show the menu of an event in preparation in order of addition`, `should show only the menu of the requested event`, `should find no event for an unknown id`.
- Écrans (Vitest) : `MenuSection.test.tsx` (affichage, ajout, modification, retrait, carte modifiée, article retiré ou événement disparu entre-temps), `euros.test.ts` (`formatCentsForInput`, prix repris dans le formulaire de modification).
