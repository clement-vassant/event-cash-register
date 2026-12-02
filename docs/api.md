# API

L'API répond sous `/api`. Les corps sont en JSON, les montants en centimes.

## Session organisateur

L'organisateur se connecte avec le mot de passe unique `ORGANIZER_PASSWORD`. La session tient dans le cookie `JSESSIONID`. Toute route `/api/**` autre que la connexion répond 401 « Organizer session required » quand l'organisateur n'est pas connecté.

Toutes les erreurs suivent les *problem details* de la RFC 9457 (`application/problem+json`) : `title`, `status`, `detail`, `instance`, plus des champs propres à certaines erreurs, comme `errors`. Exemple :

```json
{"title": "Event not found", "status": 404, "detail": "No event has the id 00000000-0000-0000-0000-000000000000.", "instance": "/api/events/00000000-0000-0000-0000-000000000000"}
```

La protection CSRF suit le mode « SPA » de Spring Security : le back pose le cookie `XSRF-TOKEN`, le front renvoie sa valeur dans l'en-tête `X-XSRF-TOKEN` sur chaque `POST`, `PUT` ou `DELETE` (`fetch` avec `credentials: 'same-origin'`). Le jeton change à la connexion : le front le relit à chaque requête.

| Requête | Réponse |
|---|---|
| `POST /api/organizer/session` `{"password": "..."}` | 204 connecté ; 401 « Wrong organizer password » si le mot de passe est faux ou vide |
| `GET /api/organizer/session` | 204 si l'organisateur est connecté, 401 sinon |
| `DELETE /api/organizer/session` | 204, déconnexion |

## Événements

### `POST /api/events` : préparer un événement

```json
{"name": "Fête du village", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}
```

- 201 `{"id": "<uuid>"}`, avec l'en-tête `Location: /api/events/<uuid>`.
- 400 « Event preparation refused », avec la liste `errors` : tous les refus à la fois, dans l'ordre nom, fond de caisse, code, parmi `EMPTY_EVENT_NAME`, `EVENT_NAME_TOO_LONG`, `NEGATIVE_CASH_FLOAT`, `INVALID_VOLUNTEER_ACCESS_CODE`.
- 400 « Bad Request », problem detail de Spring sans liste `errors`, quand la date ou le JSON est mal formé.

### `GET /api/events/{id}` : afficher un événement

- 200 :

```json
{"id": "<uuid>", "name": "Fête du village", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821", "status": "IN_PREPARATION",
 "menu": [{"id": "<uuid>", "name": "Limonade 25 cl", "category": "DRINK", "priceCents": 200, "servedInCup": true, "soldOut": false}]}
```

- `status` vaut `IN_PREPARATION`, `OPEN` ou `CLOSED`.
- `menu` liste les articles dans l'ordre où ils ont été ajoutés ; il est vide pour un événement qui vient d'être préparé. `category` vaut `DRINK` ou `FOOD` ; `soldOut` n'est vrai que buvette ouverte.
- 404 « Event not found » pour un identifiant inconnu.

## Carte

Les routes de la carte sont sous `/api/events/{eventId}/menu/items`. Un refus renvoie `{"errors": [...]}` ; seules les erreurs de saisie viennent à plusieurs, dans l'ordre nom puis prix.

| Code d'erreur | Statut | Cas |
|---|---|---|
| `EMPTY_MENU_ITEM_NAME` | 400 | nom vide une fois les espaces retirés |
| `MENU_ITEM_NAME_TOO_LONG` | 400 | nom de plus de 40 caractères |
| `INVALID_PRICE` | 400 | prix nul ou négatif |
| `MENU_ITEM_NAME_ALREADY_TAKEN` | 409 | un autre article de la carte porte ce nom, sans tenir compte de la casse |
| `MENU_NO_LONGER_REVISABLE` | 409 | ajout, modification ou retrait alors que l'événement n'est plus en préparation |
| `BAR_NOT_OPEN` | 409 | rupture ou remise en vente alors que la buvette n'est pas ouverte |
| `EVENT_CHANGED_MEANWHILE` | 409 | un autre organisateur a modifié l'événement entre la lecture et l'enregistrement de ce changement ; relire puis recommencer |
| `EVENT_NOT_FOUND` | 404 | événement inconnu |
| `MENU_ITEM_NOT_FOUND` | 404 | article inconnu sur la carte de cet événement |

Les erreurs de saisie passent avant `MENU_ITEM_NAME_ALREADY_TAKEN`. Une catégorie autre que `DRINK` ou `FOOD`, ou un JSON mal formé, donne un 400 sans liste `errors`. Sans session organisateur, chaque route répond 401.

### `POST /api/events/{eventId}/menu/items` : ajouter un article

```json
{"name": "Limonade 25 cl", "category": "DRINK", "priceCents": 200, "servedInCup": true}
```

- 201 `{"id": "<uuid>"}`, avec l'en-tête `Location: /api/events/<eventId>/menu/items/<uuid>`. L'article se place à la fin de la carte.
- 400, 404 ou 409 selon le tableau ci-dessus.

### `PUT /api/events/{eventId}/menu/items/{itemId}` : modifier un article

Même corps que l'ajout : la modification remplace tout l'article, qui garde son identifiant et sa place.

- 204.
- 400, 404 ou 409 selon le tableau ci-dessus.

### `DELETE /api/events/{eventId}/menu/items/{itemId}` : retirer un article

- 204.
- 404 `EVENT_NOT_FOUND` ou `MENU_ITEM_NOT_FOUND` ; 409 `MENU_NO_LONGER_REVISABLE`.

### `PUT /api/events/{eventId}/menu/items/{itemId}/sold-out` : marquer un article en rupture

- 204, y compris pour un article déjà en rupture.
- 404 `EVENT_NOT_FOUND` ou `MENU_ITEM_NOT_FOUND` ; 409 `BAR_NOT_OPEN`.

### `DELETE /api/events/{eventId}/menu/items/{itemId}/sold-out` : remettre un article en vente

- 204, y compris pour un article déjà en vente.
- 404 `EVENT_NOT_FOUND` ou `MENU_ITEM_NOT_FOUND` ; 409 `BAR_NOT_OPEN`.
