# Conventions d'API : orientée métier et HATEOAS

L'API dit au front ce qu'il peut faire. Chaque réponse porte ses liens (`_links`) : la ressource elle-même et les actions disponibles maintenant. Le front suit ces liens au lieu de construire les URL, et n'affiche un bouton que si son lien est présent. Les actions disponibles sont une règle métier : c'est l'agrégat qui les donne, la couche web les traduit en liens.

Cette convention s'applique à chaque nouvelle route, et aux routes existantes quand un use case les touche.

## Format des réponses

```json
{
  "id": "4f1c…",
  "name": "Fête du village",
  "status": "IN_PREPARATION",
  "_links": {
    "self": { "href": "/api/events/4f1c…", "method": "GET" },
    "addAMenuItem": { "href": "/api/events/4f1c…/menu/items", "method": "POST" }
  }
}
```

- `_links` est un objet `relation → { href, method }`. `method` vaut `GET`, `POST`, `PUT`, `PATCH` ou `DELETE` (l'enum `LinkMethod`).
- `self` pointe vers la ressource elle-même. Chaque ressource a le sien, y compris chaque élément d'une liste.
- Exception : un élément sans route de lecture n'a pas de `self` (aujourd'hui un article de la carte, qui se lit avec son événement).
- Exception : la caisse des bénévoles (`GET /api/cash-registers/{eventId}`, `CashRegisterView`) n'a pas de `self`, et la session bénévole n'a pas de `_links` : le front construit ces deux adresses d'après l'identifiant de l'événement du QR code (voir « Front : il suit les liens »). La caisse porte en revanche les liens de ses actions : `takeAnOrder`, et `returnCups` si la buvette prête des gobelets. Le total d'une commande, un calcul sans effet, n'a pas de `self` mais porte le lien `payAnOrderInCash` quand la commande a quelque chose à payer, et `payAnOrderByCard` en plus si la buvette a un terminal de paiement. La vente enregistrée (201 de `POST /api/cash-registers/{eventId}/sales/cash` ou `…/sales/card`) n'a pas de `self`, faute de route de lecture, mais porte le lien `cancelASale` (`DELETE /api/cash-registers/{eventId}/sales/{saleId}`) ; la vente annulée (200 de cette route) a des `_links` vides : une vente annulée n'offre plus rien. Le retour de gobelets enregistré (201 de `POST /api/cash-registers/{eventId}/cup-returns`) n'a ni `self` ni `_links` : un retour n'a aucune action (`CupReturn` ne porte pas d'`availableActions`).
- Une action disponible donne un lien ; une action indisponible n'en donne pas. L'absence du lien est l'information.
- Une ressource sans `self` dont l'agrégat a des actions mais n'en offre aucune dans son état garde son objet `_links`, vide (`"_links": {}`), jamais absent : un article d'une buvette ouverte, la vente annulée, à la caisse comme dans la liste des ventes. Une ressource dont l'agrégat n'a aucune action n'a pas de `_links` (le retour de gobelets).
- Une collection porte les liens qui la concernent, comme la création : `GET /api/events` → `_links.prepareAnEvent`.
- Les éléments d'une liste portent leurs propres liens (modifier ou retirer un article de la carte se trouve sur l'article).
- Les refus restent en *problem details* (RFC 9457) avec leurs codes, voir [api.md](api.md).

## Noms des relations et des routes

- Les relations sont en camelCase et reprennent le verbe métier du use case, tiré du glossaire (`docs/glossary.md`, qui gagne l'entrée « Action disponible » → `EventAction`, `availableActions` avec la première action). Le même nom court d'un bout à l'autre : use case `AddAMenuItem` → action `EventAction.ADD_A_MENU_ITEM` → méthode de l'agrégat `addAMenuItem()` → relation `addAMenuItem`, propriété de la classe de liens de la réponse (`EventLinks.addAMenuItem`). `RelationsTest` vérifie que chaque `EventAction`, chaque `StandAction` et chaque `SaleAction` a sa relation, sous ce nom, dans une classe de liens.
- `self` est la seule relation technique.
- Une action a sa route, nommée d'après le métier (`POST /api/events/{id}/menu/items`), plutôt qu'un `PATCH` générique sur un statut.
- Le verbe suit les conventions REST (RFC 9110) : il dit ce que l'action fait à la ressource visée, et se choisit dans cet ordre :
  1. **retirer** une ressource, même si elle reste enregistrée (*soft delete*) : `DELETE` sur la ressource elle-même. Annuler une vente : `DELETE /api/cash-registers/{eventId}/sales/{saleId}` à la caisse, `DELETE /api/events/{eventId}/sales/{saleId}` après coup ; ne plus prêter de gobelets : `DELETE /api/events/{id}/cup-lending` ;
  2. **créer** une ressource ou **déclencher** une étape du cycle de vie : `POST` (ajouter un article : `POST /api/events/{id}/menu/items` ; ouvrir la buvette : `POST /api/events/{id}/opening` ; clôturer : `POST /api/events/{id}/closing`) ;
  3. **fixer** l'état d'une ressource, en entier : `PUT` (fixer la consigne ; commencer à prêter des gobelets : `PUT /api/events/{id}/cup-lending`, sans corps) ;
  4. un **calcul sans effet** dont l'entrée est un corps : `POST`, faute de corps en `GET` (le total d'une commande, `POST /api/cash-registers/{eventId}/order-total`, n'enregistre rien).

  Jamais de `PUT` ni de `POST` sur une sous-ressource nommée d'après l'action (`…/sales/{saleId}/cancellation`) pour ce qui retire la ressource. L'idempotence de `PUT` et `DELETE` porte sur l'état du serveur, pas sur la réponse : rejoué, un `DELETE` peut répondre un refus (annuler une vente déjà annulée : 409 `SALE_ALREADY_CANCELLED`).

## Domaine : l'agrégat expose ses actions

- Chaque racine d'agrégat a son `enum class` d'actions dans son package du domaine, sans dépendance à Spring : `EventAction` pour `Event`, `StandAction` pour `Stand`, `SaleAction` pour `Sale`, plus tard une enum par nouvelle racine qui offre une action. Le retour de gobelets (`CupReturn`) n'en offre encore aucune : il n'a ni enum ni `availableActions`, qui naîtront avec sa première action.
- `val availableActions: Set<EventAction>` est une propriété abstraite de la `sealed interface Event` : chaque état est obligé d'y répondre. De même `Sale.availableActions` : `PaidSale` offre `CANCEL_A_SALE` et `CANCEL_A_SALE_AFTERWARDS`, `CancelledSale` n'offre rien. Quand un agrégat offre des actions à plusieurs acteurs, chaque vue ne garde que celles de son acteur, pour qu'un écran ne reçoive jamais le lien d'un autre : `SaleView`, la vente que la caisse vient d'enregistrer, garde `CANCEL_A_SALE`, et `ListedSaleView`, la vente de la liste de l'organisateur, `CANCEL_A_SALE_AFTERWARDS`.
- Les états sont des types : une méthode d'écriture n'existe que sur l'état qui la permet (`addAMenuItem()` seulement sur `EventInPreparation`), c'est le compilateur qui garde. Les méthodes d'écriture ne relisent donc pas `availableActions` ; elles partagent avec lui la même règle :
  - ce qui dépend de l'état vient du type ;
  - ce qui dépend des données passe par un prédicat nommé du domaine, appelé à la fois par la méthode d'écriture et par `availableActions` (`canOpenTheStand()`, carte non vide, pour `OPEN_THE_STAND` et `openTheStand()` ; `CupDeposit.lendsCups()` pour `SET_THE_CUP_DEPOSIT` et `setTheCupDeposit()`, qui refuse `EventLendsNoCups`, et pour `RETURN_CUPS` et `OpenStand.returnCups()`, qui refuse `StandLendsNoCups`) ;
  - exiger un état est l'affaire du port du domaine, pas d'un `when` dans le use case : `EventRepository.getInPreparation()` rend un `EventInPreparation` ou lève `EventNotInPreparation`, par un `when` exhaustif sur les états (de même, `EventRepository.getOpen()` rend un `OpenEvent`, et `StandRepository.getOpen()` un `OpenStand`, ou lèvent `EventNotOpen` avant l'ouverture et `StandClosed` après la clôture) ;
  - le passage d'un état à l'autre est une fonction du domaine sur l'état de départ (`EventInPreparation.openTheStand(): OpenEvent`, `OpenEvent.closeTheStand(now): ClosedEvent`).
- Une vente se relit quel que soit son état (`SaleRepository.get()`), puisque la caisse comme l'organisateur peuvent annuler une vente que l'autre a déjà annulée : `cancel()`, qu'appellent `OpenStand.cancelASale()` et `ServedEvent.cancelASaleAfterwards()`, existe donc aussi sur `CancelledSale`, qui n'offre aucune des deux actions, et y lève un refus nommé (`SaleAlreadyCancelled`).
- Exception nommée : le rejeu idempotent. C'est la vente déjà enregistrée qui juge un paiement rejoué sous son identifiant (`Sale.replayedBy()`) : `PaidSale` accepte le même paiement et refuse tout autre (`SaleAlreadyRecorded`), `CancelledSale` les refuse tous (`SaleCancelled`). Les deux écritures de l'interrupteur des gobelets en relèvent aussi : `EventInPreparation` offre `START_LENDING_CUPS` ou `STOP_LENDING_CUPS` selon `lendsCups()`, mais `startLendingCups()` et `stopLendingCups()` sont acceptées l'une et l'autre sans que leur action soit offerte, parce qu'un organisateur dont la page n'est plus à jour demande un état que la buvette a déjà. Commencer à prêter sur une buvette qui prête déjà garde sa consigne, ne plus prêter sur une buvette qui ne prête pas ne change rien ; ce n'est pas un refus, et la `version` augmente comme pour toute écriture acceptée.
- Chaque refus porte un nom métier (`EventNotInPreparation`, `EmptyMenu`), jamais une erreur générique « action indisponible ».
- Une action naît avec le use case qui l'implémente : pas d'action prévue d'avance.
- Les liens qui ne viennent d'aucun agrégat, comme `prepareAnEvent` sur la collection, sont ajoutés par le controller seul. Un lien qui découle de l'état d'un agrégat vient toujours de lui, même quand il paraît toujours présent : une règle pourra le retirer plus tard (une heure avant laquelle ou après laquelle on ne prend plus de commande), sans toucher au controller. Les actions des bénévoles viennent de la buvette, un autre agrégat que l'événement, pour que la page organisateur ne reçoive jamais un lien de la caisse : `OpenStand.availableActions` (un ensemble de `StandAction` : `TAKE_AN_ORDER`, aujourd'hui toujours, et `RETURN_CUPS` si la buvette prête des gobelets), que `CashRegisterView` porte en `actions` et que `CashRegisterController` traduit en `_links`. Une valeur peut aussi dire ses actions quand elles découlent de son contenu et du réglage de la buvette qui l'a chiffrée : la commande (`Order`, un value object) offre `PAY_AN_ORDER_IN_CASH` dès qu'elle n'est pas vide (`Order.availableActions`, d'après le même `isEmpty()` qui fait refuser `NothingToPay`), et `PAY_AN_ORDER_BY_CARD` en plus si la buvette a un terminal de paiement (d'après le même `PaymentTerminal.takesCardPayments()` qui fait refuser `StandTakesNoCardPayments` à `OpenStand.payAnOrderByCard()`) ; `OrderView` les porte en `actions`. Deux moyens de paiement font deux actions, deux liens et deux routes, plutôt qu'une action avec le moyen en paramètre : c'est ce qui permet à une buvette sans terminal de paiement de retirer la carte seule.

## Application : la vue porte les actions

- Une lecture qui alimente un écran à boutons renvoie sa `*View` avec `actions`, calculées par l'agrégat. Pour cela, le use case charge l'agrégat une seule fois par son repository et construit la vue à partir de lui (`EventView.from(event)`).
- C'est l'une des deux exceptions à « lectures via QueryService » : les listes et les vues sans action restent sur un QueryService.
- L'autre : une vue qui n'existe que dans un état de l'agrégat. Son use case charge l'agrégat par le port qui exige cet état, et la vue suit la même garde que l'écriture voisine : `ShowTheCashRegister` lit la buvette par `StandRepository.getOpen()`, comme `EnterTheCashRegister`, et refuse donc une buvette pas encore ouverte (`EventNotOpen`) ou clôturée (`StandClosed`) par le même chemin ; sa vue porte en plus les actions de la buvette ouverte. De même, le bilan dépend de l'état de l'événement : `ShowTheEventReport` charge l'événement et ses ventes, et c'est le domaine (`EventReport.of()`) qui refuse un événement en préparation (`EventNotOpen`) et dit si le bilan est provisoire.
- Condition : l'agrégat reste petit. Ce qui grossit sans fin (les ventes) vit dans son propre agrégat, rattaché par identifiant.

## Infrastructure web : le controller ajoute liens et URL

- Chaque réponse type ses `_links` dans une classe à elle, qui nomme chacune des relations qu'elle peut porter : `EventLinks` (`self`, `addAMenuItem`, `startLendingCups`, `stopLendingCups`, `setTheCupDeposit`, `setThePaymentTerminal`, `openTheStand`, `closeTheStand`, `showTheEventReport`, `listTheSales`), `MenuItemLinks`, `MyEventsLinks`, `SelfLink`, `CashRegisterLinks` (`takeAnOrder`, `returnCups`), `OrderLinks`, `SaleLinks` (`cancelASale`), `ListedSaleLinks` (`cancelASaleAfterwards`). Pas de `Map` de relations : la description OpenAPI, et donc les types du front, listent ainsi chaque relation possible.
- Une relation qui dépend d'une action est nullable : une action indisponible laisse la relation absente, jamais à `null`. Comme tout champ vide d'une réponse (l'heure d'annulation d'une vente payée, le chemin de caisse d'une buvette fermée), elle est omise par un seul réglage Jackson de l'application (`spring.jackson.default-property-inclusion: non_null`), jamais par une annotation `@JsonInclude` sur une classe ou un champ, qu'on oublierait sur la réponse suivante. Le controller remplit chaque relation par `actions.ifPresent(EventAction.ADD_A_MENU_ITEM) { linkTo(MenuController::add, id) }` (`infrastructure/api/hateoas/Links.kt`), qui rend le lien si la vue porte l'action, `null` sinon.
- Les URL viennent des controllers cibles, jamais d'une chaîne recopiée : `linkTo(MenuController::revise, eventId, itemId)` (`infrastructure/api/hateoas/Links.kt`) lit les annotations de mapping du controller cible et en tire le chemin et la méthode HTTP. Pas de `MvcUriComponentsBuilder` : il appelle la méthode du controller avec `null` pour chaque paramètre hors chemin, ce que la nullité stricte de Kotlin refuse pour un paramètre `@RequestBody` non nullable.
- Le domaine et l'application ne connaissent ni URL, ni méthode HTTP (déjà garanti par ArchUnit : ils n'importent pas Spring). La règle ArchUnit qui réserve `infrastructure.api.hateoas` à `infrastructure.api` arrive avec l'utilitaire.
- Une réponse de création (201) garde l'en-tête `Location` et porte dans son corps les `_links` de la ressource créée, `self` compris : le front suit `_links.self`.
- Exception : la création d'un élément sans route de lecture rend `{ id }` sans `_links` (201 de `POST /api/events/{id}/menu/items`) ; l'écriture recharge alors la ressource parente par son `self`.

## Front : il suit les liens

- Les URL d'API écrites en dur dans le front se limitent aux points d'entrée, listés dans `api/` :
  - la connexion (`POST /api/organizer/session`) ;
  - la liste des événements de l'organisateur (`GET /api/events`, ajoutée avec « Mes événements ») ;
  - le chargement de la ressource d'un écran ouvert par son adresse (`/admin/events/:eventId` → `GET /api/events/{id}`), car après un rechargement ou un lien partagé l'écran n'a que l'identifiant de son adresse.
  - la préparation d'un événement depuis le formulaire « Nouvel événement » ouvert par son adresse (`/admin/events/new` → `POST /api/events`) ; ouvert depuis « Mes événements », il suit le lien `prepareAnEvent` de la liste ;
  - la caisse bénévoles ouverte par le QR code (`/caisse/:eventId` → `POST /api/cash-registers/{eventId}/session` pour entrer, `GET /api/cash-registers/{eventId}` pour la lire), car le bénévole n'a que l'identifiant de l'événement de son adresse (`api/volunteerApi.ts`).
- Toute autre URL d'API, actions comprises, vient d'un `href` reçu.
- Les types des réponses et des corps, liens compris, ne s'écrivent pas à la main : ils sont générés depuis la description OpenAPI de l'API (`docs/openapi.json`) dans `api/schema.ts`, qu'on ne modifie jamais (voir [architecture.md](architecture.md#contrat-dapi-openapi)). `api/organizerApi.ts` et `api/volunteerApi.ts` en reprennent les types sous les noms qu'utilisent les écrans (`EventView`, `OrderView`…), et `api/links.ts` le type `Link` (`{ href, method }`). Chaque relation qui dépend d'une action y est optionnelle (`addAMenuItem?: Link`), `self` obligatoire : le type rappelle qu'une action peut manquer.
- Une seule fonction appelle un lien, `followLink(link, body?)`, qui passe par `api/http.ts` (jeton, 401, erreur réseau) avec `link.method` et `link.href`. Aucun composant n'aiguille lui-même sur la méthode. La caisse des bénévoles suit ses liens avec le jeton bénévole, par `volunteerApi` (`takeAnOrder(link, token, order)`, `payAnOrder(link, token, sale)` pour l'un ou l'autre lien d'encaissement, `cancelASale(link, token)`, `returnCups(link, token, cupReturn)`), puisque `followLink` envoie le jeton organisateur.
- Un composant `LinkButton` reçoit `link: Link | undefined` et ne rend rien quand le lien manque. Afficher un bouton selon l'état revient donc à lui passer le lien reçu, sans condition écrite dans l'écran.
- Une lecture suit un lien `GET` (ex. charger une sous-ressource depuis son `href`) ; une écriture recharge ensuite la ressource par son `self`, qui rapporte les nouveaux liens.
- Les refus (problem details avec codes) s'affichent comme aujourd'hui, d'après leurs codes.
- Les routes de l'application (`/admin/events/:eventId`) restent celles du front ; l'URL d'API de la ressource vient de son `self`.

## Tests

- **Use case** : la vue rend les actions attendues pour chaque état ; pour chaque action, l'écriture est acceptée avec une entrée valide dans un état où l'action est disponible, et refusée (erreur métier nommée) dans un état où elle ne l'est pas. Pas de test de domaine dédié, sauf règle riche.
- **API** : présence et absence de chaque lien selon l'état ; les tests suivent les liens reçus au lieu de construire les URL. `RelationsTest` vérifie que chaque action d'un agrégat a sa relation dans une classe de liens.
- **Front** : les réponses simulées par MSW portent leurs `_links` ; un test vérifie qu'un bouton disparaît quand son lien manque.

## Pas encore

- Expliquer pourquoi une action est indisponible (`_unavailableLinks` avec une raison, pour un bouton grisé) : mis de côté pour plus tard.
