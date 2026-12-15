# API

L'API répond sous `/api`. Les corps sont en JSON, les montants en centimes.

La description OpenAPI de chaque route, corps et réponses compris, est dans [openapi.json](openapi.json), générée depuis le code du back par `mise run api:generate` ; le front en tire ses types (voir [architecture.md](architecture.md#contrat-dapi-openapi)). Cette page en donne le sens : règles, liens selon l'état, refus.

Les réponses portent leurs liens (`_links`, un objet `relation → { href, method }`) : la ressource elle-même (`self`) et les actions disponibles maintenant, chacune nommée d'après son use case. Une action indisponible n'a pas de lien. Le front suit ces liens au lieu de construire les URL, hors points d'entrée. La convention est dans [api-conventions.md](api-conventions.md) ; la caisse des bénévoles n'a pas de `self` (voir [Caisse bénévoles](#caisse-bénévoles)).

## Session organisateur

L'API est sans état : pas de session HTTP ni de cookie. L'organisateur se connecte avec le mot de passe unique `ORGANIZER_PASSWORD` et reçoit un jeton de session (JWT signé en HS256 avec `ORGANIZER_TOKEN_SECRET`, scope `ORGANIZER`), valable 12 heures. Le sujet du jeton (`sub`) est l'`AssociationId` de l'association pour laquelle il agit, aujourd'hui toujours `ASSOCIATION_ID`, fixé au déploiement. Il l'envoie ensuite sur chaque requête dans l'en-tête `Authorization: Bearer <jeton>`.

Chaque route ne voit que les événements de l'association du jeton : l'événement d'une autre association reçoit 404 `EVENT_NOT_FOUND`, comme un événement inconnu, sur toutes les routes qui visent un événement.

Toute route `/api/**` autre que la connexion et la caisse bénévoles (`/api/cash-registers/**`, qui a ses propres règles, voir [Caisse bénévoles](#caisse-bénévoles)) répond 401 « Organizer session required » (avec l'en-tête `WWW-Authenticate: Bearer`) quand le jeton manque, a expiré, n'a pas d'expiration (`exp`), a été modifié, n'a pas été signé avec ce secret, ou quand son sujet n'est pas un `AssociationId` (UUID canonique ; un jeton émis avant les associations, de sujet `organizer`, est donc refusé). Un jeton bien signé mais sans le scope `ORGANIZER`, comme un jeton de session bénévole, reçoit 403 « Organizer access required ».

Toutes les erreurs suivent les *problem details* de la RFC 9457 (`application/problem+json`) : `title`, `status`, `detail`, `instance`, plus des champs propres à certaines erreurs, comme `errors`. Une erreur inattendue répond 500 « Unexpected error », sans rien dire de sa cause, qui ne figure que dans les logs du serveur.

Chaque réponse porte un en-tête `X-Request-Id`, l'identifiant de la requête dans les logs du serveur. L'appelant peut donner le sien dans le même en-tête (lettres, chiffres, `.`, `_` et `-`, 64 caractères au plus), sinon le serveur en tire un.

Chaque refus métier porte la liste `errors` de ses codes, que le front lit pour savoir quel refus il reçoit. Son statut vient de sa catégorie : 400 pour une règle métier non respectée, 404 pour un élément introuvable, 409 pour un conflit avec l'état actuel. Le `title` reprend le nom du refus (`EVENT_NOT_FOUND` donne « Event not found ») et le `detail` l'explique. Quand un formulaire a plusieurs erreurs de saisie, elles viennent toutes à la fois, sous le titre « Request rejected » et le détail « Every listed error must be fixed. ». Exemple :

```json
{"title": "Event not found", "status": 404, "detail": "No event has the id 00000000-0000-0000-0000-000000000000.", "instance": "/api/events/00000000-0000-0000-0000-000000000000", "errors": ["EVENT_NOT_FOUND"]}
```

Pas de protection CSRF : le jeton voyage dans un en-tête que le front pose lui-même, jamais dans un cookie, donc une requête forgée depuis un autre site ne peut pas le porter.

| Requête | Réponse |
|---|---|
| `POST /api/organizer/session` `{"password": "..."}` | 200 `{"token": "<jwt>", "expiresAt": "2027-06-14T20:00:00Z"}` (expiration à la seconde, celle du jeton, donnée à titre indicatif : le front ne la lit pas, seul le 401 du back fait foi) ; 401 « Wrong organizer password » si le mot de passe est faux ou vide |

Il n'y a pas de route de déconnexion : le front oublie le jeton. Un jeton déjà émis reste valable jusqu'à son expiration.

## Événements

### `GET /api/events` : mes événements

Point d'entrée de l'organisateur : les événements de son association, et le lien pour en préparer un.

- 200 :

```json
{"events": [{"id": "<uuid>", "name": "Fête du village", "date": "2027-06-14", "status": "IN_PREPARATION",
             "_links": {"self": {"href": "/api/events/<uuid>", "method": "GET"}}}],
 "_links": {"self": {"href": "/api/events", "method": "GET"},
            "prepareAnEvent": {"href": "/api/events", "method": "POST"}}}
```

- `events` liste les événements à venir d'abord (le jour même compris), du plus proche au plus lointain, puis les événements passés, du plus récent au plus ancien ; à date égale, par nom (comparé caractère par caractère, selon les points de code Unicode), puis par `id`. Il est vide pour une association sans événement. Le jour est la date UTC de l'horloge du serveur (`Clock.systemUTC()`) : entre minuit et 1 h ou 2 h, heure de Paris, c'est encore la veille.
- `status` de chaque événement vaut `IN_PREPARATION`, `OPEN` (buvette ouverte) ou `CLOSED` (buvette clôturée).
- `_links` de chaque événement : `self`, sa lecture par `GET /api/events/{id}`.
- `_links` de la liste : `self`, et `prepareAnEvent`, que le front suit pour préparer un événement.
- 401 « Organizer session required » sans session organisateur.

### `POST /api/events` : préparer un événement

L'événement appartient à l'association du jeton, pour toujours.

```json
{"name": "Fête du village", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}
```

- 201, avec l'en-tête `Location: /api/events/<uuid>` :

```json
{"id": "<uuid>", "_links": {"self": {"href": "/api/events/<uuid>", "method": "GET"}}}
```

- 400, avec la liste `errors` : tous les refus à la fois, dans l'ordre nom, fond de caisse, code, parmi `EMPTY_EVENT_NAME` (« Empty event name »), `EVENT_NAME_TOO_LONG` (« Event name too long »), `NEGATIVE_CASH_FLOAT` (« Negative cash float »), `INVALID_VOLUNTEER_ACCESS_CODE` (« Invalid volunteer access code ») ; « Request rejected » quand il y en a plusieurs.
- 400 « Bad Request », problem detail de Spring sans liste `errors`, quand la date ou le JSON est mal formé.

### `GET /api/events/{id}` : afficher un événement

- 200 :

```json
{"id": "<uuid>", "name": "Fête du village", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821", "status": "IN_PREPARATION",
 "cupDepositCents": 100, "lendsCups": true, "paymentTerminal": "AVAILABLE",
 "menu": [{"id": "<itemId>", "name": "Limonade 25 cl", "category": "DRINK", "priceCents": 200,
           "_links": {"reviseAMenuItem": {"href": "/api/events/<uuid>/menu/items/<itemId>", "method": "PUT"},
                      "removeAMenuItem": {"href": "/api/events/<uuid>/menu/items/<itemId>", "method": "DELETE"}}}],
 "standSetupsToCopy": [],
 "_links": {"self": {"href": "/api/events/<uuid>", "method": "GET"},
            "addAMenuItem": {"href": "/api/events/<uuid>/menu/items", "method": "POST"},
            "stopLendingCups": {"href": "/api/events/<uuid>/cup-lending", "method": "DELETE"},
            "setTheCupDeposit": {"href": "/api/events/<uuid>/cup-deposit", "method": "PUT"},
            "setThePaymentTerminal": {"href": "/api/events/<uuid>/payment-terminal", "method": "PUT"},
            "openTheStand": {"href": "/api/events/<uuid>/opening", "method": "POST"}}}
```

Une fois la buvette ouverte :

```json
{"id": "<uuid>", "name": "Fête du village", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821", "status": "OPEN",
 "cupDepositCents": 100, "lendsCups": true, "paymentTerminal": "AVAILABLE",
 "menu": [{"id": "<itemId>", "name": "Limonade 25 cl", "category": "DRINK", "priceCents": 200, "_links": {}}],
 "cashRegisterPath": "/caisse/<uuid>",
 "_links": {"self": {"href": "/api/events/<uuid>", "method": "GET"},
            "closeTheStand": {"href": "/api/events/<uuid>/closing", "method": "POST"},
            "showTheEventReport": {"href": "/api/events/<uuid>/report", "method": "GET"},
            "listTheSales": {"href": "/api/events/<uuid>/sales", "method": "GET"}}}
```

Une fois la buvette clôturée :

```json
{"id": "<uuid>", "name": "Fête du village", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821", "status": "CLOSED",
 "closedAt": "2027-06-14T21:10:00Z",
 "cupDepositCents": 100, "lendsCups": true, "paymentTerminal": "AVAILABLE",
 "menu": [{"id": "<itemId>", "name": "Limonade 25 cl", "category": "DRINK", "priceCents": 200, "_links": {}}],
 "_links": {"self": {"href": "/api/events/<uuid>", "method": "GET"},
            "showTheEventReport": {"href": "/api/events/<uuid>/report", "method": "GET"},
            "listTheSales": {"href": "/api/events/<uuid>/sales", "method": "GET"}}}
```

- `status` vaut `IN_PREPARATION` (en préparation), `OPEN` (buvette ouverte) ou `CLOSED` (buvette clôturée).
- `closedAt` est l'heure de la clôture de la buvette, celle du serveur, en UTC ; le front l'affiche à l'heure de l'appareil. Il n'est présent que pour une buvette clôturée : le champ est absent, et non `null`, avant.
- `menu` liste les articles dans l'ordre où ils ont été ajoutés ; il est vide pour un événement qui vient d'être préparé. `category` vaut `DRINK` ou `FOOD`.
- `lendsCups` dit si la buvette prête des gobelets : `false` pour un événement qui vient d'être préparé. `cupDepositCents` est la consigne gobelet, au-dessus de 0 quand la buvette en prête, 0 sinon. Le front affiche « aucune » et règle l'interrupteur d'après `lendsCups`, sans comparer le montant à 0.
- `paymentTerminal` dit si la buvette a un terminal de paiement : `AVAILABLE`, valeur d'un événement qui vient d'être préparé, ou `NONE`. Le front affiche « Paiement par carte bancaire : accepté » ou « non accepté ».
- `standSetupsToCopy` liste les autres événements de l'association dont la buvette peut reprendre les réglages, dans l'ordre de `GET /api/events` : seulement pour un événement en préparation dont la carte est vide, et seulement ceux dont la carte a au moins un article, quel que soit leur état ; la liste est vide sinon, jamais absente. Chaque entrée porte `eventId`, `name`, `date`, `menuItemCount`, `cupDepositCents`, `lendsCups`, `paymentTerminal` et son lien `copyAStandSetup` (voir [Reprise des réglages de la buvette](#reprise-des-réglages-de-la-buvette)) :

```json
"standSetupsToCopy": [{"eventId": "<otherUuid>", "name": "Fête de l'école 2026", "date": "2026-06-13", "menuItemCount": 2,
                       "cupDepositCents": 200, "lendsCups": true, "paymentTerminal": "NONE",
                       "_links": {"copyAStandSetup": {"href": "/api/events/<uuid>/stand-setup/copied-from/<otherUuid>", "method": "POST"}}}]
```

- `cashRegisterPath` est le chemin, dans le front, de la caisse bénévoles de l'événement (`/caisse/<uuid>`), dont le front fait le QR code à partager aux bénévoles. Il n'est présent que pour une buvette ouverte : le champ est absent, et non `null`, en préparation et une fois la buvette clôturée. Ce n'est pas une route d'API, donc pas un lien.
- `_links` de l'événement : `self`, et `addAMenuItem` et `setThePaymentTerminal` tant que l'événement est en préparation ; en préparation encore, `startLendingCups` quand la buvette ne prête pas de gobelets, `stopLendingCups` et `setTheCupDeposit` quand elle en prête, jamais les trois ensemble ; `openTheStand` en plus, en préparation, quand la carte a au moins un article. Une buvette ouverte a `self`, `closeTheStand`, `showTheEventReport` et `listTheSales`, quoi qu'elle ait vendu ; une buvette clôturée, `self`, `showTheEventReport` et `listTheSales`.
- `_links` de chaque article : `reviseAMenuItem` et `removeAMenuItem` tant que l'événement est en préparation. Un article n'a pas de lien `self` : il n'a pas de route de lecture à lui, il se lit avec son événement.
- 404 « Event not found » (`EVENT_NOT_FOUND`) pour un identifiant inconnu ou l'événement d'une autre association.

## Carte

Les routes de la carte sont sous `/api/events/{eventId}/menu/items`. Chaque refus est un problem detail qui porte toujours la liste `errors` de ses codes : le `title` dit le refus, le code est ce que le front lit. Seules les erreurs de saisie viennent à plusieurs, dans l'ordre nom puis prix. Exemple :

```json
{"title": "Request rejected", "status": 400, "detail": "Every listed error must be fixed.", "instance": "/api/events/<eventId>/menu/items", "errors": ["EMPTY_MENU_ITEM_NAME", "INVALID_PRICE"]}
```

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EMPTY_MENU_ITEM_NAME` | 400 | Empty menu item name | nom vide une fois les espaces retirés |
| `MENU_ITEM_NAME_TOO_LONG` | 400 | Menu item name too long | nom de plus de 40 caractères |
| `INVALID_PRICE` | 400 | Invalid price | prix nul ou négatif |
| `MENU_ITEM_NAME_ALREADY_TAKEN` | 409 | Menu item name already taken | un autre article de la carte porte ce nom, sans tenir compte de la casse |
| `EVENT_CHANGED_MEANWHILE` | 409 | Event changed meanwhile | un autre organisateur a modifié l'événement entre la lecture et l'enregistrement de ce changement ; relire puis recommencer |
| `EVENT_NOT_IN_PREPARATION` | 409 | Event not in preparation | la buvette est ouverte ou clôturée : la carte ne change plus |
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu ou d'une autre association |
| `MENU_ITEM_NOT_FOUND` | 404 | Menu item not found | article inconnu sur la carte de cet événement |

Les refus se vérifient dans cet ordre, et seul le premier qui s'applique est renvoyé : `EVENT_NOT_FOUND`, `EVENT_NOT_IN_PREPARATION`, puis les erreurs de saisie, `MENU_ITEM_NOT_FOUND`, `MENU_ITEM_NAME_ALREADY_TAKEN`, et enfin `EVENT_CHANGED_MEANWHILE` à l'enregistrement. Une modification mal saisie d'un article inconnu reçoit donc 400. Une catégorie autre que `DRINK` ou `FOOD`, ou un JSON mal formé, donne le problem detail 400 « Bad Request » de Spring, sans liste `errors`. Sans session organisateur, chaque route répond 401 « Organizer session required ».

Le front atteint ces routes par les liens `addAMenuItem`, `reviseAMenuItem` et `removeAMenuItem` de `GET /api/events/{id}`.

### `POST /api/events/{eventId}/menu/items` : ajouter un article

```json
{"name": "Limonade 25 cl", "category": "DRINK", "priceCents": 200}
```

- 201 `{"id": "<uuid>"}`, sans `_links`, avec l'en-tête `Location: /api/events/<eventId>/menu/items/<uuid>`. L'article se place à la fin de la carte.
- 400, 404 ou 409 selon le tableau ci-dessus.

### `PUT /api/events/{eventId}/menu/items/{itemId}` : modifier un article

Même corps que l'ajout : la modification remplace tout l'article, qui garde son identifiant et sa place.

- 204.
- 400, 404 ou 409 selon le tableau ci-dessus.

### `DELETE /api/events/{eventId}/menu/items/{itemId}` : retirer un article

- 204.
- 404 `EVENT_NOT_FOUND` ou `MENU_ITEM_NOT_FOUND` ; 409 `EVENT_NOT_IN_PREPARATION` ou `EVENT_CHANGED_MEANWHILE`.

## Consigne gobelet

Trois routes : deux disent si la buvette prête des gobelets (`cup-lending`), la troisième fixe le montant de la consigne (`cup-deposit`). Le front les atteint par les liens `startLendingCups`, `stopLendingCups` et `setTheCupDeposit` de `GET /api/events/{id}`. Chaque refus est un problem detail qui porte la liste `errors` de son code, comme pour la carte. Sans session organisateur, chaque route répond 401 « Organizer session required ».

### `PUT /api/events/{eventId}/cup-lending` : commencer à prêter des gobelets

Le front l'atteint par le lien `startLendingCups`, présent seulement pour un événement en préparation dont la buvette ne prête pas de gobelets. Pas de corps : la consigne gobelet devient la consigne de départ, 1,00 € (`cupDepositCents` 100), fixée par le domaine. Une buvette qui avait cessé de prêter des gobelets repart elle aussi de 1,00 €, quel que soit son montant d'avant.

Rejouer la requête, ou l'envoyer à une buvette qui prête déjà des gobelets (depuis une page qui n'était plus à jour), est accepté : la consigne en place est gardée. C'est un `PUT` pour cela ([api-conventions.md](api-conventions.md#noms-des-relations-et-des-routes)). Toute requête acceptée compte comme un changement de l'événement.

- 204.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu ou d'une autre association |
| `EVENT_NOT_IN_PREPARATION` | 409 | Event not in preparation | la buvette est ouverte ou clôturée : la consigne ne change plus |
| `EVENT_CHANGED_MEANWHILE` | 409 | Event changed meanwhile | un autre organisateur a modifié l'événement entre la lecture et l'enregistrement de ce changement ; relire puis recommencer |

### `DELETE /api/events/{eventId}/cup-lending` : ne plus prêter de gobelets

Le front l'atteint par le lien `stopLendingCups`, présent seulement pour un événement en préparation dont la buvette prête des gobelets. Pas de corps : l'événement n'a plus de consigne gobelet (`lendsCups` à `false`, `cupDepositCents` 0), et le montant d'avant n'est pas gardé.

Rejouer la requête, ou l'envoyer à une buvette qui ne prête pas de gobelets, est accepté et la laisse sans consigne. Toute requête acceptée compte comme un changement de l'événement.

- 204.
- Les mêmes refus que `PUT …/cup-lending`.

### `PUT /api/events/{eventId}/cup-deposit` : fixer la consigne gobelet

Le front l'atteint par le lien `setTheCupDeposit`, présent seulement pour un événement en préparation dont la buvette prête des gobelets.

```json
{"cupDepositCents": 100}
```

La consigne remplace la précédente, quel que soit son montant. Elle est strictement au-dessus de 0 : 0 ne veut pas dire « pas de gobelets », c'est `DELETE …/cup-lending` qui le dit. Renvoyer le même montant est accepté et compte comme un changement de l'événement.

- 204.
- Les refus se vérifient dans l'ordre du tableau, et seul le premier qui s'applique est renvoyé : le use case charge d'abord l'événement, puis l'événement vérifie que sa buvette prête des gobelets avant de regarder le montant. Une consigne à 0 reçoit donc 404 sur un événement inconnu, et 409 `EVENT_LENDS_NO_CUPS` sur une buvette qui ne prête pas de gobelets.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu ou d'une autre association |
| `EVENT_NOT_IN_PREPARATION` | 409 | Event not in preparation | la buvette est ouverte ou clôturée : la consigne ne change plus |
| `EVENT_LENDS_NO_CUPS` | 409 | Event lends no cups | la buvette de l'événement ne prête pas de gobelets, par exemple parce qu'elle a cessé d'en prêter depuis la lecture de la page ; une telle buvette ne donne pas le lien `setTheCupDeposit` |
| `INVALID_CUP_DEPOSIT` | 400 | Invalid cup deposit | consigne de 0 ou négative |
| `EVENT_CHANGED_MEANWHILE` | 409 | Event changed meanwhile | un autre organisateur a modifié l'événement entre la lecture et l'enregistrement de ce changement ; relire puis recommencer |

Un montant qui n'est pas un entier, ou un JSON mal formé, donne le problem detail 400 « Bad Request » de Spring, sans liste `errors`.

## Terminal de paiement

### `PUT /api/events/{eventId}/payment-terminal` : fixer le terminal de paiement

Le front l'atteint par le lien `setThePaymentTerminal` de `GET /api/events/{id}`, présent seulement pour un événement en préparation.

```json
{"paymentTerminal": "NONE"}
```

`paymentTerminal` vaut `AVAILABLE` (la buvette a un terminal de paiement) ou `NONE` (elle n'en a pas, et n'encaisse qu'en espèces). Le réglage remplace le précédent ; renvoyer la même valeur est accepté et compte comme un changement de l'événement.

- 204.
- Chaque refus est un problem detail qui porte la liste `errors` de son code, comme pour la carte.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu ou d'une autre association |
| `EVENT_NOT_IN_PREPARATION` | 409 | Event not in preparation | la buvette est ouverte ou clôturée : le réglage ne change plus |
| `EVENT_CHANGED_MEANWHILE` | 409 | Event changed meanwhile | un autre organisateur a modifié l'événement entre la lecture et l'enregistrement de ce changement ; relire puis recommencer |

Une valeur autre que `AVAILABLE` ou `NONE`, ou un JSON mal formé, donne le problem detail 400 « Bad Request » de Spring, sans liste `errors`. Sans session organisateur, la route répond 401 « Organizer session required ».

## Reprise des réglages de la buvette

### `POST /api/events/{eventId}/stand-setup/copied-from/{copiedFromId}` : reprendre les réglages d'un autre événement

Le front l'atteint par le lien `copyAStandSetup` d'une entrée de `standSetupsToCopy` de `GET /api/events/{id}`. Sans corps. L'événement `eventId` prend la carte (mêmes articles, même ordre, mêmes noms, catégories et prix, chaque article sous un nouvel identifiant), la consigne gobelet et le terminal de paiement de l'événement `copiedFromId` ; ni son nom, ni sa date, ni son fond de caisse, ni son code d'accès ne changent, et l'événement repris ne change pas.

- 204.
- Chaque refus est un problem detail qui porte la liste `errors` de son code. Les refus se vérifient dans l'ordre du tableau, et seul le premier qui s'applique est renvoyé : l'événement à changer est vérifié avant l'événement repris.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | l'un des deux événements est inconnu ou d'une autre association |
| `EVENT_NOT_IN_PREPARATION` | 409 | Event not in preparation | la buvette de l'événement à changer est ouverte ou clôturée |
| `MENU_NOT_EMPTY` | 409 | Menu not empty | la carte de l'événement à changer a au moins un article |
| `NOTHING_TO_COPY` | 409 | Nothing to copy | la carte de l'événement repris est vide |
| `EVENT_CHANGED_MEANWHILE` | 409 | Event changed meanwhile | l'événement a été modifié entre la lecture et l'enregistrement de la reprise ; relire puis recommencer |

Sans session organisateur, la route répond 401 « Organizer session required ».

## Ouverture de la buvette

### `POST /api/events/{eventId}/opening` : ouvrir la buvette

Le front l'atteint par le lien `openTheStand` de `GET /api/events/{id}`, présent seulement pour un événement en préparation dont la carte a au moins un article. Pas de corps.

L'événement passe à l'état `OPEN` : sa carte, sa consigne gobelet et son terminal de paiement ne changent plus, et `GET /api/events/{id}` porte désormais `cashRegisterPath`. Une seconde ouverture est refusée : `POST`, et non `PUT`, parce que l'action ne se rejoue pas à l'identique ([api-conventions.md](api-conventions.md#noms-des-relations-et-des-routes)).

- 204.
- Chaque refus est un problem detail qui porte la liste `errors` de son code. Les refus se vérifient dans l'ordre du tableau, et seul le premier qui s'applique est renvoyé.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu ou d'une autre association |
| `EVENT_NOT_IN_PREPARATION` | 409 | Event not in preparation | la buvette est déjà ouverte, ou clôturée : une buvette clôturée ne se rouvre pas |
| `EMPTY_MENU` | 409 | Empty menu | la carte n'a aucun article |
| `EVENT_CHANGED_MEANWHILE` | 409 | Event changed meanwhile | un autre organisateur a modifié l'événement entre la lecture et l'enregistrement de l'ouverture ; relire puis recommencer |

Sans session organisateur, la route répond 401 « Organizer session required ».

## Clôture de la buvette

### `POST /api/events/{eventId}/closing` : clôturer la buvette

Le front l'atteint par le lien `closeTheStand` de `GET /api/events/{id}`, présent seulement pour une buvette ouverte, qu'elle ait vendu ou non. Pas de corps.

L'événement passe à l'état `CLOSED`, pour de bon, avec l'heure de la clôture, celle du serveur (`closedAt`) ; il garde tout le reste tel qu'il a été servi, et `GET /api/events/{id}` ne porte plus `cashRegisterPath`. Toute route de la caisse bénévoles répond désormais 409 `STAND_CLOSED` (voir [Caisse bénévoles](#caisse-bénévoles)). Une seconde clôture est refusée et garde l'heure de la première : `POST`, comme l'ouverture.

- 204.
- Chaque refus est un problem detail qui porte la liste `errors` de son code ; seul le premier qui s'applique est renvoyé.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu ou d'une autre association |
| `EVENT_NOT_OPEN` | 409 | Event not open | l'événement est encore en préparation |
| `STAND_CLOSED` | 409 | Stand closed | la buvette est déjà clôturée |
| `EVENT_CHANGED_MEANWHILE` | 409 | Event changed meanwhile | un autre organisateur a modifié l'événement entre la lecture et l'enregistrement de la clôture ; relire puis recommencer |

Sans session organisateur, la route répond 401 « Organizer session required ».

## Bilan

### `GET /api/events/{eventId}/report` : afficher le bilan de l'événement

Le front l'atteint par le lien `showTheEventReport` de `GET /api/events/{id}`, présent pour une buvette ouverte ou clôturée. Le bilan se calcule à chaque lecture, d'après les ventes de l'événement, ses retours de gobelets, son fond de caisse et sa carte figée ; il n'est jamais enregistré.

- 200 :

```json
{"provisional": true,
 "salesCount": 2, "totalPaidCents": 1100, "paidInCashCents": 850, "paidByCardCents": 250, "expectedCashCents": 15750,
 "lines": [{"name": "Limonade 25 cl", "quantitySold": 2, "amountCents": 400},
           {"name": "Crêpe", "quantitySold": 2, "amountCents": 500}],
 "itemsTotalCents": 900,
 "lendsCups": true, "cupsLent": 2, "cupDepositsPaidCents": 200,
 "cupsReturned": 1, "cupDepositsRefundedCents": 100, "cupsNotReturned": 1,
 "cancelledSalesCount": 1, "cancelledSalesTotalCents": 200,
 "_links": {"self": {"href": "/api/events/<uuid>/report", "method": "GET"}}}
```

- `provisional` vaut `true` tant que la buvette est ouverte : le bilan bouge avec chaque vente et chaque retour de gobelets ; `false` une fois la buvette clôturée.
- Seules les ventes payées comptent dans `salesCount`, `totalPaidCents` (consignes comprises), `paidInCashCents`, `paidByCardCents`, `lines`, `cupsLent` et `cupDepositsPaidCents` ; les ventes annulées se comptent à part, dans `cancelledSalesCount` et `cancelledSalesTotalCents`.
- `expectedCashCents`, les espèces attendues dans la caisse, est le fond de caisse plus les ventes payées en espèces, moins les consignes rendues (`cupDepositsRefundedCents`), toujours rendues en espèces, même pour des gobelets dont la consigne a été payée par carte.
- `cupsReturned` et `cupDepositsRefundedCents` additionnent les retours de gobelets de l'événement (voir [`POST /api/cash-registers/{eventId}/cup-returns`](#post-apicash-registerseventidcup-returns--rendre-des-gobelets)). `cupsNotReturned` est `cupsLent` moins `cupsReturned` : il est négatif quand plus de gobelets sont revenus que les ventes payées n'en comptent (une vente annulée, une vente jamais enregistrée).
- `lines` liste chaque article de la carte, dans l'ordre de la carte, vendu ou non (`quantitySold` à 0 et `amountCents` à 0) ; `itemsTotalCents` additionne les lignes, sans les consignes.
- `lendsCups` dit si la buvette prête des gobelets ; le front ne montre les gobelets que d'après lui, et, sans vente payée, seulement si des gobelets sont revenus (`cupsReturned` au-dessus de 0).
- `_links` : `self` seulement.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu ou d'une autre association |
| `EVENT_NOT_OPEN` | 409 | Event not open | l'événement est encore en préparation : il n'a pas de bilan |

Sans session organisateur, la route répond 401 « Organizer session required » ; un jeton bénévole reçoit 403 « Organizer access required ».

## Ventes de l'événement

### `GET /api/events/{eventId}/sales` : lister les ventes

Le front l'atteint par le lien `listTheSales` de `GET /api/events/{id}`, présent pour une buvette ouverte ou clôturée. La route rend toutes les ventes de l'événement, payées et annulées, la plus récente d'abord (`paidAt` décroissant), sans filtre ni pagination.

- 200 :

```json
{"sales": [{"id": "<saleId>", "paidAt": "2027-06-13T13:50:00Z", "paymentMethod": "CARD", "totalCents": 250,
            "lines": [{"name": "Crêpe", "quantity": 1}], "cups": 0,
            "_links": {"cancelASaleAfterwards": {"href": "/api/events/<uuid>/sales/<saleId>", "method": "DELETE"}}},
           {"id": "<saleId>", "paidAt": "2027-06-13T13:42:00Z", "paymentMethod": "CASH", "totalCents": 850,
            "lines": [{"name": "Limonade 25 cl", "quantity": 2}, {"name": "Crêpe", "quantity": 1}], "cups": 2,
            "cancelledAt": "2027-06-13T13:44:00Z", "_links": {}}],
 "_links": {"self": {"href": "/api/events/<uuid>/sales", "method": "GET"}}}
```

- `sales` est vide tant qu'aucune vente n'est enregistrée. L'ordre est celui du domaine : le front l'affiche tel quel, sans retrier.
- `paidAt` est l'heure du paiement et `cancelledAt` celle de l'annulation, celles du serveur, en UTC ; le front les affiche à l'heure de l'appareil. `cancelledAt` n'est présent que pour une vente annulée : le champ est absent, et non `null`, pour une vente payée.
- `paymentMethod` vaut `CASH` ou `CARD`. `totalCents` est le total de la vente, consigne comprise, tel qu'il a été payé, même pour une vente annulée.
- `lines` liste les articles de la vente, aux noms recopiés au paiement, dans l'ordre de la carte, chacun avec sa `quantity` ; `cups` est le nombre de gobelets de la vente, 0 sans gobelet.
- `_links` : `self` pour la liste. Chaque vente porte ses propres `_links` : `cancelASaleAfterwards` pour une vente payée ([`DELETE /api/events/{eventId}/sales/{saleId}`](#delete-apieventseventidsalessaleid--annuler-une-vente-après-coup)), rien (`{}`) pour une vente annulée. Une vente listée ne porte que les actions de l'organisateur : jamais `cancelASale`, réservé à la caisse.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu ou d'une autre association |
| `EVENT_NOT_OPEN` | 409 | Event not open | l'événement est encore en préparation : il n'a pas de ventes |

Sans session organisateur, la route répond 401 « Organizer session required » ; un jeton bénévole reçoit 403 « Organizer access required ».

### `DELETE /api/events/{eventId}/sales/{saleId}` : annuler une vente après coup

Le front l'atteint par le lien `cancelASaleAfterwards` d'une vente payée de la liste, avec le jeton organisateur et sans corps, buvette ouverte comme clôturée. La vente n'est pas supprimée : elle reste enregistrée, annulée, avec tout ce qu'elle portait et l'heure de l'annulation, celle du serveur, et ne compte plus dans le bilan. Ni l'événement ni la buvette ne changent : une buvette clôturée le reste.

- 204, sans corps : le front relit l'événement, le bilan et les ventes, où la vente porte alors son `cancelledAt` et des `_links` vides.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu ou d'une autre association |
| `EVENT_NOT_OPEN` | 409 | Event not open | l'événement est encore en préparation : il n'a pas de vente à annuler |
| `SALE_NOT_FOUND` | 404 | Sale not found | aucune vente sous ce `saleId`, ou la vente d'un autre événement, qui n'est alors pas annulée |
| `SALE_ALREADY_CANCELLED` | 409 | Sale already cancelled | la vente est déjà annulée, par un bénévole ou par l'organisateur : elle garde l'heure de sa première annulation |

La route relit l'événement avant la vente : les refus se vérifient dans l'ordre du tableau, et seul le premier qui s'applique est renvoyé. Sans session organisateur, la route répond 401 « Organizer session required » ; un jeton bénévole, même de cet événement, reçoit 403 « Organizer access required », et la vente n'est pas annulée.

## Caisse bénévoles

Les routes de la caisse sont sous `/api/cash-registers/{eventId}`, où `{eventId}` est l'identifiant de l'événement que porte le QR code (`cashRegisterPath`). L'entrée dans la caisse et sa lecture sont des points d'entrée : le front construit leur adresse d'après celle de la page, et ni la session ni la caisse n'ont de `self`. La caisse porte les liens de ses actions : `takeAnOrder`, que le front suit pour calculer le total d'une commande, et `returnCups`, seulement si la buvette prête des gobelets, pour enregistrer un retour de gobelets ; le total porte les liens d'encaissement, et la vente enregistrée le lien `cancelASale` ([api-conventions.md](api-conventions.md#format-des-réponses)).

Elles ont leur propre chaîne de sécurité, sans état elle aussi. Le bénévole n'a pas de compte : le bon code d'accès lui donne un jeton de session bénévole, un JWT signé en HS256 avec le même `ORGANIZER_TOKEN_SECRET`, de scope `VOLUNTEER`, dont le sujet (`sub`) est l'`EventId`, valable 12 heures. Il ouvre la caisse de cet événement seulement, et aucune route de l'organisateur (403 « Organizer access required ») ; le jeton organisateur, lui, n'ouvre pas la caisse. Toute autre méthode ou tout autre chemin sous `/api/cash-registers` répond 401 « Volunteer session required ».

Une fois la buvette clôturée, chaque route de la caisse répond 409 « Stand closed » (`STAND_CLOSED`) : le bon code ne donne plus de jeton, et le jeton d'un bénévole déjà entré, qui n'est pas révoqué, n'ouvre plus rien jusqu'à son expiration.

### `POST /api/cash-registers/{eventId}/session` : entrer dans la caisse

Sans jeton, avec l'en-tête `X-Device-Id`, qui identifie le téléphone : un UUID que le front tire une fois par navigateur et garde dans son `localStorage`.

```http
X-Device-Id: 3f9a1c2e-7b4d-4e8f-a6c1-0d2b5e7f9a13
```

```json
{"accessCode": "4821"}
```

`accessCode` est le code tel que tapé, zéro initial compris, sans contrôle de format : un code mal formé est un code faux.

- 200 `{"token": "<jwt>", "expiresAt": "2027-06-14T20:00:00Z"}` (expiration à la seconde, donnée à titre indicatif : le front ne la lit pas, seul le 401 de la caisse fait foi). Entrer ne modifie pas l'événement.
- Chaque refus est un problem detail qui porte la liste `errors` de son code. Les refus se vérifient dans l'ordre du tableau, et seul le premier qui s'applique est renvoyé : un événement en préparation est refusé sans que le code soit regardé.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `TOO_MANY_WRONG_ACCESS_CODES` | 429 | Too many wrong access codes | la limite des codes faux est atteinte : 5 dans la minute pour cet événement sur ce `X-Device-Id`, ou 30 pour cet événement, tous téléphones confondus ; même le bon code est refusé, une minute au plus |
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu |
| `EVENT_NOT_OPEN` | 409 | Event not open | l'événement est encore en préparation |
| `STAND_CLOSED` | 409 | Stand closed | la buvette est clôturée |
| `WRONG_VOLUNTEER_ACCESS_CODE` | 400 | Wrong volunteer access code | le code n'est pas celui de l'événement, y compris un code mal formé ou celui d'une autre buvette |

Un code faux répond 400, et non 401, que le front lit comme une session expirée.

`TOO_MANY_WRONG_ACCESS_CODES` n'est pas un refus métier mais une limite de débit, posée par un filtre devant la route (`WrongAccessCodeLimitFilter`) : il répond avant que le code soit regardé, avec le même format de problem detail (`detail` : « Too many wrong access codes were typed: try again in a minute. »). Il prend un essai avant de laisser passer la requête et le rend si la réponse n'est pas un 400 : il compte donc un code faux pour chaque réponse 400 de cette route, c'est-à-dire un code faux, mais aussi un corps sans `accessCode` ou un JSON mal formé (le problem detail 400 « Bad Request » de Spring, sans liste `errors`). Un essai refusé par la limite n'est pas compté, pas plus qu'un 404 ou un 409 (`EVENT_NOT_OPEN`, `STAND_CLOSED`). Les essais reviennent tous d'un coup à la fin de la minute en cours, comptée depuis le premier essai : un refus dure une minute au plus. Le compte vit en mémoire du serveur : un redémarrage le remet à zéro.

Sans en-tête `X-Device-Id`, ou si sa valeur n'est pas un UUID, la route répond 400 « Bad Request » (`detail` : « The X-Device-Id header must carry the id of the phone. »), sans liste `errors`, sans regarder le code ni compter de code faux.

### `GET /api/cash-registers/{eventId}` : afficher la caisse

Avec le jeton de session bénévole de cet événement dans `Authorization: Bearer <jeton>`.

- 200, la carte dans son ordre et la consigne gobelet, sans le code d'accès, le fond de caisse ni la catégorie des articles :

```json
{"eventName": "Fête du village",
 "menu": [{"id": "<itemId>", "name": "Limonade 25 cl", "priceCents": 200},
          {"id": "<itemId>", "name": "Crêpe", "priceCents": 250}],
 "lendsCups": true, "cupDepositCents": 100,
 "_links": {"takeAnOrder": {"href": "/api/cash-registers/<eventId>/order-total", "method": "POST"},
            "returnCups": {"href": "/api/cash-registers/<eventId>/cup-returns", "method": "POST"}}}
```

- `lendsCups` dit si la buvette prête des gobelets ; `cupDepositCents` est sa consigne gobelet, au-dessus de 0 quand elle en prête, 0 sinon. Le front n'affiche les gobelets que d'après `lendsCups`.
- `_links` : `takeAnOrder` quand la buvette prend des commandes (`OpenStand.availableActions`), aujourd'hui toujours ; `returnCups` en plus quand elle prête des gobelets (`lendsCups`), absent sinon. Pas de `self`.

- 401 « Volunteer session required » (avec l'en-tête `WWW-Authenticate: Bearer`) quand le jeton manque, a expiré, n'a pas d'expiration (`exp`), a été modifié, n'a pas été signé avec ce secret, est le jeton bénévole d'un autre événement, ou un jeton organisateur. Le 401 ne dit pas lequel ; la raison va dans les logs du serveur.
- 404 « Event not found » (`EVENT_NOT_FOUND`) pour un événement inconnu.
- 409 « Event not open » (`EVENT_NOT_OPEN`) pour un événement encore en préparation (seule une buvette ouverte donne un jeton), et 409 « Stand closed » (`STAND_CLOSED`) une fois la buvette clôturée.

### `POST /api/cash-registers/{eventId}/order-total` : saisir une commande

Le front l'atteint par le lien `takeAnOrder` de la caisse, avec le jeton de session bénévole de cet événement, à chaque changement de la commande en cours. La route calcule la commande au prix de la carte et à la consigne gobelet de la buvette, sans rien enregistrer : elle ne modifie pas l'événement, et deux téléphones ne se gênent jamais. C'est un `POST` parce que l'entrée est un corps ([api-conventions.md](api-conventions.md#noms-des-relations-et-des-routes)).

```json
{"quantities": {"<lemonadeId>": 2, "<crepeId>": 1}, "cups": 2}
```

`quantities` associe à l'identifiant de chaque article commandé sa quantité ; un article absent n'est pas commandé. `cups` est le nombre de gobelets pris par le client.

- 200 :

```json
{"lines": [{"menuItemId": "<lemonadeId>", "name": "Limonade 25 cl", "priceCents": 200, "quantity": 2, "amountCents": 400},
           {"menuItemId": "<crepeId>", "name": "Crêpe", "priceCents": 250, "quantity": 1, "amountCents": 250}],
 "cups": 2, "cupDepositCents": 100, "cupDepositTotalCents": 200, "totalCents": 850,
 "_links": {"payAnOrderInCash": {"href": "/api/cash-registers/<eventId>/sales/cash", "method": "POST"},
            "payAnOrderByCard": {"href": "/api/cash-registers/<eventId>/sales/card", "method": "POST"}}}
```

- `_links` : `payAnOrderInCash` quand la commande a au moins un article ou un gobelet (`Order.availableActions`), et `payAnOrderByCard` en plus si la buvette a un terminal de paiement (`paymentTerminal` de l'événement à `AVAILABLE`, figé à l'ouverture) ; une commande vide n'en a aucun. Chaque moyen de paiement a son lien, pour qu'une buvette sans terminal de paiement n'offre que les espèces. Pas de `self`.

- `lines` suit l'ordre de la carte, quel que soit l'ordre de `quantities` ; `amountCents` est le prix multiplié par la quantité. Une commande vide donne `lines` vide et `totalCents` 0.
- `cupDepositTotalCents` est `cups` multiplié par la consigne gobelet `cupDepositCents` ; `totalCents` est la somme des lignes plus `cupDepositTotalCents`.
- Chaque refus est un problem detail qui porte la liste `errors` de son code ; un seul refus à la fois. L'événement est vérifié d'abord, puis le nombre de gobelets, puis chaque article.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu |
| `EVENT_NOT_OPEN` | 409 | Event not open | l'événement est encore en préparation |
| `STAND_CLOSED` | 409 | Stand closed | la buvette est clôturée |
| `INVALID_CUP_COUNT` | 400 | Invalid cup count | `cups` négatif |
| `STAND_LENDS_NO_CUPS` | 400 | Stand lends no cups | des gobelets alors que la buvette n'en prête pas |
| `MENU_ITEM_NOT_FOUND` | 404 | Menu item not found | un article qui n'est pas sur la carte de cette buvette |
| `INVALID_QUANTITY` | 400 | Invalid quantity | une quantité de 0 ou moins |

Sans session bénévole de cet événement (jeton absent, expiré, d'une autre caisse ou d'organisateur), la route répond 401 « Volunteer session required », comme la lecture de la caisse. Un JSON mal formé donne le problem detail 400 « Bad Request » de Spring, sans liste `errors`.

### `POST /api/cash-registers/{eventId}/sales/cash` et `…/sales/card` : encaisser une commande en espèces ou par carte

Le front atteint chacune par son lien du total de la commande, `payAnOrderInCash` ou `payAnOrderByCard`, avec le jeton de session bénévole de cet événement. La route calcule la commande comme `order-total`, au prix de la carte et à la consigne gobelet figées de la buvette, et l'enregistre comme une vente de l'événement, avec les noms, prix et consigne payés, son moyen de paiement (`CASH` pour `/cash`, `CARD` pour `/card`, sur le terminal de paiement) et l'heure du paiement.

```json
{"saleId": "<uuid>", "quantities": {"<lemonadeId>": 2, "<crepeId>": 1}, "cups": 2}
```

`saleId` est tiré au hasard par le téléphone pour chaque commande : rejouer la même requête (la réponse s'est perdue) n'enregistre qu'une vente.

- 201 :

```json
{"id": "<uuid>", "totalCents": 850, "paymentMethod": "CASH",
 "_links": {"cancelASale": {"href": "/api/cash-registers/<eventId>/sales/<uuid>", "method": "DELETE"}}}
```

- `_links` : `cancelASale`, que porte toute vente payée (`PaidSale.availableActions`, dont la caisse ne garde que `CANCEL_A_SALE`). Pas de `self`, faute de route de lecture d'une vente.

- Rejouer le même `saleId` sur la même route avec la même commande répond de nouveau 201 avec la même vente, qui garde l'heure du premier paiement. Le même `saleId` avec une autre commande, ou sur l'autre route, est refusé (`SALE_ALREADY_RECORDED`). Une fois la vente annulée, tout paiement sous son `saleId` est refusé, même pour la même commande (`SALE_CANCELLED`) : la commande s'encaisse de nouveau sous un nouveau `saleId`.
- Une fois la buvette clôturée, aucun paiement n'est plus enregistré (`STAND_CLOSED`, parmi les refus de `order-total`). Rien ne verrouille pourtant la buvette pendant l'enregistrement : un paiement arrivé à l'instant même de la clôture peut encore s'enregistrer, et apparaît alors au bilan dès sa lecture suivante.
- Sur `…/sales/card`, `STAND_TAKES_NO_CARD_PAYMENTS` passe avant le chiffrage de la commande, dès que la buvette est lue ouverte : il est renvoyé plutôt que `STAND_LENDS_NO_CUPS`, `MENU_ITEM_NOT_FOUND` ou `NOTHING_TO_PAY`. Une telle buvette ne donne pas le lien `payAnOrderByCard` : ce refus ne s'atteint qu'en construisant l'adresse.
- Les refus de `order-total` s'appliquent, dans le même ordre, puis :

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `STAND_TAKES_NO_CARD_PAYMENTS` | 400 | Stand takes no card payments | `…/sales/card` seulement : la buvette n'a pas de terminal de paiement ; aucune vente n'est enregistrée |
| `NOTHING_TO_PAY` | 400 | Nothing to pay | une commande sans article ni gobelet |
| `SALE_ALREADY_RECORDED` | 409 | Sale already recorded | une autre commande, un autre moyen de paiement ou un autre événement, déjà payé sous ce `saleId` |
| `SALE_CANCELLED` | 409 | Sale cancelled | la vente enregistrée sous ce `saleId` est annulée |

Sans session bénévole de cet événement, chaque route répond 401 « Volunteer session required », comme `order-total`.

### `DELETE /api/cash-registers/{eventId}/sales/{saleId}` : annuler une vente

Le front l'atteint par le lien `cancelASale` de la vente qu'il vient d'enregistrer, avec le jeton de session bénévole de cet événement et sans corps. La vente n'est pas supprimée : elle reste enregistrée, annulée, avec tout ce qu'elle portait et l'heure de l'annulation, celle du serveur. Ni la buvette ni l'événement ne changent. C'est un `PUT` : le rejouer laisse la vente telle quelle, même si la réponse est alors un refus ([api-conventions.md](api-conventions.md#noms-des-relations-et-des-routes)).

- 200 :

```json
{"id": "<uuid>", "totalCents": 400, "paymentMethod": "CASH", "_links": {}}
```

- `totalCents` et `paymentMethod` sont ceux de la vente annulée : le front en tire le rappel de ce qu'il faut rendre au client.
- `_links` est vide : une vente annulée n'offre plus rien (`CancelledSale.availableActions`).
- Rejouer la même requête (la réponse s'est perdue) est refusé en 409 `SALE_ALREADY_CANCELLED`, comme toute annulation d'une vente déjà annulée, par exemple par l'organisateur : la vente garde l'heure de sa première annulation.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu |
| `EVENT_NOT_OPEN` | 409 | Event not open | l'événement est encore en préparation |
| `STAND_CLOSED` | 409 | Stand closed | la buvette est clôturée : la vente n'est pas annulée |
| `SALE_NOT_FOUND` | 404 | Sale not found | aucune vente sous ce `saleId`, ou la vente d'un autre événement, qui n'est alors pas annulée |
| `SALE_ALREADY_CANCELLED` | 409 | Sale already cancelled | la vente est déjà annulée, par ce téléphone (la réponse s'est perdue) ou par l'organisateur : elle garde l'heure de sa première annulation |

La route relit la buvette avant la vente : les refus se vérifient dans l'ordre du tableau, et seul le premier qui s'applique est renvoyé. Seule une buvette ouverte annule une vente. Sans session bénévole de cet événement (jeton absent, expiré, d'une autre caisse ou d'organisateur), elle répond 401 « Volunteer session required », et la vente n'est pas annulée.

### `POST /api/cash-registers/{eventId}/cup-returns` : rendre des gobelets

Le front l'atteint par le lien `returnCups` de la caisse, présent seulement si la buvette prête des gobelets, avec le jeton de session bénévole de cet événement. La route enregistre un retour de gobelets de l'événement, à part des ventes et de la commande en cours : le nombre de gobelets rendus, la consigne gobelet figée de la buvette, remboursée pour chacun, et l'heure du retour, celle du serveur. Ni la buvette ni l'événement ne changent, et deux téléphones ne se gênent jamais. Les gobelets rendus ne sont pas comparés aux gobelets des ventes : il peut en revenir plus que les ventes n'en comptent.

```json
{"cupReturnId": "<uuid>", "cups": 2}
```

`cupReturnId` est tiré au hasard par le téléphone pour chaque retour : rejouer la même requête (la réponse s'est perdue) n'enregistre qu'un retour. `cups` est le nombre de gobelets rendus, 1 ou plus.

- 201 :

```json
{"id": "<uuid>", "cups": 2, "refundCents": 200}
```

- `refundCents` est ce que le bénévole rend au client, en espèces : `cups` multiplié par la consigne gobelet de la buvette. C'est l'API qui le calcule.
- Pas de `_links` : un retour de gobelets n'offre aucune action, il ne s'annule pas, et n'a pas de route de lecture (donc pas de `self`).
- Rejouer le même `cupReturnId` avec le même nombre de gobelets répond de nouveau 201 avec le même retour, qui garde l'heure à laquelle il a été enregistré la première fois. Le même `cupReturnId` avec un autre nombre de gobelets, ou pour un autre événement, est refusé (`CUP_RETURN_ALREADY_RECORDED`), et le retour enregistré reste tel quel.
- Chaque refus est un problem detail qui porte la liste `errors` de son code. Les refus se vérifient dans l'ordre du tableau, et seul le premier qui s'applique est renvoyé : le nombre de gobelets est vérifié avant que la buvette soit lue, si bien que 0 gobelet reçoit `NO_CUPS_TO_RETURN` même pour une buvette qui ne prête pas de gobelets.

| Code d'erreur | Statut | `title` | Cas |
|---|---|---|---|
| `NO_CUPS_TO_RETURN` | 400 | No cups to return | `cups` à 0 ou négatif |
| `EVENT_NOT_FOUND` | 404 | Event not found | événement inconnu |
| `EVENT_NOT_OPEN` | 409 | Event not open | l'événement est encore en préparation |
| `STAND_CLOSED` | 409 | Stand closed | la buvette est clôturée : aucun retour n'est enregistré |
| `STAND_LENDS_NO_CUPS` | 400 | Stand lends no cups | la buvette ne prête pas de gobelets, et n'en reprend pas |
| `CUP_RETURN_ALREADY_RECORDED` | 409 | Cup return already recorded | un autre nombre de gobelets, ou un autre événement, déjà remboursé sous ce `cupReturnId` |

Une buvette qui ne prête pas de gobelets, ou qui n'est pas ouverte, ne donne pas le lien `returnCups` : `STAND_LENDS_NO_CUPS` et `EVENT_NOT_OPEN` ne s'atteignent qu'en construisant l'adresse, et `STAND_CLOSED` qu'avec un lien lu avant la clôture. Sans session bénévole de cet événement (jeton absent, expiré, d'une autre caisse ou d'organisateur), la route répond 401 « Volunteer session required », et aucun retour n'est enregistré. Un JSON mal formé donne le problem detail 400 « Bad Request » de Spring, sans liste `errors`.
