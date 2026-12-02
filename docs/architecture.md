# Architecture

Le back suit une architecture hexagonale stricte, vérifiée par ArchUnit et jMolecules (`ArchitectureTest`) : `domain` ne dépend ni de Spring ni de jOOQ, `application` porte les use cases, `infrastructure` les adaptateurs. Le front n'a aucune logique métier : il affiche ce que l'API calcule.

## Contextes

Préparation et Encaissement sont deux contextes métier qui partagent l'agrégat `Event`, dans une seule application Spring Boot. Seule la préparation existe dans le code (`application.preparation`).

## Domaine (`domain`)

- Agrégat `Event` (`@AggregateRoot`), une `sealed interface` avec un type par état : `EventInPreparation`, `OpenEvent` et `ClosedEvent`. `EventInPreparation` naît par la fabrique `EventInPreparation.prepare()`, avec une carte vide ; `OpenEvent` et `ClosedEvent` ne se créent pour l'instant que par `hydrate()`, aucun use case n'ouvrant ni ne clôturant encore la buvette.
- Chaque état ne porte que ce qu'il permet : `EventInPreparation` ajoute, modifie et retire des articles (`addMenuItem`, `reviseMenuItem`, `removeMenuItem`) ; `OpenEvent` marque un article en rupture et le remet en vente (`markItemSoldOut`, `putItemBackOnSale`, idempotents) et garde les articles en rupture dans `soldOut`. Les extensions de `MenuComposition.kt`, sur `Event`, aiguillent selon l'état et renvoient `MenuNoLongerRevisable` ou `BarNotOpen` dans les autres.
- Objets valeur : `EventId`, `EventName`, `EventDate`, `CashFloat`, `Money`, `VolunteerAccessCode`, `MenuItemId`, `MenuItemName`, `Price`, `Category`, `MenuItem`. Ceux qui ont une règle se créent par `create()`, qui renvoie un `Either`, et se relisent par `hydrate()`. Une règle ArchUnit réserve `hydrate()` au domaine et à `infrastructure.persistence`.
- `Menu` : objet valeur qui garde les articles par `MenuItemId` dans l'ordre d'ajout ; il refuse un nom déjà pris (`MenuItemName.isSameNameAs`, sans tenir compte de la casse) et un article inconnu. Une modification garde la place de l'article.
- Erreurs métier : `EventPreparationError`, `EventLookupError` et `MenuError` (`domain.error`) ; `EventNotFound` est à la fois une `EventLookupError` et une `MenuError`.

## Application (`application`)

| Use case | Port | Retour |
|---|---|---|
| `PrepareAnEvent` (écriture) | `EventRepository` | `Either<NonEmptyList<EventPreparationError>, EventId>`, erreurs accumulées |
| `ShowAnEvent` (lecture) | `EventQueryService` | `Either<EventNotFound, EventView>`, carte comprise (`MenuItemView`) |
| `AddAMenuItem` (écriture) | `EventRepository` | `Either<NonEmptyList<MenuError>, MenuItemId>`, erreurs de saisie accumulées |
| `ReviseAMenuItem` (écriture) | `EventRepository` | `Either<NonEmptyList<MenuError>, Unit>`, erreurs de saisie accumulées |
| `RemoveAMenuItem` (écriture) | `EventRepository` | `Either<MenuError, Unit>` |
| `MarkAMenuItemSoldOut` (écriture) | `EventRepository` | `Either<MenuError, Unit>` |
| `PutAMenuItemBackOnSale` (écriture) | `EventRepository` | `Either<MenuError, Unit>` |

Les use cases ne portent pas d'annotation Spring : `UseCaseConfiguration` les déclare comme beans. Les use cases de la carte relisent l'événement entier, appellent l'agrégat puis le sauvent entier : il n'y a pas de repository pour un article seul.

## Infrastructure (`infrastructure`)

- Web : `EventController` (`/api/events`) traduit les refus en *problem details* (RFC 9457, `ProblemDetail` de Spring) ; `MenuController` (`/api/events/{eventId}/menu/items`) traduit les refus en codes d'erreur et en statuts ; voir [api.md](api.md).
- Sécurité : `SecurityConfiguration` et `OrganizerSessionController` (`/api/organizer/session`) : session Spring Security, mot de passe unique `organizer.password` lu dans `ORGANIZER_PASSWORD` (l'application ne démarre pas sans lui), CSRF en mode SPA, 401 en problem detail (`OrganizerSessionRequired`) plutôt qu'une redirection.
- Persistance : `JooqEventRepository` et `JooqEventQueryService` sur PostgreSQL ; migrations Flyway dans `backend/src/main/resources/db/migration`.
  - `JooqEventRepository.save()` écrit l'événement entier, carte comprise, dans une transaction : la ligne `event`, puis la suppression des articles retirés (avant les ajouts, pour qu'un nouvel article puisse reprendre le nom d'un article retiré), puis l'écriture de chaque article avec sa position. `findBy()` relit les articles par `position` et reconstruit l'état d'après `status`.
  - Écritures simultanées (verrouillage optimiste) : chaque état de l'événement porte une `version`, que chaque changement de l'agrégat incrémente. `save()` n'écrit la ligne `event` que si la version en base est celle d'où part le changement (`UPDATE … WHERE version = ?`), ou, pour un nouvel événement, s'il n'existe pas encore ; sinon il renvoie `EventChangedMeanwhile` et rien n'est écrit. L'API répond 409 `EVENT_CHANGED_MEANWHILE`, et l'écran relit la carte puis le signale. `InMemoryEventRepository` applique la même règle (contrat `EventRepositoryContract`).
  - L'index sur `lower(name)` suit la collation de la base, alors que le domaine compare avec `lowercase(Locale.ROOT)`. Le domaine reste le juge ; l'index n'est qu'un filet (`MenuItemNameIndexTest`). Avec une base en collation `C`, il ne protégerait que l'ASCII.
  - Les classes jOOQ sont générées à partir des migrations (propriété `parseIgnoreComments` dans `backend/build.gradle.kts`). L'index unique sur `lower(name)`, que le parseur de jOOQ ne sait pas lire, est entouré dans la migration de `-- [jooq ignore start]` et `-- [jooq ignore stop]` : PostgreSQL le crée, le code généré l'ignore.

## Base de données

| Table | Colonnes |
|---|---|
| `event` | `id` (UUID), `name` (80 caractères), `date`, `cash_float_cents` (≥ 0), `volunteer_access_code` (en clair, 6 caractères au plus), `status` (`IN_PREPARATION`, `OPEN` ou `CLOSED`) |
| `menu_item` | `id` (UUID), `event_id` (vers `event`), `position` (ordre d'ajout), `name` (40 caractères), `category` (`DRINK` ou `FOOD`), `price_cents` (> 0), `served_in_cup`, `sold_out` (faux par défaut) ; index unique `menu_item_event_name_key` sur `(event_id, lower(name))` |

## Front (`frontend/src`)

| Route | Écran |
|---|---|
| `/admin/login` | Connexion organisateur (`LoginPage`) |
| `/admin/events/new` | Nouvel événement (`NewEventPage`) ; `/` et `/admin` y mènent |
| `/admin/events/:eventId` | Page de l'événement (`EventPage`), avec la carte (`MenuSection`) |

Les pages `/admin` passent par `RequireOrganizer`, qui renvoie vers la connexion sans session et ramène ensuite à la page demandée. Le fond de caisse saisi en euros (« 150,50 ») est converti en centimes avant l'envoi (`parseEurosToCents`) ; c'est la seule vérification du front, de format (« Montant invalide »).

La carte (`frontend/src/menu`) se compose dans `MenuSection` : formulaire d'ajout et de modification `MenuItemForm`, ligne d'article `MenuItemRow` (modification dans la ligne, retrait après confirmation). Après chaque écriture, la page relit l'événement auprès de l'API plutôt que de calculer la carte elle-même. `menuRefusals.ts` traduit les codes d'erreur en messages sous les champs. Le prix suit la même conversion que le fond de caisse ; `formatCentsForInput` le réécrit (« 2,50 ») pour la modification. Hors préparation, la carte est en lecture seule et marque les articles en rupture.
