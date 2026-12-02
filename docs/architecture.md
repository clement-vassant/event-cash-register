# Architecture

Le back suit une architecture hexagonale stricte, vérifiée par ArchUnit et jMolecules (`ArchitectureTest`) : `domain` ne dépend ni de Spring ni de jOOQ, `application` porte les use cases, `infrastructure` les adaptateurs. Le front n'a aucune logique métier : il affiche ce que l'API calcule.

## Contextes

Préparation et Encaissement sont deux contextes métier qui partagent l'agrégat `Event`, dans une seule application Spring Boot. Seule la préparation existe dans le code (`application.preparation`).

## Domaine (`domain`)

- Agrégat `Event` (`@AggregateRoot`), une `sealed interface` par état. Seul l'état `EventInPreparation` existe : il naît par la fabrique `EventInPreparation.prepare()`. La carte (`Menu`) arrivera avec sa composition (UC2).
- Objets valeur : `EventId`, `EventName`, `EventDate`, `CashFloat`, `Money`, `VolunteerAccessCode`. Ceux qui ont une règle se créent par `create()`, qui renvoie un `Either`, et se relisent par `hydrate()`. Une règle ArchUnit réserve `hydrate()` au domaine et à `infrastructure.persistence`.
- Erreurs métier : `EventPreparationError` et `EventLookupError` (`domain.error`).

## Application (`application`)

| Use case | Port | Retour |
|---|---|---|
| `PrepareAnEvent` (écriture) | `EventRepository` | `Either<NonEmptyList<EventPreparationError>, EventId>`, erreurs accumulées |
| `ShowAnEvent` (lecture) | `EventQueryService` | `Either<EventNotFound, EventView>` |

Les use cases ne portent pas d'annotation Spring : `UseCaseConfiguration` les déclare comme beans.

## Infrastructure (`infrastructure`)

- Web : `EventController` (`/api/events`) traduit les refus en *problem details* (RFC 9457, `ProblemDetail` de Spring) ; voir [api.md](api.md).
- Sécurité : `SecurityConfiguration` et `OrganizerSessionController` (`/api/organizer/session`) : session Spring Security, mot de passe unique `organizer.password` lu dans `ORGANIZER_PASSWORD` (l'application ne démarre pas sans lui), CSRF en mode SPA, 401 en problem detail (`OrganizerSessionRequired`) plutôt qu'une redirection.
- Persistance : `JooqEventRepository` et `JooqEventQueryService` sur PostgreSQL ; migrations Flyway dans `backend/src/main/resources/db/migration`.

## Base de données

| Table | Colonnes |
|---|---|
| `event` | `id` (UUID), `name` (80 caractères), `date`, `cash_float_cents` (≥ 0), `volunteer_access_code` (en clair, 6 caractères au plus), `status` (`IN_PREPARATION`) |

## Front (`frontend/src`)

| Route | Écran |
|---|---|
| `/admin/login` | Connexion organisateur (`LoginPage`) |
| `/admin/events/new` | Nouvel événement (`NewEventPage`) ; `/` et `/admin` y mènent |
| `/admin/events/:eventId` | Page de l'événement (`EventPage`) |

Les pages `/admin` passent par `RequireOrganizer`, qui renvoie vers la connexion sans session et ramène ensuite à la page demandée. Le fond de caisse saisi en euros (« 150,50 ») est converti en centimes avant l'envoi (`parseEurosToCents`) ; c'est la seule vérification du front, de format (« Montant invalide »).
