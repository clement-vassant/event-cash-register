# UC1. Préparer un événement : critères d'acceptance e2e

| # | Parcours | Test e2e |
|---|---|---|
| A1.1 | Connecté à l'admin, l'organisateur remplit « Nouvel événement » (Fête du village, 14/06/2027, 150,00 €, code 4821) et valide. Alors il arrive sur la page de l'événement : « En préparation », fond de caisse 150,00 €, carte vide. | `organizer prepares an event from the admin` |
| A1.2 | Il saisit un fond de caisse de −10,00 €. Alors le formulaire affiche le message d'erreur du fond de caisse et aucun événement n'est créé. | `organizer sees an error for a negative cash float` |
| A1.3 | Il laisse le nom vide, ou saisit le code « 12 ». Alors chaque champ fautif affiche son message, et les autres valeurs saisies sont conservées. | `organizer sees an error for a missing name or an invalid access code` |
| A1.4 | Après la création, l'organisateur retrouve le code d'accès sur la page de l'événement (code stocké en clair, décision D2). | `organizer finds the access code on the event page` |
| A1.5 | Sans être connecté, l'accès à « Nouvel événement » renvoie vers la page de connexion. | `visitor is sent to the login page` |

## Écrans et libellés (implémentation PR #6)

- Routes : `/admin/login`, `/admin/events/new`, `/admin/events/{id}`.
- Champs du formulaire : « Nom de l'événement », « Date », « Fond de caisse (€) », « Code d'accès bénévoles ».
- Aide du code : « 4 à 6 chiffres, à donner aux bénévoles. Vous le retrouverez sur la page de l'événement. »
- Bouton : « Préparer l'événement ».
- A1.3 : le serveur renvoie toutes les erreurs ensemble (400 `{"errors": [...]}`), le test vérifie que les deux messages s'affichent en même temps.
- Limite connue : une date vide est rejetée avant le use case ; le formulaire n'affiche alors que « Date invalide ». Pas de critère sur ce cas pour l'instant.
