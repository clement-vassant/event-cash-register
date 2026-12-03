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
| `ShowAnEvent` (lecture) | `EventQueryService` | `Either<EventLookupError, EventView>` (`EventNotFound`) |

Les ports secondaires portent `@SecondaryPort` : `EventRepository` (aussi `@Repository`) vit dans le domaine, `EventQueryService` et sa lecture `EventView` dans `application.preparation`. Les use cases sont des `@PrimaryPort` sans annotation Spring : `UseCaseConfiguration` les déclare comme beans.

## Infrastructure (`infrastructure`)

- Web : `EventController` (`/api/events`) traduit les refus en *problem details* (RFC 9457, `ProblemDetail` de Spring) ; voir [api.md](api.md).
- Sécurité : `SecurityConfiguration` et `OrganizerSessionController` (`/api/organizer/session`) : API sans état (`SessionCreationPolicy.STATELESS`, CSRF désactivé), mot de passe unique `organizer.password` lu dans `ORGANIZER_PASSWORD`, comparé en temps constant. `OrganizerSessionTokens` émet le jeton de session, un JWT HS256 de 12 heures signé avec `organizer.token-secret` (`ORGANIZER_TOKEN_SECRET`, 32 octets au moins) par le `NimbusJwtEncoder` de Spring Security ; le *resource server* JWT de Spring Security le vérifie (`NimbusJwtDecoder`, sans tolérance d'horloge). L'application ne démarre pas sans ces deux variables (`OrganizerProperties`). L'heure vient d'un bean `Clock` (`ClockConfiguration`), que les tests d'intégration remplacent par une horloge fixe (`TestClock`). 401 en problem detail (`OrganizerSessionRequired`) plutôt qu'une redirection.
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
| `/admin/events/:eventId` | Page de l'événement (`EventPage`) ; « Événement introuvable » si l'API répond 404 |
| toute autre adresse | « Page introuvable » (`NotFoundPage`) |

La page de connexion vérifie que la réponse porte bien un `token` avant de le garder dans le `sessionStorage` de l'onglet (il survit à un rechargement, disparaît avec l'onglet) ; « Se déconnecter » l'oublie. Compromis accepté : le `sessionStorage` est lisible par tout script de la page, une faille XSS exposerait donc le jeton (12 heures au plus) ; en cas de doute, changer `ORGANIZER_TOKEN_SECRET` invalide tous les jetons émis. `api/http.ts` l'envoie en `Authorization: Bearer` sur chaque appel. Les pages `/admin` passent par `RequireOrganizer`, qui renvoie vers la connexion quand il n'y a pas de jeton, sans appeler l'API. Le front ne juge jamais lui-même l'expiration (l'horloge de l'appareil peut être fausse) : c'est le 401 du back qui fait foi. Toute réponse 401 d'un appel authentifié est traitée au même endroit (`api/http.ts`, puis `onSessionExpired` écouté par `RequireOrganizer`) : le front oublie le jeton et renvoie vers la connexion avec « Votre session a expiré, reconnectez-vous ». Dans les deux cas, la connexion ramène ensuite à la page demandée (chemin et paramètres), si c'est une page `/admin` de l'application (`safeReturnPath`), sinon au formulaire « Nouvel événement ». Le fond de caisse saisi en euros (« 150,50 ») est converti en centimes avant l'envoi (`parseEurosToCents`) ; c'est la seule vérification du front, de format (« Montant invalide »). Les refus de l'API s'affichent sous leur champ d'après leurs codes (`errors`) ; un 400 sans `errors`, que seule une date illisible peut causer dans ce formulaire, s'affiche « Date invalide ».
