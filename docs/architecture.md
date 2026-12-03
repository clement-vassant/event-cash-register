# Architecture

Le back suit une architecture hexagonale stricte, vérifiée par ArchUnit et jMolecules (`ArchitectureTest`) : `domain` ne dépend ni de Spring ni de jOOQ, `application` porte les use cases, `infrastructure` les adaptateurs. Le front n'a aucune logique métier : il affiche ce que l'API calcule.

## Contextes

Préparation et Encaissement sont deux contextes métier qui partagent l'agrégat `Event`, dans une seule application Spring Boot. Seule la préparation existe dans le code (`application.preparation`).

## Domaine (`domain`)

- Agrégat `Event` (`@AggregateRoot`), une `sealed interface` avec un type par état ; seul `EventInPreparation` existe pour l'instant, les états ouvert et clôturé viendront avec les use cases qui y mènent. `EventInPreparation` naît par la fabrique `EventInPreparation.prepare()`, avec une carte vide.
- Chaque état d'`Event` dit quelles actions sont disponibles (`availableActions`, un ensemble d'`EventAction`) ; un `EventInPreparation` permet `ADD_A_MENU_ITEM`, `REVISE_A_MENU_ITEM` et `REMOVE_A_MENU_ITEM`. Une méthode d'écriture n'existe que sur l'état qui la permet : la convention est dans [api-conventions.md](api-conventions.md).
- `EventInPreparation` ajoute, modifie et retire des articles (`addAMenuItem`, `reviseAMenuItem`, `removeAMenuItem`). Chaque changement renvoie un nouvel `EventInPreparation` dont la `version` est augmentée de un. Les use cases de la carte passent par `change()`, une fonction d'extension interne de `EventRepository` dans `application.preparation` (`EventChanges.kt`), qui relit l'événement (`EventNotFound` s'il n'existe pas), exige qu'il soit en préparation (un `when` exhaustif sur les états), applique le changement et le sauve.
- Objets valeur : `EventId`, `EventName`, `EventDate`, `CashFloat`, `Money`, `VolunteerAccessCode`, `MenuItemId`, `MenuItemName`, `Price`, `Category`, `MenuItem`. Ceux qui ont une règle se créent par `create()`, qui renvoie un `Either`, et se relisent par `hydrate()`. `MenuItem.create()` accumule les refus du nom et du prix ; un `MenuItem` se relit par son constructeur, à partir d'un `MenuItemName` et d'un `Price` relus par `hydrate()`. `Menu` naît vide (`Menu.empty()`) et se relit par `Menu.hydrate()`. Une règle ArchUnit réserve `hydrate()` au domaine et à `infrastructure.persistence`.
- `Menu` : objet valeur qui garde les articles par `MenuItemId` dans l'ordre d'ajout ; il refuse un nom déjà pris (`MenuItemName.isSameNameAs`, sans tenir compte de la casse, sur des noms déjà normalisés par `MenuItemName.create()` : espaces, forme NFC) et un article inconnu. Une modification garde la place de l'article.
- Erreurs métier : `EventPreparationError`, `EventLookupError` et `MenuError` (`domain.error`) ; `EventNotFound` est à la fois une `EventLookupError` et une `MenuError`.

## Application (`application`)

| Use case | Port | Retour |
|---|---|---|
| `PrepareAnEvent` (écriture) | `EventRepository` | `Either<NonEmptyList<EventPreparationError>, EventId>`, erreurs accumulées |
| `ShowAnEvent` (lecture) | `EventRepository` | `Either<EventLookupError, EventView>` (`EventNotFound`), carte comprise (`MenuItemView`) et actions disponibles |
| `AddAMenuItem` (écriture) | `EventRepository` | `Either<MenuError, MenuItemId>`, erreurs de saisie accumulées dans `InvalidMenuItem` |
| `ReviseAMenuItem` (écriture) | `EventRepository` | `Either<MenuError, Unit>`, erreurs de saisie accumulées dans `InvalidMenuItem` |
| `RemoveAMenuItem` (écriture) | `EventRepository` | `Either<MenuError, Unit>` |

Le port secondaire `EventRepository` (`@SecondaryPort`, aussi `@Repository`) vit dans le domaine. `ShowAnEvent` alimente un écran à boutons : plutôt que de passer par un QueryService, il charge l'agrégat et construit la vue par `EventView.from(event)`. La vue porte dans `actions` celles de l'événement lui-même (`ADD_A_MENU_ITEM`), et chaque `MenuItemView` celles qui visent l'article (`REVISE_A_MENU_ITEM`, `REMOVE_A_MENU_ITEM`). Les use cases sont des `@PrimaryPort` sans annotation Spring : `UseCaseConfiguration` les déclare comme beans. Les use cases de la carte relisent l'événement entier, appellent l'agrégat puis le sauvent entier : il n'y a pas de repository pour un article seul.

## Infrastructure (`infrastructure`)

- Web : `EventController` (`/api/events`) traduit les actions de la vue en liens `_links` `{ href, method }`, avec les fonctions `linkTo` et `links` de `infrastructure.api.hateoas` : `linkTo` lit le chemin et la méthode HTTP dans les mappings de la méthode de controller visée, et la relation est le nom de l'action en camelCase (`ADD_A_MENU_ITEM` → `addAMenuItem`). Une règle ArchUnit réserve `infrastructure.api.hateoas` à `infrastructure.api`. `EventController` traduit aussi les refus en *problem details* (RFC 9457, `ProblemDetail` de Spring), tout comme `MenuController` (`/api/events/{eventId}/menu/items`), dont les problem details portent la liste `errors` des codes ; voir [api.md](api.md).
- Sécurité : `SecurityConfiguration` et `OrganizerSessionController` (`/api/organizer/session`) : API sans état (`SessionCreationPolicy.STATELESS`, CSRF désactivé), mot de passe unique `organizer.password` lu dans `ORGANIZER_PASSWORD`, comparé en temps constant. `OrganizerSessionTokens` émet le jeton de session, un JWT HS256 de 12 heures signé avec `organizer.token-secret` (`ORGANIZER_TOKEN_SECRET`, 32 octets au moins) par le `NimbusJwtEncoder` de Spring Security ; le *resource server* JWT de Spring Security le vérifie (`NimbusJwtDecoder`, sans tolérance d'horloge). L'application ne démarre pas sans ces deux variables (`OrganizerProperties`). L'heure vient d'un bean `Clock` (`ClockConfiguration`), que les tests d'intégration remplacent par une horloge fixe (`TestClock`). 401 en problem detail (`OrganizerSessionRequired`) plutôt qu'une redirection.
- Persistance : `JooqEventRepository` sur PostgreSQL ; migrations Flyway dans `backend/src/main/resources/db/migration`.
  - `JooqEventRepository.save()` écrit l'événement entier, carte comprise, dans une transaction : la ligne `event`, puis la suppression des articles retirés (avant les ajouts, pour qu'un nouvel article puisse reprendre le nom d'un article retiré), puis l'écriture de chaque article avec sa position. `findBy()` relit les articles par `position` et reconstruit l'état d'après `status`.
  - Écritures simultanées (verrouillage optimiste) : chaque état de l'événement porte une `version`, que chaque changement de l'agrégat incrémente. `save()` n'écrit la ligne `event` que si la version en base est celle d'où part le changement (`UPDATE … WHERE version = ?`), ou, pour un nouvel événement, s'il n'existe pas encore ; sinon il renvoie `EventChangedMeanwhile` et rien n'est écrit. L'API répond 409 `EVENT_CHANGED_MEANWHILE`, et l'écran relit la carte puis le signale. `InMemoryEventRepository` applique la même règle (contrat `EventRepositoryContract`).
  - L'index sur `lower(name)` suit la collation de la base, alors que le domaine compare avec `lowercase(Locale.ROOT)`. Le domaine reste le juge ; l'index n'est qu'un filet (`MenuItemNameIndexTest`). Avec une base en collation `C`, il ne protégerait que l'ASCII.
  - Les classes jOOQ sont générées à partir des migrations (propriété `parseIgnoreComments` dans `backend/build.gradle.kts`). L'index unique sur `lower(name)`, que le parseur de jOOQ ne sait pas lire, est entouré dans la migration de `-- [jooq ignore start]` et `-- [jooq ignore stop]` : PostgreSQL le crée, le code généré l'ignore.

## Base de données

| Table | Colonnes |
|---|---|
| `event` | `id` (UUID), `name` (80 caractères), `date`, `cash_float_cents` (≥ 0), `volunteer_access_code` (en clair, 6 caractères au plus), `status` (`IN_PREPARATION`), `version` (verrouillage optimiste) |
| `menu_item` | `id` (UUID), `event_id` (vers `event`), `position` (ordre d'ajout), `name` (40 caractères), `category` (`DRINK` ou `FOOD`), `price_cents` (> 0) ; index unique `menu_item_event_name_key` sur `(event_id, lower(name))` |

## Front (`frontend/src`)

| Route | Écran |
|---|---|
| `/admin/login` | Connexion organisateur (`LoginPage`) |
| `/admin/events/new` | Nouvel événement (`NewEventPage`) ; `/` et `/admin` y mènent |
| `/admin/events/:eventId` | Page de l'événement (`EventPage`), avec la carte (`MenuSection`) ; « Événement introuvable » si l'API répond 404 |
| toute autre adresse | « Page introuvable » (`NotFoundPage`) |

La page de connexion vérifie que la réponse porte bien un `token` avant de le garder dans le `sessionStorage` de l'onglet (il survit à un rechargement, disparaît avec l'onglet) ; « Se déconnecter » l'oublie. Compromis accepté : le `sessionStorage` est lisible par tout script de la page, une faille XSS exposerait donc le jeton (12 heures au plus) ; en cas de doute, changer `ORGANIZER_TOKEN_SECRET` invalide tous les jetons émis. `api/http.ts` l'envoie en `Authorization: Bearer` sur chaque appel. Les pages `/admin` passent par `RequireOrganizer`, qui renvoie vers la connexion quand il n'y a pas de jeton, sans appeler l'API. Le front ne juge jamais lui-même l'expiration (l'horloge de l'appareil peut être fausse) : c'est le 401 du back qui fait foi. Toute réponse 401 d'un appel authentifié est traitée au même endroit (`api/http.ts`, puis `onSessionExpired` écouté par `RequireOrganizer`) : le front oublie le jeton et renvoie vers la connexion avec « Votre session a expiré, reconnectez-vous ». Dans les deux cas, la connexion ramène ensuite à la page demandée (chemin et paramètres), si c'est une page `/admin` de l'application (`safeReturnPath`), sinon au formulaire « Nouvel événement ». Le fond de caisse saisi en euros (« 150,50 ») est converti en centimes avant l'envoi (`parseEurosToCents`) ; c'est la seule vérification du front, de format (« Montant invalide »). Les refus de l'API s'affichent sous leur champ d'après leurs codes (`errors`) ; un 400 sans `errors`, que seule une date illisible peut causer dans ce formulaire, s'affiche « Date invalide ».

La carte (`frontend/src/menu`) se compose dans `MenuSection` : formulaire d'ajout et de modification `MenuItemForm`, ligne d'article `MenuItemRow` (modification dans la ligne, retrait après confirmation). Le front ne construit que les URL des points d'entrée (`api/organizerApi.ts` : connexion, préparation d'un événement, lecture de l'événement d'après l'adresse de la page) ; toute action suit un lien reçu par `followLink` (`api/links.ts`). Le formulaire d'ajout n'apparaît que si l'événement porte `addAMenuItem`, et les boutons « Modifier » et « Retirer » passent par `LinkButton` (`ui/LinkButton.tsx`), qui ne rend rien quand le lien `reviseAMenuItem` ou `removeAMenuItem` de l'article manque. Après chaque écriture, la page relit l'événement par son lien `self` plutôt que de calculer la carte elle-même. `menuRefusals.ts` lit les codes de la liste `errors` du problem detail et les traduit en messages sous les champs ; `EVENT_CHANGED_MEANWHILE` et `MENU_ITEM_NOT_FOUND` ferment la ligne ouverte, affichent un message en haut de la carte et la relisent, `EVENT_NOT_FOUND` relit l'événement (la page affiche alors « Événement introuvable »). Une réponse qu'il ne sait pas lire s'affiche comme un serveur injoignable. Le prix suit la même conversion que le fond de caisse ; `formatCentsForInput` le réécrit (« 2,50 ») pour la modification.
