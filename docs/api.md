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
{"id": "<uuid>", "name": "Fête du village", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821", "status": "IN_PREPARATION"}
```

- 404 « Event not found » pour un identifiant inconnu.
