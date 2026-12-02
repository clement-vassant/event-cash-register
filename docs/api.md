# API

L'API répond sous `/api`. Les corps sont en JSON, les montants en centimes.

## Session organisateur

L'API est sans état : pas de session HTTP ni de cookie. L'organisateur se connecte avec le mot de passe unique `ORGANIZER_PASSWORD` et reçoit un jeton de session (JWT signé en HS256 avec `ORGANIZER_TOKEN_SECRET`, sujet `organizer`, scope `ORGANIZER`), valable 12 heures. Il l'envoie ensuite sur chaque requête dans l'en-tête `Authorization: Bearer <jeton>`.

Toute route `/api/**` autre que la connexion répond 401 « Organizer session required » (avec l'en-tête `WWW-Authenticate: Bearer`) quand le jeton manque, a expiré, n'a pas d'expiration (`exp`), a été modifié ou n'a pas été signé avec ce secret. Un jeton bien signé mais sans le scope `ORGANIZER` reçoit 403 « Organizer access required ».

Toutes les erreurs suivent les *problem details* de la RFC 9457 (`application/problem+json`) : `title`, `status`, `detail`, `instance`, plus des champs propres à certaines erreurs, comme `errors`. Exemple :

```json
{"title": "Event not found", "status": 404, "detail": "No event has the id 00000000-0000-0000-0000-000000000000.", "instance": "/api/events/00000000-0000-0000-0000-000000000000"}
```

Pas de protection CSRF : le jeton voyage dans un en-tête que le front pose lui-même, jamais dans un cookie, donc une requête forgée depuis un autre site ne peut pas le porter.

| Requête | Réponse |
|---|---|
| `POST /api/organizer/session` `{"password": "..."}` | 200 `{"token": "<jwt>", "expiresAt": "2027-06-14T20:00:00Z"}` (expiration à la seconde, celle du jeton, donnée à titre indicatif : le front ne la lit pas, seul le 401 du back fait foi) ; 401 « Wrong organizer password » si le mot de passe est faux ou vide |

Il n'y a pas de route de déconnexion : le front oublie le jeton. Un jeton déjà émis reste valable jusqu'à son expiration.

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
