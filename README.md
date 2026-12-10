# Event cash register

Caisse de buvette pour bénévoles : encaissement en espèces ou par carte, total de caisse et détail des ventes en fin d'événement.

Monorepo :

- `backend/` : API Kotlin, Spring Boot, architecture hexagonale et DDD (jMolecules, ArchUnit), jOOQ, Flyway, PostgreSQL.
- `frontend/` : React, TypeScript, Vite, MUI (thème Material 3), sans logique métier.

## Documentation

- [Guide des fonctionnalités](docs/features.md)
- [Lancer l'app en local](docs/running-locally.md)
- [Thème et composants d'interface du front](docs/frontend-theme.md)
- [Conventions d'API : orientée métier et HATEOAS](docs/api-conventions.md)
- [Spec des use cases](docs/use-cases/README.md)
- [API](docs/api.md) et sa description OpenAPI, générée ([docs/openapi.json](docs/openapi.json))
- [Architecture](docs/architecture.md)
- [Cadrage du produit](docs/product-scope.md)
- [Glossaire](docs/glossary.md)
- [Contribuer](CONTRIBUTING.md)

## Ce que l'app sait faire

- L'organisateur se connecte avec un mot de passe unique, se déconnecte, et se reconnecte quand sa session (12 heures) a expiré, sans perdre la page où il était.
- Il arrive sur « Mes événements », la liste des événements de son association, à venir d'abord, et y revient depuis chaque page.
- Il prépare un événement : nom, date, fond de caisse et code d'accès des bénévoles ; l'événement naît en préparation, avec une carte vide.
- Il ouvre chaque événement sur sa page, code d'accès des bénévoles compris.
- Il compose la carte depuis la page de l'événement tant qu'il est en préparation : il ajoute, modifie ou retire des articles (nom, catégorie Boissons ou Nourriture, prix).
- Il dit par un interrupteur si la buvette prête des gobelets consignés : la consigne gobelet part alors de 1,00 €, et il en change le montant s'il le veut ; sinon l'événement reste à « Consigne gobelet : aucune ».
- Il dit si la buvette accepte le paiement par carte bancaire, selon qu'elle a ou non un terminal de paiement : sans terminal, la caisse des bénévoles ne propose que « Espèces ».
- Le jour J, il ouvre la buvette d'un événement dont la carte a au moins un article : la carte, la consigne et le paiement par carte bancaire sont figés, et il partage aux bénévoles le lien de leur caisse par un QR code, avec le code d'accès.
- Le bénévole qui scanne le QR code entre dans la caisse avec le code d'accès, sans compte : il y voit le nom de l'événement et sa carte avec les prix, et y reste 12 heures sur son téléphone, sans retaper le code ; trop de codes faux en une minute bloquent les essais, une minute au plus.
- Il y saisit la commande d'un client avec « + » et « − », article par article et gobelet par gobelet, et lit le total calculé par l'app, consigne comprise ; la commande en cours reste sur son téléphone jusqu'à ce qu'il l'encaisse ou la vide.
- Il encaisse la commande par « Espèces », en un appui, ou, si la buvette a un terminal de paiement, par « Carte », après avoir saisi le montant affiché sur le terminal de paiement et confirmé « Paiement accepté » : la vente est enregistrée avec son moyen de paiement, et la caisse repart d'une commande vide pour le client suivant.
- Juste après, il annule par « Annuler la vente » la vente qu'il vient d'enregistrer, après confirmation dans une boîte de dialogue : la vente reste enregistrée comme annulée, l'app rappelle ce qu'il faut rendre au client, et la commande revient pour être corrigée puis encaissée de nouveau.
- Si la buvette prête des gobelets, il rend en espèces la consigne des gobelets qu'un client rapporte : il les compte avec « + » et « − » dans « Gobelets rendus », à part de la commande en cours, confirme « Rembourser la consigne » dans une boîte de dialogue et lit ce qu'il faut rendre, calculé par l'app ; le retour est enregistré pour l'événement, et les gobelets comptés restent sur son téléphone jusqu'au remboursement.
- Pendant le service, l'organisateur suit les ventes dans le « Bilan provisoire » de l'événement, qu'il actualise : espèces attendues dans la caisse, total encaissé en espèces et par carte, détail par article, gobelets prêtés, rendus et non rendus, consignes encaissées et rendues, ventes annulées à part ; les consignes rendues sortent des espèces attendues.
- Sous le bilan, provisoire ou définitif, il retrouve les ventes de l'événement une par une, rangées par jour, les plus récentes d'abord : chacune, repliée sur son heure, son moyen de paiement et son total, s'ouvre sur ses articles et ses gobelets ; une vente annulée y reste, avec l'heure de l'annulation.
- En fin d'événement, il clôture la buvette après confirmation, pour de bon : la caisse des bénévoles affiche « La caisse est fermée. » à leur prochain appui, et le « Bilan » définitif lui donne les espèces attendues pour compter la caisse.
- Chacun passe en thème clair ou sombre depuis la barre du haut, choix mémorisé sur l'appareil.

Le guide de chaque tâche, écran par écran et rôle par rôle, et ce qui n'est pas encore possible sont dans [docs/features.md](docs/features.md). La spec des use cases est dans [docs/use-cases/](docs/use-cases/README.md), l'API dans [docs/api.md](docs/api.md), le vocabulaire dans [docs/glossary.md](docs/glossary.md) et le découpage du code dans [docs/architecture.md](docs/architecture.md).

## Démarrer

Les outils (Java 21, Node 22) et les commandes du projet passent par [mise](https://mise.jdx.dev) :

```bash
mise run setup       # installe Java, Node et les dépendances du front
mise run dev       # PostgreSQL dans Docker, API et front en local
mise run check     # avant de pousser : mêmes vérifications que la CI
mise run api:generate   # après un changement de réponse ou de corps d'API : docs/openapi.json et types du front
mise tasks         # toutes les tâches
```

L'API ne démarre pas sans `ORGANIZER_PASSWORD`, le mot de passe de l'organisateur, ni sans `ORGANIZER_TOKEN_SECRET`, le secret (32 octets au moins) qui signe les jetons de session, de l'organisateur comme des bénévoles, ni sans `ASSOCIATION_ID`, l'UUID de l'association à laquelle l'organisateur se connecte ; `mise run dev` prend par défaut `organizer`, un secret local factice et un UUID local, publics puisqu'ils sont dans ce dépôt : hors de votre poste, fixez toujours les vôtres (voir [docs/running-locally.md](docs/running-locally.md)) :

```bash
ORGANIZER_PASSWORD=mon-mot-de-passe mise run dev   # puis http://localhost:5173, connexion avec ce mot de passe
```

Le détail est dans [CONTRIBUTING.md](CONTRIBUTING.md). Les commandes sans mise :

## Backend

```bash
cd backend
./gradlew test          # tests (PostgreSQL via Testcontainers)
./gradlew ktlintCheck   # style
ORGANIZER_PASSWORD=mon-mot-de-passe ORGANIZER_TOKEN_SECRET=$(openssl rand -base64 48) ASSOCIATION_ID=$(uuidgen) ./gradlew bootRun   # API sur http://localhost:8080
```

Mot de passe de l'organisateur : `ORGANIZER_PASSWORD`, obligatoire. Secret des jetons de session de l'organisateur et des bénévoles (JWT, 12 heures) : `ORGANIZER_TOKEN_SECRET`, obligatoire, 32 octets au moins. Association de l'organisateur : `ASSOCIATION_ID`, obligatoire, un UUID fixé une fois pour toutes (en changer rend inaccessibles les événements existants, voir [docs/product-scope.md](docs/product-scope.md#associations)). Variables de la base : `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`.
Les tests du back démarrent leur propre PostgreSQL avec Testcontainers : Docker doit tourner.

## Frontend

```bash
cd frontend
npm install
npm test
npm run dev   # http://localhost:5173, /api relayé vers API_PROXY_TARGET (défaut http://localhost:8080)
```
