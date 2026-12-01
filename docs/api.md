# API

L'API répond sous `/api`. Les corps sont en JSON, les montants en centimes.

## Session organisateur

L'organisateur se connecte avec le mot de passe unique `ORGANIZER_PASSWORD`. La session tient dans le cookie `JSESSIONID`. Toute route `/api/**` autre que la connexion répond 401, sans corps, quand l'organisateur n'est pas connecté.

La protection CSRF suit le mode « SPA » de Spring Security : le back pose le cookie `XSRF-TOKEN`, le front renvoie sa valeur dans l'en-tête `X-XSRF-TOKEN` sur chaque `POST`, `PUT` ou `DELETE` (`fetch` avec `credentials: 'same-origin'`). Le jeton change à la connexion : le front le relit à chaque requête.

| Requête | Réponse |
|---|---|
| `POST /api/organizer/session` `{"password": "..."}` | 204 connecté ; 401 mot de passe faux ou vide |
| `GET /api/organizer/session` | 204 si l'organisateur est connecté, 401 sinon |
| `DELETE /api/organizer/session` | 204, déconnexion |

## Événements

### `POST /api/events` : préparer un événement

```json
{"name": "Fête du village", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}
```

- 201 `{"id": "<uuid>"}`, avec l'en-tête `Location: /api/events/<uuid>`.
- 400 `{"errors": [...]}` : tous les refus à la fois, dans l'ordre nom, fond de caisse, code, parmi `EMPTY_EVENT_NAME`, `EVENT_NAME_TOO_LONG`, `NEGATIVE_CASH_FLOAT`, `INVALID_VOLUNTEER_ACCESS_CODE`.
- 400 sans liste `errors` quand la date ou le JSON est mal formé.

### `GET /api/events/{id}` : afficher un événement

- 200 :

```json
{"id": "<uuid>", "name": "Fête du village", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821", "status": "IN_PREPARATION", "menu": []}
```

- 404 pour un identifiant inconnu.
