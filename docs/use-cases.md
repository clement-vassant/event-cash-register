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
